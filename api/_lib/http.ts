// HTTP туслахууд (Vercel Node runtime, Web Request/Response).
// Нууцлал: хүсэлтийн бие, зураг, токеныг ХЭЗЭЭ Ч лог руу бичихгүй.
// `_lib` доторх файлууд Vercel дээр endpoint болохгүй (доогуур зураасаар эхэлсэн).

export type ApiErrorCode =
  | 'notSignedIn'
  | 'limit'
  | 'badRequest'
  | 'badImage'
  | 'tooLarge'
  | 'pose'
  | 'itemUnavailable'
  | 'forbidden'
  | 'notConfigured'
  | 'timeout'
  | 'disabled'
  | 'failed';

const STATUS: Record<ApiErrorCode, number> = {
  notSignedIn: 401,
  limit: 429,
  badRequest: 400,
  badImage: 400,
  tooLarge: 413,
  pose: 422,
  itemUnavailable: 409,
  forbidden: 403,
  notConfigured: 503,
  timeout: 504,
  disabled: 404,
  failed: 502,
};

const BASE_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  // Зураг агуулсан хариуг хаана ч кэшлэхгүй.
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: BASE_HEADERS });
}

export function fail(error: ApiErrorCode, extra: Record<string, unknown> = {}): Response {
  return json({ ok: false, error, ...extra }, STATUS[error]);
}

/**
 * CORS: зөвхөн ижил origin. Access-Control-Allow-Origin толгой тавихгүй тул өөр сайтын
 * хөтөч хариуг уншиж чадахгүй. Origin толгой ирсэн бөгөөд host зөрвөл шууд татгалзана.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true; // ижил origin-ий зарим GET/POST-д Origin байхгүй байж болно
  try {
    const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? new URL(request.url).host;
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function bearerToken(request: Request): string | null {
  const h = request.headers.get('authorization');
  const m = h ? /^Bearer\s+([A-Za-z0-9._~+/=-]{10,4096})$/.exec(h.trim()) : null;
  return m?.[1] ?? null;
}

/** Vercel-ийн биеийн хязгаар 4.5 MB. Бид 4 MB-аас том биеийг уншихгүй. */
export const MAX_BODY_BYTES = 4 * 1024 * 1024;
/** Нэг зураг (decode хийсэн) ≤ 3 MB: base64 болоход ~4 MB, Vercel-ийн хязгаарт багтана. */
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

export async function readJson(request: Request): Promise<{ ok: true; value: unknown } | { ok: false; error: ApiErrorCode }> {
  const len = Number(request.headers.get('content-length') ?? '0');
  if (len > MAX_BODY_BYTES) return { ok: false, error: 'tooLarge' };
  const ct = request.headers.get('content-type') ?? '';
  if (!ct.toLowerCase().startsWith('application/json')) return { ok: false, error: 'badRequest' };
  let text: string;
  try {
    text = await request.text();
  } catch {
    return { ok: false, error: 'badRequest' };
  }
  if (text.length > MAX_BODY_BYTES) return { ok: false, error: 'tooLarge' };
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, error: 'badRequest' };
  }
}

const DATA_URI = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/;

export type ImageCheck = { ok: true; dataUri: string; bytes: number } | { ok: false; error: 'badImage' | 'tooLarge' };

/** JPEG/PNG data URI эсэхийг (MIME + эхний байт) шалгана, хэмжээг хязгаарлана. */
export function checkImage(v: unknown): ImageCheck {
  if (typeof v !== 'string') return { ok: false, error: 'badImage' };
  const m = DATA_URI.exec(v);
  if (!m || !m[1] || !m[2]) return { ok: false, error: 'badImage' };
  const b64 = m[2];
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  const bytes = Math.floor((b64.length * 3) / 4) - pad;
  if (bytes > MAX_IMAGE_BYTES) return { ok: false, error: 'tooLarge' };
  if (bytes < 1024) return { ok: false, error: 'badImage' };
  let head: string;
  try {
    head = atob(b64.slice(0, 16));
  } catch {
    return { ok: false, error: 'badImage' };
  }
  const c = (i: number) => head.charCodeAt(i);
  const isJpeg = c(0) === 0xff && c(1) === 0xd8 && c(2) === 0xff;
  const isPng = c(0) === 0x89 && head.slice(1, 4) === 'PNG';
  if ((m[1] === 'jpeg' && !isJpeg) || (m[1] === 'png' && !isPng)) return { ok: false, error: 'badImage' };
  return { ok: true, dataUri: v, bytes };
}
