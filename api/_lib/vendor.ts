// Try-on vendor интерфейс (солих боломжтой): 'fashn' | 'mock'.
// Vendor хаагдвал (Kling, IDM-VTON шиг) зөвхөн энэ файлд шинэ хэрэгжүүлэлт нэмнэ.
// FASHN: POST /v1/run → id, GET /v1/status/{id} → status/output. return_base64=true тул
// FASHN үр дүнг CDN дээр байршуулахгүй (60 минутаас илүү хадгалахгүй, history-д placeholder).

import type { FigureInfo } from '../../src/pro/avatarInfo';
import type { ProCategory } from '../../src/pro/catalog';

export type VendorError = 'pose' | 'badImage' | 'timeout' | 'failed';

export type VendorResult = { ok: true; image: string; overlayUrl?: string | null } | { ok: false; error: VendorError };

export interface TryOnInput {
  /** Хэрэглэгчийн AI дүр эсвэл зураг (data URI). */
  modelImage: string;
  /** Каталогийн бүтээгдэхүүний зураг (https). Мок горимд хоосон байж болно. */
  garmentUrl: string;
  category: ProCategory;
}

export interface FigureInput {
  /** Бүтэн биеийн зураг (data URI). */
  bodyPhoto: string;
  /** Нүүрний ойрын зураг (заавал биш). */
  facePhoto?: string;
  info: FigureInfo;
}

export interface TryOnVendor {
  readonly name: 'fashn' | 'mock';
  tryOn(input: TryOnInput, deadlineMs: number): Promise<VendorResult>;
  createFigure(input: FigureInput, deadlineMs: number): Promise<VendorResult>;
}

// ---------------------------------------------------------------------------
// Мок: түлхүүргүй үед UI турших. Зургийг буцааж, хувцасны зургийг overlay болгож өгнө.
// ---------------------------------------------------------------------------
export const mockVendor: TryOnVendor = {
  name: 'mock',
  async tryOn(input) {
    return { ok: true, image: input.modelImage, overlayUrl: input.garmentUrl || null };
  },
  async createFigure(input) {
    return { ok: true, image: input.bodyPhoto };
  },
};

// ---------------------------------------------------------------------------
// Prompt: зөвхөн whitelisted enum-оос бүтээнэ (хэрэглэгчийн чөлөөт текст орохгүй).
// Бодит харьцаатай, гоёчлохгүй, туранхайлуулахгүй.
// ---------------------------------------------------------------------------
const BUILD_WORDS: Record<NonNullable<FigureInfo['build']>, string> = {
  slim: 'slim build',
  medium: 'average build',
  broad: 'broad build',
};
const HEIGHT_WORDS: Record<NonNullable<FigureInfo['heightBand']>, string> = {
  short: 'shorter than average height',
  average: 'average height',
  tall: 'taller than average height',
};

export function figurePrompt(info: FigureInfo): string {
  const who = info.gender === 'female' ? 'a woman' : info.gender === 'male' ? 'a man' : 'the person';
  const traits = [info.build ? BUILD_WORDS[info.build] : null, info.heightBand ? HEIGHT_WORDS[info.heightBand] : null]
    .filter((s): s is string => s !== null)
    .join(', ');
  return [
    `Full body photo of ${who} from head to feet, the same person as in the reference`,
    traits ? `${traits}` : null,
    'standing straight facing the camera, arms relaxed at the sides',
    'wearing a plain fitted white t-shirt and plain fitted dark trousers, simple sneakers',
    'plain light grey studio background, soft even lighting',
    'realistic natural body proportions exactly as in the reference, do not slim, reshape or beautify the body or face',
  ]
    .filter((s): s is string => s !== null)
    .join('. ');
}

// ---------------------------------------------------------------------------
// FASHN
// ---------------------------------------------------------------------------
type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export interface FashnOptions {
  apiKey: string;
  baseUrl?: string;
  tryonModel?: 'tryon-v1.6' | 'tryon-max';
  fetch?: FetchLike;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  pollMs?: number;
}

interface StatusBody {
  status?: string;
  output?: unknown;
  error?: { name?: string } | null;
}

function mapErrorName(name: string | undefined): VendorError {
  if (name === 'PoseError') return 'pose';
  if (name === 'ImageLoadError' || name === 'InputValidationError') return 'badImage';
  return 'failed';
}

function toDataUri(out: unknown): string | null {
  const first = Array.isArray(out) ? out[0] : out;
  if (typeof first !== 'string') return null;
  if (/^data:image\/(jpeg|png);base64,/.test(first)) return first;
  // Зарим хувилбар prefix-гүй base64 буцааж магадгүй.
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(first.slice(0, 200))) return `data:image/jpeg;base64,${first}`;
  return null; // URL ирвэл хүлээж авахгүй (FASHN дээр байршуулахгүй гэсэн бодлого)
}

export function fashnVendor(opts: FashnOptions): TryOnVendor {
  const base = (opts.baseUrl ?? 'https://api.fashn.ai').replace(/\/+$/, '');
  const doFetch: FetchLike = opts.fetch ?? ((u, i) => fetch(u, i));
  const now = opts.now ?? Date.now;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const pollMs = opts.pollMs ?? 1500;
  const headers = { authorization: `Bearer ${opts.apiKey}`, 'content-type': 'application/json' };

  async function run(modelName: string, inputs: Record<string, unknown>, deadlineMs: number): Promise<VendorResult> {
    let id: string;
    try {
      const res = await doFetch(`${base}/v1/run`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ model_name: modelName, inputs: { ...inputs, return_base64: true, output_format: 'jpeg' } }),
      });
      if (!res.ok) return { ok: false, error: res.status === 400 ? 'badImage' : 'failed' };
      const body = (await res.json()) as { id?: unknown; error?: unknown };
      if (typeof body.id !== 'string' || body.error) return { ok: false, error: 'failed' };
      id = body.id;
    } catch {
      return { ok: false, error: 'failed' };
    }
    while (now() < deadlineMs) {
      await sleep(pollMs);
      try {
        const res = await doFetch(`${base}/v1/status/${encodeURIComponent(id)}`, { headers: { authorization: headers.authorization } });
        if (!res.ok) {
          if (res.status === 429 || res.status >= 500) continue;
          return { ok: false, error: 'failed' };
        }
        const s = (await res.json()) as StatusBody;
        if (s.status === 'completed') {
          const image = toDataUri(s.output);
          return image ? { ok: true, image } : { ok: false, error: 'failed' };
        }
        if (s.status === 'failed' || s.status === 'canceled') return { ok: false, error: mapErrorName(s.error?.name) };
      } catch {
        // түр зуурын сүлжээний алдаа: дахин оролдоно
      }
    }
    return { ok: false, error: 'timeout' };
  }

  return {
    name: 'fashn',
    tryOn(input, deadlineMs) {
      if (opts.tryonModel === 'tryon-max') {
        return run('tryon-max', { model_image: input.modelImage, product_image: input.garmentUrl, generation_mode: 'fast' }, deadlineMs);
      }
      return run(
        'tryon-v1.6',
        { model_image: input.modelImage, garment_image: input.garmentUrl, category: input.category, mode: 'balanced', garment_photo_type: 'auto' },
        deadlineMs,
      );
    },
    createFigure(input, deadlineMs) {
      // Model Create + face_reference: хэрэглэгчийн царайг хадгалж, бүтэн биеийн бодит дүр үүсгэнэ.
      // image_reference = бүтэн биеийн зураг (поз, дүрсний хэлбэрт).
      return run(
        'model-create',
        {
          prompt: figurePrompt(input.info),
          image_reference: input.bodyPhoto,
          face_reference: input.facePhoto ?? input.bodyPhoto,
          face_reference_mode: 'match_base',
          aspect_ratio: '2:3',
          resolution: '1k',
          generation_mode: 'balanced',
        },
        deadlineMs,
      );
    },
  };
}

/** Орчноос vendor сонгоно. FASHN_API_KEY байхгүй бол мок. */
export function vendorFromEnv(env: Record<string, string | undefined>): TryOnVendor {
  const key = env.FASHN_API_KEY?.trim();
  if (!key || env.TRYON_VENDOR === 'mock') return mockVendor;
  const model = env.FASHN_TRYON_MODEL === 'tryon-max' ? 'tryon-max' : 'tryon-v1.6';
  return fashnVendor({ apiKey: key, tryonModel: model });
}
