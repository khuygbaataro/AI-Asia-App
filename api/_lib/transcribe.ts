// /api/transcribe-ийн логик: дуу → текст. Тэмдэглэл: OpenAI gpt-transcribe (12/19 Хуягаагийн шийдвэр).
// Дуугаар ярилцах горим WAV явуулна: эхлээд Чимэгэ (12/24), болохгүй бол OpenAI.
// Хамгаалалт: зөвхөн ижил origin, IP-ээр хязгаарлана, хэмжээ ба төрлийг шалгана. OPENAI_API_KEY, CHIMEGE_STT_TOKEN зөвхөн Vercel env-д.
// Нууцлал: дуу, текст, IP-г ХЭЗЭЭ Ч лог руу бичихгүй, хадгалахгүй. OpenAI, Чимэгэ рүү дуунаас өөр юу ч (нэр, ID) явахгүй.
// Crisis шалгалтыг утсан дээр, буцаж ирсэн текстэд хийнэ (app/journal.tsx).

import { fail, isSameOrigin, json } from './http';
import type { FetchLike, RateLimiter } from './shared';
import { clientIp, memoryRateLimiter } from './shared';

export const TRANSCRIBE_MODEL = 'gpt-transcribe';
const OPENAI_URL = 'https://api.openai.com/v1/audio/transcriptions';

/** Vercel-ийн биеийн хязгаар 4.5 MB. 2 минутын бичлэг үүнээс хамаагүй бага. */
export const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
export const MIN_AUDIO_BYTES = 800;
export const MAX_TRANSCRIPT = 5000;

/** Хөтчийн MediaRecorder-ийн гаргадаг төрлүүд → OpenAI-д өгөх файлын өргөтгөл. */
const EXT: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/mp4': 'mp4',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
};

/** Хэлний сануулга: загвар монголоор, кириллээр бичнэ. */
const PROMPT = 'Монгол хэл дээрх өдрийн тэмдэглэл. Кирилл үсгээр бичнэ.';

export type Transcriber = (audio: ArrayBuffer, type: string, timeoutMs: number) => Promise<string | null>;

export function openAiTranscriber(apiKey: string, doFetch: FetchLike = (u, i) => fetch(u, i)): Transcriber {
  const call = (audio: ArrayBuffer, type: string, signal: AbortSignal, withLanguage: boolean) => {
    const form = new FormData();
    form.append('file', new Blob([audio], { type }), `note.${EXT[type] ?? 'webm'}`);
    form.append('model', TRANSCRIBE_MODEL);
    form.append('prompt', PROMPT);
    if (withLanguage) form.append('languages[]', 'mn');
    return doFetch(OPENAI_URL, { method: 'POST', signal, headers: { authorization: `Bearer ${apiKey}` }, body: form });
  };
  return async (audio, type, timeoutMs) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      let res = await call(audio, type, ctrl.signal, true);
      // Монгол хэлний кодыг загвар хүлээж авахгүй бол (400) хэлийг өөрөөр нь таниулна.
      if (res.status === 400) res = await call(audio, type, ctrl.signal, false);
      if (!res.ok) return null;
      const body = (await res.json()) as { text?: unknown };
      return typeof body.text === 'string' ? body.text : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };
}

const CHIMEGE_URL = 'https://api.chimege.com/v1.2/transcribe';
/** Чимэгэ үүнээс удвал OpenAI руу шилжинэ. */
const CHIMEGE_TIMEOUT_MS = 7000;

/** Чимэгэ: https://docs.api.chimege.com/v1.2/mn/ Туршилтын эрх дууссан, ачаалалтай бол null. */
export function chimegeTranscriber(token: string, doFetch: FetchLike = (u, i) => fetch(u, i)): Transcriber {
  return async (audio, _type, timeoutMs) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await doFetch(CHIMEGE_URL, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'content-type': 'application/octet-stream', punctuate: 'true', token },
        body: audio,
      });
      return res.ok ? await res.text() : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };
}

/** WAV-ийг Чимэгэ, бусад төрлийг (тэмдэглэл) OpenAI. Чимэгэ бүтэхгүй бол OpenAI руу шилжинэ. */
export function pickTranscriber(chimege: Transcriber | null, openAi: Transcriber | null): Transcriber | null {
  if (!chimege) return openAi;
  return async (audio, type, timeoutMs) => {
    if (type === 'audio/wav') {
      const text = await chimege(audio, type, Math.min(CHIMEGE_TIMEOUT_MS, timeoutMs));
      if (text !== null) return text;
    }
    return openAi ? openAi(audio, type, Math.max(1000, timeoutMs - CHIMEGE_TIMEOUT_MS)) : null;
  };
}

export interface TranscribeDeps {
  /** null = түлхүүр байхгүй → 503. */
  transcribe: Transcriber | null;
  limiter: RateLimiter;
  now: () => number;
  timeoutMs: number;
}

const sharedLimiter = memoryRateLimiter(40, 10 * 60 * 1000);

export function transcribeDepsFromEnv(env: Record<string, string | undefined>, timeoutMs = 35_000): TranscribeDeps {
  const key = env.OPENAI_API_KEY?.trim();
  const chimege = env.CHIMEGE_STT_TOKEN?.trim();
  const transcribe = pickTranscriber(chimege ? chimegeTranscriber(chimege) : null, key ? openAiTranscriber(key) : null);
  return { transcribe, limiter: sharedLimiter, now: Date.now, timeoutMs };
}

/**
 * POST /api/transcribe   бие: дууны файл (content-type: audio/webm, audio/mp4 г.м.)
 *   200 { ok: true, text }  (дуу сонсогдоогүй бол text = '')
 *   403 өөр origin, 503 түлхүүргүй, 429 хязгаар, 400 буруу төрөл, 413 хэт том, 502 хөрвүүлж чадсангүй.
 */
export async function handleTranscribe(request: Request, deps: TranscribeDeps): Promise<Response> {
  if (request.method !== 'POST') return fail('badRequest');
  if (!request.headers.get('origin') || !isSameOrigin(request)) return fail('forbidden');
  if (!deps.transcribe) return fail('notConfigured');
  if (!deps.limiter.take(clientIp(request), deps.now())) return fail('limit');
  const type = (request.headers.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  if (!EXT[type]) return fail('badRequest');
  if (Number(request.headers.get('content-length') ?? '0') > MAX_AUDIO_BYTES) return fail('tooLarge');
  let audio: ArrayBuffer;
  try {
    audio = await request.arrayBuffer();
  } catch {
    return fail('badRequest');
  }
  if (audio.byteLength > MAX_AUDIO_BYTES) return fail('tooLarge');
  if (audio.byteLength < MIN_AUDIO_BYTES) return fail('badRequest');
  const text = await deps.transcribe(audio, type, deps.timeoutMs);
  if (text === null) return fail('failed');
  return json({ ok: true, text: text.trim().slice(0, MAX_TRANSCRIPT) });
}
