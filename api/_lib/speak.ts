// /api/speak-ийн логик: Амарын хариу → монгол дуу (Чимэгэ API v1.2). 12/24 Хуягаагийн шийдвэр.
// Заавар: https://docs.api.chimege.com/v1.2/mn/
// Хамгаалалт: зөвхөн ижил origin, IP-ээр хязгаарлана, урт нь хязгаартай. CHIMEGE_TOKEN зөвхөн Vercel env-д.
// Нууцлал: текст, дуу, IP-г ХЭЗЭЭ Ч лог руу бичихгүй, хадгалахгүй. Чимэгэ руу хариуны текстээс өөр юу ч явахгүй.

import { fail, isSameOrigin, readJson } from './http';
import type { FetchLike, RateLimiter } from './shared';
import { clientIp, memoryRateLimiter } from './shared';

const BASE = 'https://api.chimege.com/v1.2';
export const SPEECH_VOICE = 'FEMALE3v2';
/** Чатын хариуны дээд урттай ижил. */
export const MAX_SPEECH_TEXT = 1000;
/** Нэг хүсэлтийн урт. Зааварт дээд урт бичээгүй тул богино хэсгээр явуулна (зэрэг явуулахад хурдан ч байна). */
export const CHUNK = 250;

/** Утасны дугаарыг тоо шиг биш, цифрээр нь; AI-г монголоор уншуулна. */
export function speakable(text: string): string {
  return text.replace(/1800-2000/g, 'арван найм, тэг тэг, хорь, тэг тэг').replace(/(?<![A-Za-z])AI(?![A-Za-z])/g, 'эй ай');
}

/** Кирилл үсэг, энгийн цэг таслалаас бусдыг хасна. */
export function cyrillicOnly(text: string): string {
  return text
    .replace(/[–—]/g, ', ')
    .replace(/[^А-Яа-яЁёӨөҮү\s.,!?:-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Өгүүлбэрээр, хэт урт бол үгээр хуваана. */
export function splitSpeech(text: string, max = CHUNK): string[] {
  const out: string[] = [];
  let cur = '';
  const add = (piece: string) => {
    if (cur && cur.length + 1 + piece.length > max) {
      out.push(cur);
      cur = '';
    }
    cur = cur ? `${cur} ${piece}` : piece;
  };
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    if (sentence.length <= max) add(sentence);
    else for (const word of sentence.split(/\s+/)) add(word.slice(0, max));
  }
  if (cur) out.push(cur);
  // Үсэггүй хэсэг (зөвхөн цэг г.м.) дуу болохгүй.
  return out.filter((x) => /[а-яёөү]/i.test(x));
}

interface Wav {
  header: Uint8Array;
  data: Uint8Array;
}

function readWav(buf: ArrayBuffer): Wav | null {
  const v = new DataView(buf);
  const tag = (o: number) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  if (buf.byteLength < 44 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null;
  let fmt: Uint8Array | null = null;
  for (let o = 12; o + 8 <= buf.byteLength; ) {
    const size = Math.min(v.getUint32(o + 4, true), buf.byteLength - o - 8);
    const body = new Uint8Array(buf, o + 8, size);
    if (tag(o) === 'fmt ') fmt = body;
    if (tag(o) === 'data') return fmt && size > 0 ? { header: fmt, data: body } : null;
    o += 8 + size + (size % 2);
  }
  return null;
}

/** Ижил форматтай WAV-уудыг нэг болгоно. Аль нэг нь эвдэрхий, формат зөрвөл null. */
export function joinWavs(parts: ArrayBuffer[]): ArrayBuffer | null {
  const wavs = parts.map(readWav);
  const first = wavs[0];
  if (!first) return null;
  let total = 0;
  for (const w of wavs) {
    if (!w || w.header.length !== first.header.length || w.header.some((b, i) => b !== first.header[i])) return null;
    total += w.data.length;
  }
  const f = first.header.length;
  const out = new Uint8Array(28 + f + total);
  const v = new DataView(out.buffer);
  const tag = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  tag(0, 'RIFF');
  v.setUint32(4, out.length - 8, true);
  tag(8, 'WAVE');
  tag(12, 'fmt ');
  v.setUint32(16, f, true);
  out.set(first.header, 20);
  tag(20 + f, 'data');
  v.setUint32(24 + f, total, true);
  let o = 28 + f;
  for (const w of wavs) {
    if (w) out.set(w.data, o);
    o += w?.data.length ?? 0;
  }
  return out.buffer;
}

export type Speaker = (text: string, timeoutMs: number) => Promise<ArrayBuffer | null>;

export function chimegeSpeaker(token: string, doFetch: FetchLike = (u, i) => fetch(u, i)): Speaker {
  return async (text, timeoutMs) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const call = (path: string, body: string, headers: Record<string, string> = {}) =>
      doFetch(`${BASE}/${path}`, { method: 'POST', signal: ctrl.signal, headers: { 'content-type': 'text/plain', token, ...headers }, body });
    /** Тоо, товчлолыг үгээр задална. Болохгүй бол байгаагаар нь үргэлжлүүлнэ. */
    const normalize = async (part: string) => {
      if (cyrillicOnly(part) === part) return part;
      const res = await call('normalize-text', part);
      return res.ok ? await res.text() : part;
    };
    try {
      const plain = cyrillicOnly((await Promise.all(splitSpeech(speakable(text)).map(normalize))).join(' '));
      const parts = splitSpeech(plain);
      if (parts.length === 0) return null;
      const sounds = await Promise.all(
        parts.map(async (p) => {
          const res = await call('synthesize', p, { 'voice-id': SPEECH_VOICE });
          return res.ok ? await res.arrayBuffer() : null;
        }),
      );
      const ok = sounds.filter((x) => x !== null);
      return ok.length === sounds.length ? joinWavs(ok) : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };
}

export interface SpeakDeps {
  /** null = CHIMEGE_TOKEN байхгүй → 503. */
  speak: Speaker | null;
  limiter: RateLimiter;
  now: () => number;
  timeoutMs: number;
}

const sharedLimiter = memoryRateLimiter(60, 10 * 60 * 1000);

export function speakDepsFromEnv(env: Record<string, string | undefined>, timeoutMs = 20_000): SpeakDeps {
  const token = env.CHIMEGE_TOKEN?.trim();
  return { speak: token ? chimegeSpeaker(token) : null, limiter: sharedLimiter, now: Date.now, timeoutMs };
}

/**
 * POST /api/speak   { text }  →  200 audio/wav
 *   403 өөр origin, 503 түлхүүргүй, 429 хязгаар, 400 буруу бие, 413 хэт урт, 502 Чимэгэ алдаа.
 */
export async function handleSpeak(request: Request, deps: SpeakDeps): Promise<Response> {
  if (request.method !== 'POST') return fail('badRequest');
  if (!request.headers.get('origin') || !isSameOrigin(request)) return fail('forbidden');
  if (!deps.speak) return fail('notConfigured');
  if (!deps.limiter.take(clientIp(request), deps.now())) return fail('limit');
  const body = await readJson(request);
  if (!body.ok) return fail(body.error);
  const v = body.value as { text?: unknown } | null;
  if (!v || typeof v !== 'object' || Object.keys(v).length !== 1 || typeof v.text !== 'string') return fail('badRequest');
  const text = v.text.trim();
  if (!text) return fail('badRequest');
  if (text.length > MAX_SPEECH_TEXT) return fail('tooLarge');
  const audio = await deps.speak(text, deps.timeoutMs);
  if (!audio) return fail('failed');
  return new Response(audio, {
    status: 200,
    headers: { 'content-type': 'audio/wav', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });
}
