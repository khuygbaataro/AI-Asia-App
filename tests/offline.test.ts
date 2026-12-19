import { readText as read } from './readText';

const worker = read('scripts/sw-template.js');

type Handler = (e: Record<string, unknown>) => void;
interface Env {
  on: Record<string, Handler>;
  stored: Map<string, string>;
  fetched: string[];
}

/** Service worker-ийг хуурамч орчинд ажиллуулна. */
function run(files: string[], type: (url: string) => string = (u) => (u === '/' ? 'text/html' : 'text/javascript')): Env {
  const env: Env = { on: {}, stored: new Map(), fetched: [] };
  const cache = {
    put: (url: string) => Promise.resolve(void env.stored.set(url, `cached:${url}`)),
    match: (url: string) => Promise.resolve(env.stored.get(url)),
  };
  const self = {
    addEventListener: (n: string, h: Handler) => {
      env.on[n] = h;
    },
    location: { origin: 'https://amar.test' },
    skipWaiting: () => env.stored.set('skip', 'yes'),
    clients: { claim: () => Promise.resolve() },
  };
  class Req {
    constructor(public url: string) {}
  }
  const fetchFn = (r: { url: string }) => {
    env.fetched.push(r.url);
    return Promise.resolve({ ok: true, headers: { get: () => type(r.url) } });
  };
  const src = worker.replace('__VERSION__', 'v1').replace('__FILES__', JSON.stringify(files));
  new Function('self', 'caches', 'fetch', 'Request', src)(
    self,
    { open: () => Promise.resolve(cache), keys: () => Promise.resolve([]), delete: () => Promise.resolve(true) },
    fetchFn,
    Req,
  );
  return env;
}

const install = (env: Env) =>
  new Promise<unknown>((resolve, reject) => {
    env.on.install?.({ waitUntil: (p: Promise<unknown>) => void p.then(resolve, reject) });
  });

async function get(env: Env, path: string, mode = 'no-cors', method = 'GET', origin = 'https://amar.test') {
  let answer: unknown = 'browser';
  env.on.fetch?.({ request: { url: origin + path, mode, method }, respondWith: (p: unknown) => (answer = p) });
  return (await answer) as unknown;
}

describe('интернэтгүй ажиллагаа (service worker)', () => {
  it('аппын файл, дэлгэц бүрийг хадгалсан хуулбараас нээнэ', async () => {
    const env = run(['/', '/app.js']);
    await install(env);
    expect(await get(env, '/app.js')).toBe('cached:/app.js');
    for (const p of ['/', '/today', '/emergency', '/tests/dass21', '/auth/callback?code=x']) {
      expect(await get(env, p, 'navigate')).toBe('cached:/');
    }
  });

  it('[id], +, @ тэмдэгтэй файлыг хөтөч аль ч хэлбэрээр асуусан олно', async () => {
    const env = run(['/', '/%5Bid%5D-a.js', '/%2Bnot-found.js', '/%40font/a.ttf']);
    await install(env);
    expect(await get(env, '/[id]-a.js')).toBe('cached:/%5Bid%5D-a.js');
    expect(await get(env, '/%5Bid%5D-a.js')).toBe('cached:/%5Bid%5D-a.js');
    expect(await get(env, '/+not-found.js')).toBe('cached:/%2Bnot-found.js');
    expect(await get(env, '/@font/a.ttf')).toBe('cached:/%40font/a.ttf');
  });

  it('/api/, өөр сайт, POST хүсэлтэд хүрэхгүй (эмзэг өгөгдөл хадгалагдахгүй)', async () => {
    const env = run(['/', '/app.js']);
    await install(env);
    expect(await get(env, '/api/chat', 'navigate')).toBe('browser');
    expect(await get(env, '/api/transcribe')).toBe('browser');
    expect(await get(env, '/app.js', 'cors', 'POST')).toBe('browser');
    expect(await get(env, '/app.js', 'cors', 'GET', 'https://other.test')).toBe('browser');
    expect([...env.stored.keys()].sort()).toEqual(['/', '/app.js']);
  });

  it('файлын оронд html ирвэл эвдэрхий хувилбар суулгахгүй', async () => {
    await expect(install(run(['/', '/app.js'], () => 'text/html'))).rejects.toThrow('precache /app.js');
  });

  it('шинэ хувилбар зөвхөн хүсэлтээр идэвхжинэ', async () => {
    const env = run(['/']);
    await install(env);
    expect(env.stored.has('skip')).toBe(false);
    env.on.message?.({ data: 'amar-activate' });
    expect(env.stored.has('skip')).toBe(true);
  });

  it('Vercel build service worker үүсгэдэг', () => {
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
    const vercel = JSON.parse(read('vercel.json')) as { buildCommand: string };
    expect(vercel.buildCommand).toBe('npm run build:web');
    expect(pkg.scripts['build:web']).toContain('make-sw.mjs');
  });

  it('яаралтай дэлгэц шилжилтгүй, шууд нээгдэнэ', () => {
    expect(read('app/emergency.tsx')).toContain('<Screen instant');
  });
});
