// Амарын хариуг дуугаар: /api/speak → WAV → тоглуулна. Дууг хадгалахгүй, тоглуулаад хаяна.

/** Чимээгүй WAV: утасны хөтөч эхний товшилтоор дуу тоглуулах эрх нээхэд хэрэгтэй. */
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

let player: HTMLAudioElement | null = null;
let context: AudioContext | null = null;

/** Товшилтын дотор (await-ийн өмнө) дуудна. Эс бөгөөс iPhone дараа нь дууг хаана. */
export function unlockAudio(): void {
  try {
    if (!player && typeof Audio !== 'undefined') {
      player = new Audio(SILENCE);
      void player.play().catch(() => undefined);
    }
    if (!context && typeof AudioContext !== 'undefined') context = new AudioContext();
    if (context?.state === 'suspended') void context.resume().catch(() => undefined);
  } catch {
    // дуугүй ч хариу бичгээр гарна
  }
}

/** Микрофоны дууны хүч (RMS, 0–1). Хэмжиж чадахгүй бол null буцаана. */
export function levelMeter(stream: MediaStream): { read(): number | null; close(): void } {
  const ctx = context;
  if (!ctx) return { read: () => null, close: () => undefined };
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);
  const buf = new Float32Array(analyser.fftSize);
  return {
    read: () => {
      if (ctx.state !== 'running') {
        void ctx.resume().catch(() => undefined);
        return null;
      }
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const x of buf) sum += x * x;
      return Math.sqrt(sum / buf.length);
    },
    close: () => source.disconnect(),
  };
}

/** 16 бит, нэг сувагтай WAV. */
export function encodeWav(samples: Float32Array, rate: number): Blob {
  const v = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const tag = (o: number, x: string) => [...x].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  tag(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 2, true);
  tag(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  tag(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  samples.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
  return new Blob([v.buffer], { type: 'audio/wav' });
}

const STT_RATE = 16_000;

/**
 * Хөтчийн бичлэгийг (webm, mp4) Чимэгэ таних WAV болгоно. Болохгүй бол байгаагаар нь буцаана (OpenAI таньдаг).
 * keepMs: зөвхөн сүүлийн хэсгийг үлдээнэ.
 */
export async function toWav(audio: Blob, keepMs?: number): Promise<Blob> {
  try {
    if (!context) return audio;
    const full = await context.decodeAudioData(await audio.arrayBuffer());
    const from = keepMs === undefined ? 0 : Math.max(0, full.duration - keepMs / 1000);
    const off = new OfflineAudioContext(1, Math.ceil((full.duration - from) * STT_RATE), STT_RATE);
    const source = off.createBufferSource();
    source.buffer = full;
    source.connect(off.destination);
    source.start(0, from);
    return encodeWav((await off.startRendering()).getChannelData(0), STT_RATE);
  } catch {
    return audio;
  }
}

/** Серверийн функцүүдийг урьдчилж сэрээнэ. Хоосон хүсэлт: ямар ч өгөгдөл явахгүй. */
export function warmUp(): void {
  const { baseUrl } = defaultDeps();
  for (const path of ['transcribe', 'chat', 'speak']) {
    void fetch(`${baseUrl}/api/${path}`, { method: 'OPTIONS' }).catch(() => undefined);
  }
}

/** Үүнээс урт хариуны эхний өгүүлбэрийг түрүүлж уншуулна. Богинод салгахгүй: Чимэгэ-ийн дуудалт хэмнэнэ. */
const SPLIT_FROM = 100;
const MIN_FIRST = 25;

/** Хариу → [эхний өгүүлбэр, үлдсэн нь] эсвэл [бүтэн]. */
export function speechParts(text: string): string[] {
  if (text.length <= SPLIT_FROM) return [text];
  const end = /[.!?…]\s+/g;
  for (let m = end.exec(text); m; m = end.exec(text)) {
    const cut = m.index + 1;
    if (cut >= MIN_FIRST) return [text.slice(0, cut), text.slice(cut).trim()].filter(Boolean);
  }
  return [text];
}

export type SpeechResult = { kind: 'audio'; audio: Blob } | { kind: 'off' } | { kind: 'error' };

export interface SpeechDeps {
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  baseUrl: string;
  timeoutMs: number;
}

function defaultDeps(): SpeechDeps {
  const base = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  return { fetch: (u, i) => fetch(u, i), baseUrl: base, timeoutMs: 23_000 };
}

export async function fetchSpeech(text: string, deps: SpeechDeps = defaultDeps()): Promise<SpeechResult> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), deps.timeoutMs);
  try {
    const res = await deps.fetch(`${deps.baseUrl}/api/speak`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: ctrl.signal,
    });
    // 404: сервергүй (локал вэб), 503: Чимэгэ токен тохируулаагүй.
    if (res.status === 503 || res.status === 404) return { kind: 'off' };
    if (!res.ok || !(res.headers.get('content-type') ?? '').startsWith('audio/')) return { kind: 'error' };
    return { kind: 'audio', audio: await res.blob() };
  } catch {
    return { kind: 'error' };
  } finally {
    clearTimeout(timer);
  }
}

export interface Playback {
  /** true = дуустал уншсан, false = тоглуулж чадсангүй. Зогсоовол шийдэгдэхгүй. */
  done: Promise<boolean>;
  stop(): void;
}

export function playSpeech(audio: Blob): Playback {
  const el = player ?? new Audio();
  player = el;
  const url = URL.createObjectURL(audio);
  const clean = () => {
    el.onended = null;
    el.onerror = null;
    URL.revokeObjectURL(url);
  };
  const done = new Promise<boolean>((resolve) => {
    const end = (ok: boolean) => {
      clean();
      resolve(ok);
    };
    el.onended = () => end(true);
    el.onerror = () => end(false);
    el.src = url;
    el.play().catch((e: unknown) => {
      // stop() дуудсанаас болсон тасалдал алдаа биш.
      if (!(e instanceof DOMException && e.name === 'AbortError')) end(false);
    });
  });
  return {
    done,
    stop: () => {
      el.pause();
      clean();
    },
  };
}
