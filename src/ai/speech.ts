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
      if (ctx.state !== 'running') return null;
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const x of buf) sum += x * x;
      return Math.sqrt(sum / buf.length);
    },
    close: () => source.disconnect(),
  };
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
