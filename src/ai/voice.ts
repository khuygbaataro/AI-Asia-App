// Тэмдэглэлийг дуугаар бичих: хөтчийн микрофон (MediaRecorder) → /api/transcribe → текст.
// Зөвшөөрөх хүртэл микрофон нээхгүй, юу ч илгээхгүй. Бичлэгийг хадгалахгүй: текст болмогц (эсвэл болиход) хаяна.
import { createPrefStore } from './prefs';

export const VOICE_PREF_KEY = 'amar.voice.enabled';
export const useVoicePref = createPrefStore(VOICE_PREF_KEY);

/** Нэг бичлэгийн дээд хугацаа. */
export const MAX_RECORD_MS = 2 * 60 * 1000;
/** Яриад хангалттай, файл жижиг (2 мин ≈ 0.5 MB). */
const BITS_PER_SECOND = 32_000;
const MIN_BYTES = 800;
const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];

export function voiceSupported(): boolean {
  return typeof MediaRecorder !== 'undefined' && typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
}

/** Нэг бичлэг. */
export interface Take {
  /** Зогсоож, бичлэгийг буцаана. */
  stop(): Promise<Blob>;
  /** Зогсоож, бичлэгийг хаяна. */
  cancel(): void;
}

/** Нээлттэй микрофон: хаах хүртэл хэд хэдэн бичлэг хийж болно (дуугаар ярилцах горим). */
export interface Mic {
  /** Дууны хүчийг хэмжихэд. */
  stream: MediaStream;
  record(): Take;
  close(): void;
}

/** Микрофон нээнэ. Зөвшөөрөөгүй, төхөөрөмжгүй бол алдаа шиднэ. */
export async function openMic(): Promise<Mic> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  return {
    stream,
    close: () => stream.getTracks().forEach((t) => t.stop()),
    record: () => {
      const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: BITS_PER_SECOND });
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.start();
      return {
        stop: () =>
          new Promise((resolve) => {
            const done = () => resolve(new Blob(chunks, { type: rec.mimeType || mimeType || 'audio/webm' }));
            if (rec.state === 'inactive') {
              done();
              return;
            }
            rec.onstop = done;
            rec.stop();
          }),
        cancel: () => {
          rec.ondataavailable = null;
          if (rec.state !== 'inactive') rec.stop();
        },
      };
    },
  };
}

/** Ганц бичлэг (тэмдэглэл): дуусмагц микрофоныг хаана. */
export async function startRecording(): Promise<Take> {
  const mic = await openMic();
  try {
    const take = mic.record();
    return {
      stop: async () => {
        const audio = await take.stop();
        mic.close();
        return audio;
      },
      cancel: () => {
        take.cancel();
        mic.close();
      },
    };
  } catch (e) {
    mic.close();
    throw e;
  }
}

export type VoiceResult = { kind: 'text'; text: string } | { kind: 'empty' } | { kind: 'off' } | { kind: 'error' };

export interface VoiceDeps {
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  baseUrl: string;
  timeoutMs: number;
}

function defaultDeps(): VoiceDeps {
  const base = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  return { fetch: (u, i) => fetch(u, i), baseUrl: base, timeoutMs: 42_000 };
}

export async function transcribe(audio: Blob, deps: VoiceDeps = defaultDeps()): Promise<VoiceResult> {
  if (audio.size < MIN_BYTES) return { kind: 'empty' };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), deps.timeoutMs);
  try {
    const res = await deps.fetch(`${deps.baseUrl}/api/transcribe`, {
      method: 'POST',
      headers: { 'content-type': audio.type.split(';')[0] || 'audio/webm' },
      body: audio,
      signal: ctrl.signal,
    });
    // 404: сервергүй (локал вэб), 503: OPENAI_API_KEY тохируулаагүй.
    if (res.status === 503 || res.status === 404) return { kind: 'off' };
    if (!res.ok) return { kind: 'error' };
    const j = (await res.json()) as { ok?: unknown; text?: unknown } | null;
    if (!j || j.ok !== true || typeof j.text !== 'string') return { kind: 'error' };
    const text = j.text.trim();
    return text ? { kind: 'text', text } : { kind: 'empty' };
  } catch {
    return { kind: 'error' };
  } finally {
    clearTimeout(timer);
  }
}

/** Дуугаар бичсэн хэсгийг өмнөх бичвэрийн араас нэмнэ. */
export function appendSpoken(before: string, spoken: string): string {
  const b = before.trimEnd();
  return b ? `${b}\n${spoken}` : spoken;
}
