/**
 * @jest-environment node
 */
import type { Authorizer, Session } from '../api/_lib/auth';
import { supabaseEnv } from '../api/_lib/auth';
import { depsFromEnv, handleAvatar, handleTryOn } from '../api/_lib/handlers';
import type { HandlerDeps } from '../api/_lib/handlers';
import { checkImage } from '../api/_lib/http';
import { fashnVendor, figurePrompt, mockVendor, vendorFromEnv } from '../api/_lib/vendor';
import type { TryOnVendor } from '../api/_lib/vendor';
import type { ProDeps } from '../src/pro/tryon';
import { generateAvatar, tryOn } from '../src/pro/tryon';
import { readText } from './readText';

// 2 KB-ийн "JPEG" (эхний байт FF D8 FF) ба PNG.
const jpegBytes = String.fromCharCode(0xff, 0xd8, 0xff, 0xe0) + 'x'.repeat(2044);
const JPEG = `data:image/jpeg;base64,${btoa(jpegBytes)}`;
const PNG = `data:image/png;base64,${btoa(String.fromCharCode(0x89) + 'PNG' + 'y'.repeat(2044))}`;
const ITEM = 'ph-top-hoodie'; // жишээ бараа (мок горимд л ажиллана)

function session(remaining = 14, limitHit = false): Session & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    async consume(kind) {
      calls.push(kind);
      return limitHit ? { ok: false, reason: 'limit' } : { ok: true, remaining };
    },
  };
}

function deps(over: Partial<HandlerDeps> & { s?: Session } = {}): HandlerDeps {
  const s = over.s ?? session();
  const authorize: Authorizer = async (t) => (t === 'good-token-123' ? s : null);
  return { vendor: mockVendor, authorize, now: () => 0, budgetMs: 1000, proEnabled: true, ...over };
}

function req(body: unknown, opts: { token?: string | null; origin?: string; method?: string } = {}): Request {
  const headers: Record<string, string> = { 'content-type': 'application/json', host: 'aiasia.vercel.app' };
  const token = opts.token === undefined ? 'good-token-123' : opts.token;
  if (token) headers.authorization = `Bearer ${token}`;
  if (opts.origin) headers.origin = opts.origin;
  return new Request('https://aiasia.vercel.app/api/tryon', {
    method: opts.method ?? 'POST',
    headers,
    body: opts.method === 'GET' ? undefined : JSON.stringify(body),
  });
}

async function read(res: Response) {
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

describe('зургийн шалгалт', () => {
  it('JPEG/PNG data URI-г зөвшөөрнө', () => {
    expect(checkImage(JPEG).ok).toBe(true);
    expect(checkImage(PNG).ok).toBe(true);
  });
  it('MIME ба байт зөрвөл, өөр формат, URL бол татгалзана', () => {
    expect(checkImage(JPEG.replace('image/jpeg', 'image/png'))).toEqual({ ok: false, error: 'badImage' });
    expect(checkImage('data:image/gif;base64,R0lGOD')).toEqual({ ok: false, error: 'badImage' });
    expect(checkImage('https://example.com/a.jpg')).toEqual({ ok: false, error: 'badImage' });
    expect(checkImage(42)).toEqual({ ok: false, error: 'badImage' });
  });
  it('3 MB-аас том бол tooLarge', () => {
    const big = `data:image/jpeg;base64,/9j/${'A'.repeat(4.2 * 1024 * 1024)}`;
    expect(checkImage(big)).toEqual({ ok: false, error: 'tooLarge' });
  });
});

describe('Pro унтраалт (PRO_ENABLED)', () => {
  it('/api/tryon: тохируулаагүй бол 404, токен, хязгаарт хүрэхгүй', async () => {
    const s = session();
    const res = await handleTryOn(req({ modelImage: JPEG, itemId: ITEM }), deps({ s, proEnabled: false }));
    expect(res.status).toBe(404);
    expect(s.calls).toEqual([]);
  });
  it('/api/avatar: тохируулаагүй бол 404, хязгаарт хүрэхгүй', async () => {
    const s = session();
    const res = await handleAvatar(req({ bodyPhoto: JPEG }), deps({ s, proEnabled: false }));
    expect(res.status).toBe(404);
    expect(s.calls).toEqual([]);
  });
  it('depsFromEnv: зөвхөн яг "true" үед идэвхтэй', () => {
    expect(depsFromEnv({}, 1000).proEnabled).toBe(false);
    expect(depsFromEnv({ PRO_ENABLED: '1' }, 1000).proEnabled).toBe(false);
    expect(depsFromEnv({ PRO_ENABLED: 'true' }, 1000).proEnabled).toBe(true);
  });
});

describe('/api/tryon', () => {
  it('токенгүй бол 401 notSignedIn, хязгаар хорогдохгүй', async () => {
    const s = session();
    const r = await read(await handleTryOn(req({ modelImage: JPEG, itemId: ITEM }, { token: null }), deps({ s })));
    expect(r).toEqual({ status: 401, body: { ok: false, error: 'notSignedIn' } });
    expect(s.calls).toEqual([]);
  });

  it('өөр origin бол 403', async () => {
    const r = await handleTryOn(req({ modelImage: JPEG, itemId: ITEM }, { origin: 'https://evil.example.com' }), deps());
    expect(r.status).toBe(403);
    expect(r.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('буруу зураг, мэдэгдэхгүй бараа бол хязгаар хорогдохгүй', async () => {
    const s = session();
    expect((await handleTryOn(req({ modelImage: 'nope', itemId: ITEM }), deps({ s }))).status).toBe(400);
    expect((await handleTryOn(req({ modelImage: JPEG, itemId: 'nope' }), deps({ s }))).status).toBe(400);
    expect(s.calls).toEqual([]);
  });

  it('мок: зургийг буцааж, no-store, mock=true', async () => {
    const res = await handleTryOn(req({ modelImage: JPEG, itemId: ITEM }), deps());
    expect(res.headers.get('cache-control')).toBe('no-store');
    const r = await read(res);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ ok: true, image: JPEG, overlayUrl: null, mock: true, remaining: 14 });
  });

  it('хязгаар хүрвэл 429 limit, vendor дуудагдахгүй', async () => {
    const vendor: TryOnVendor = { ...mockVendor, tryOn: jest.fn(mockVendor.tryOn) };
    const r = await read(await handleTryOn(req({ modelImage: JPEG, itemId: ITEM }), deps({ vendor, s: session(0, true) })));
    expect(r).toEqual({ status: 429, body: { ok: false, error: 'limit' } });
    expect(vendor.tryOn).not.toHaveBeenCalled();
  });

  it('бодит vendor дээр жишээ бараа → itemUnavailable', async () => {
    const vendor: TryOnVendor = { ...mockVendor, name: 'fashn' };
    const r = await read(await handleTryOn(req({ modelImage: JPEG, itemId: ITEM }), deps({ vendor })));
    expect(r).toEqual({ status: 409, body: { ok: false, error: 'itemUnavailable' } });
  });

  it('Supabase тохируулаагүй + бодит vendor → 503 notConfigured', async () => {
    const vendor: TryOnVendor = { ...mockVendor, name: 'fashn' };
    const r = await handleTryOn(req({ modelImage: JPEG, itemId: ITEM }), deps({ vendor, authorize: null }));
    expect(r.status).toBe(503);
  });
});

describe('/api/avatar', () => {
  it('зөвхөн whitelisted мэдээлэл vendor-т очно, avatar хязгаар хорогдоно', async () => {
    const s = session(2);
    const createFigure = jest.fn(mockVendor.createFigure);
    const vendor: TryOnVendor = { ...mockVendor, createFigure };
    const r = await read(
      await handleAvatar(
        req({ bodyPhoto: JPEG, facePhoto: PNG, info: { gender: 'male', build: 'medium', heightBand: 'tall', weightKg: 90, heightCm: 185 } }),
        deps({ vendor, s }),
      ),
    );
    expect(r.status).toBe(200);
    expect(r.body.remaining).toBe(2);
    expect(s.calls).toEqual(['avatar']);
    expect(createFigure.mock.calls[0]?.[0]).toEqual({
      bodyPhoto: JPEG, facePhoto: PNG, info: { gender: 'male', build: 'medium', heightBand: 'tall' },
    });
  });

  it('prompt-д тоо, жин, чөлөөт текст орохгүй; бодит харьцаа шаардана', () => {
    const p = figurePrompt({ gender: 'female', build: 'broad', heightBand: 'short' });
    expect(p).not.toMatch(/\d{2,}/);
    expect(p).toMatch(/do not slim/);
    expect(p).toMatch(/broad build/);
    expect(figurePrompt({})).toMatch(/the person/);
  });
});

describe('FASHN vendor', () => {
  function fakeFetch(statuses: object[]) {
    const calls: { url: string; body?: unknown }[] = [];
    const fn = async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      if (url.endsWith('/v1/run')) return new Response(JSON.stringify({ id: 'abc', error: null }), { status: 200 });
      const s = statuses.shift() ?? { status: 'processing' };
      return new Response(JSON.stringify(s), { status: 200 });
    };
    return { fn, calls };
  }

  it('run → status → base64, return_base64=true', async () => {
    const f = fakeFetch([{ status: 'processing' }, { status: 'completed', output: ['data:image/jpeg;base64,QUJD'] }]);
    let t = 0;
    const v = fashnVendor({ apiKey: 'test-key', fetch: f.fn, now: () => t, sleep: async (ms) => { t += ms; }, pollMs: 10 });
    const r = await v.tryOn({ modelImage: JPEG, garmentUrl: 'https://img.example.com/g.jpg', category: 'tops' }, 1000);
    expect(r).toEqual({ ok: true, image: 'data:image/jpeg;base64,QUJD' });
    expect(f.calls[0]?.body).toMatchObject({
      model_name: 'tryon-v1.6',
      inputs: { garment_image: 'https://img.example.com/g.jpg', category: 'tops', return_base64: true },
    });
    expect(f.calls[1]?.url).toBe('https://api.fashn.ai/v1/status/abc');
  });

  it('PoseError → pose; URL output-ыг хүлээж авахгүй; хугацаа хэтэрвэл timeout', async () => {
    let t = 0;
    const opts = { apiKey: 'k', now: () => t, sleep: async (ms: number) => { t += ms; }, pollMs: 10 };
    const pose = fashnVendor({ ...opts, fetch: fakeFetch([{ status: 'failed', error: { name: 'PoseError' } }]).fn });
    expect(await pose.tryOn({ modelImage: JPEG, garmentUrl: 'x', category: 'tops' }, 1000)).toEqual({ ok: false, error: 'pose' });
    t = 0;
    const url = fashnVendor({ ...opts, fetch: fakeFetch([{ status: 'completed', output: ['https://cdn.fashn.ai/x.png'] }]).fn });
    expect(await url.tryOn({ modelImage: JPEG, garmentUrl: 'x', category: 'tops' }, 1000)).toEqual({ ok: false, error: 'failed' });
    t = 0;
    const slow = fashnVendor({ ...opts, fetch: fakeFetch([]).fn });
    expect(await slow.tryOn({ modelImage: JPEG, garmentUrl: 'x', category: 'tops' }, 100)).toEqual({ ok: false, error: 'timeout' });
  });

  it('createFigure: model-create + face_reference + prompt', async () => {
    const f = fakeFetch([{ status: 'completed', output: ['data:image/jpeg;base64,QUJD'] }]);
    let t = 0;
    const v = fashnVendor({ apiKey: 'k', fetch: f.fn, now: () => t, sleep: async (ms) => { t += ms; }, pollMs: 10 });
    await v.createFigure({ bodyPhoto: JPEG, info: { build: 'slim' } }, 1000);
    expect(f.calls[0]?.body).toMatchObject({
      model_name: 'model-create',
      inputs: { image_reference: JPEG, face_reference: JPEG, return_base64: true, aspect_ratio: '2:3' },
    });
  });

  it('түлхүүргүй бол мок', () => {
    expect(vendorFromEnv({}).name).toBe('mock');
    expect(vendorFromEnv({ FASHN_API_KEY: '  ' }).name).toBe('mock');
    expect(vendorFromEnv({ FASHN_API_KEY: 'k' }).name).toBe('fashn');
    expect(supabaseEnv({ EXPO_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', EXPO_PUBLIC_SUPABASE_KEY: 'pk' })).toEqual({
      url: 'https://x.supabase.co', key: 'pk',
    });
  });
});

describe('клиент (src/pro/tryon.ts)', () => {
  function client(res: Response | Error, over: Partial<ProDeps> = {}) {
    const fetch = jest.fn(async () => {
      if (res instanceof Error) throw res;
      return res;
    });
    const d: ProDeps = { isSignedIn: () => true, getToken: async () => 'tok', fetch, baseUrl: '', ...over };
    return { d, fetch };
  }

  it('зочин горимд сүлжээ дуудахгүй, notSignedIn', async () => {
    const { d, fetch } = client(new Response('{}'), { isSignedIn: () => false });
    expect(await tryOn(JPEG, ITEM, d)).toEqual({ ok: false, error: 'notSignedIn' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('амжилт', async () => {
    const body = { ok: true, image: JPEG, overlayUrl: null, mock: true, remaining: 3 };
    const { d, fetch } = client(new Response(JSON.stringify(body), { status: 200 }));
    expect(await tryOn(JPEG, ITEM, d)).toEqual({ ok: true, value: { image: JPEG, overlayUrl: null, mock: true, remaining: 3 } });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/tryon');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer tok');
  });

  it('алдааны төрлүүд', async () => {
    expect(await tryOn(JPEG, ITEM, client(new Response(JSON.stringify({ ok: false, error: 'limit' }), { status: 429 })).d)).toEqual({ ok: false, error: 'limit' });
    expect(await tryOn(JPEG, ITEM, client(new TypeError('network')).d)).toEqual({ ok: false, error: 'offline' });
    expect(await tryOn(JPEG, ITEM, client(new Response('oops', { status: 500 })).d)).toEqual({ ok: false, error: 'failed' });
  });

  it('generateAvatar: зөвхөн зураг + enum илгээнэ', async () => {
    const { d, fetch } = client(new Response(JSON.stringify({ ok: true, image: JPEG, mock: false, remaining: 1 })));
    const info = { gender: 'female', build: 'slim', heightBand: 'average', weightKg: 55, heightCm: 165 } as never;
    await generateAvatar({ body: JPEG }, info, d);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/avatar');
    expect(JSON.parse(String(init.body))).toEqual({ bodyPhoto: JPEG, info: { gender: 'female', build: 'slim', heightBand: 'average' } });
  });
});

describe('тохиргоо', () => {
  it('vercel.json: /api/* index.html руу шилжихгүй', () => {
    const v = JSON.parse(readText('vercel.json')) as { rewrites: { source: string }[]; functions: Record<string, unknown> };
    const src = v.rewrites[0]?.source ?? '';
    const re = new RegExp(`^${src}$`);
    expect(re.test('/api/tryon')).toBe(false);
    expect(re.test('/tests/dass21')).toBe(true);
    expect(Object.keys(v.functions)).toEqual(expect.arrayContaining(['api/tryon.ts', 'api/avatar.ts']));
  });

  it('0002_tryon.sql: RLS, security definer, хоосон search_path, зураг хадгалахгүй', () => {
    const sql = readText('supabase/migrations/0002_tryon.sql');
    expect(sql).toMatch(/enable row level security/);
    expect(sql).toMatch(/security definer set search_path = ''/);
    expect(sql).toMatch(/on delete cascade/);
    expect(sql).toMatch(/revoke all on function public\.consume_tryon\(text\) from public, anon/);
    const table = /create table if not exists public\.tryon_usage \(([\s\S]*?)\n\);/.exec(sql)?.[1] ?? '';
    expect(table).not.toMatch(/image|photo|url|item|weight|height/i);
    expect(sql).not.toMatch(/function public\.\w*refund/i);
  });

  it('API кодонд нууц түлхүүр, EXPO_PUBLIC_FASHN, console.log байхгүй', () => {
    for (const f of ['api/tryon.ts', 'api/avatar.ts', 'api/_lib/handlers.ts', 'api/_lib/vendor.ts', 'api/_lib/auth.ts', 'api/_lib/http.ts', 'src/pro/tryon.ts']) {
      const t = readText(f);
      expect(t).not.toMatch(/EXPO_PUBLIC_FASHN/);
      expect(t).not.toMatch(/console\.(log|info|debug)/);
      expect(t).not.toMatch(/fa-[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}/);
    }
  });
});
