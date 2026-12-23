// Амартай дуугаар ярилцах горимын урсгал: сонсох → бодох → хариулах → дахин сонсох.
// Дэлгэцээс тусдаа тул тестлэнэ. Аюулын үгийн шалгалт `say` дотор (submitMessage), AI руу явахаас өмнө.
import { createPrefStore } from './prefs';
import type { Playback, SpeechResult } from './speech';
import { fetchSpeech, levelMeter, playSpeech, speechParts, toWav } from './speech';
import type { Recording, VoiceResult } from './voice';
import { startRecording, transcribe } from './voice';

export const VOICE_CHAT_PREF_KEY = 'amar.voicechat.enabled';
/** Анх «Ярьж эхлэх» дарахад 'on'. Түүнээс өмнө микрофон нээхгүй. */
export const useVoiceChatPref = createPrefStore(VOICE_CHAT_PREF_KEY);

/** Нэг ээлжийн дээд хугацаа. Чатын 500 тэмдэгтэд ойролцоогоор багтана. */
export const MAX_TURN_MS = 40_000;
const TICK_MS = 100;

// ---------- Чимээгүй болохыг мэдэх ----------

export type Heard = 'wait' | 'done' | 'nothing';

/** Ярьж дуусаад 1.1 с чимээгүй бол 'done', 10 с огт ярихгүй бол 'nothing'. */
export function silenceDetector(opts: { silenceMs?: number; nothingMs?: number; minSpeechMs?: number } = {}) {
  const { silenceMs = 1100, nothingMs = 10_000, minSpeechMs = 200 } = opts;
  let start: number | null = null;
  let last = 0;
  let floor = Infinity;
  let loudMs = 0;
  let lastLoud = 0;
  return (level: number, now: number): Heard => {
    if (start === null) {
      start = now;
      last = now;
    }
    // Орчны чимээнд тааруулна. Эхнээсээ ярьсан ч танихаар дээд хязгаартай.
    floor = level < floor ? level : floor + (level - floor) * 0.01;
    const loud = level > Math.min(0.04, Math.max(0.012, floor * 2.5));
    if (loud) {
      loudMs += now - last;
      lastLoud = now;
    }
    last = now;
    if (loudMs >= minSpeechMs) return now - lastLoud >= silenceMs ? 'done' : 'wait';
    return now - start >= nothingMs ? 'nothing' : 'wait';
  };
}

// ---------- Урсгал ----------

export type VoicePhase = 'idle' | 'opening' | 'listening' | 'thinking' | 'speaking';
export type VoiceNoteKey = 'noMic' | 'empty' | 'error' | 'offline' | 'off' | 'noSound';

export interface VoiceState {
  phase: VoicePhase;
  note: VoiceNoteKey | null;
  /** Дэлгэц дээр бичгээр харуулах сүүлийн хариу. */
  reply: string;
}

/** reply: хариу ирсэн (more = дахин ярьж болно). error: холбогдоогүй. end: горимыг хаана (crisis, хязгаар г.м.). */
export type SayResult = { kind: 'reply'; text: string; more: boolean } | { kind: 'error' } | { kind: 'end' };

export interface VoiceChatDeps {
  say(text: string): Promise<SayResult>;
  onState(s: VoiceState): void;
  onEnd(): void;
  isOffline(): boolean;
  record?: () => Promise<Recording>;
  meter?: (stream: MediaStream) => { read(): number | null; close(): void };
  transcribe?: (audio: Blob) => Promise<VoiceResult>;
  speech?: (text: string) => Promise<SpeechResult>;
  play?: (audio: Blob) => Playback;
  now?: () => number;
}

export interface VoiceChat {
  /** Том товч: сонсож байвал илгээнэ, ярьж байвал таслаад сонсоно, бусад үед сонсож эхэлнэ. */
  tap(): void;
  /** Зогсоогоод хүлээнэ (таб нуугдах үед). */
  pause(): void;
  /** Бүгдийг зогсоож, бичлэгийг хаяна. Дараа нь юу ч хийхгүй. */
  close(): void;
}

export function createVoiceChat(d: VoiceChatDeps): VoiceChat {
  const record = d.record ?? startRecording;
  const meter = d.meter ?? levelMeter;
  const toText = d.transcribe ?? (async (a: Blob) => transcribe(await toWav(a)));
  const speech = d.speech ?? ((x: string) => fetchSpeech(x));
  const play = d.play ?? playSpeech;
  const now = d.now ?? Date.now;

  let state: VoiceState = { phase: 'idle', note: null, reply: '' };
  let closed = false;
  // Зогсоосны дараа ирсэн хуучин хариуг хаях дугаар.
  let run = 0;
  let recording: Recording | null = null;
  let playback: Playback | null = null;
  let endMeter: (() => void) | null = null;

  const set = (s: Partial<VoiceState>) => {
    if (closed) return;
    state = { ...state, ...s };
    d.onState(state);
  };
  const stopAll = () => {
    run += 1;
    endMeter?.();
    endMeter = null;
    recording?.cancel();
    recording = null;
    playback?.stop();
    playback = null;
  };

  async function listen(): Promise<void> {
    stopAll();
    const id = run;
    if (d.isOffline()) {
      set({ phase: 'idle', note: 'offline' });
      return;
    }
    set({ phase: 'opening', note: null });
    let r: Recording;
    try {
      r = await record();
    } catch {
      if (id === run) set({ phase: 'idle', note: 'noMic' });
      return;
    }
    if (id !== run) {
      r.cancel();
      return;
    }
    recording = r;
    set({ phase: 'listening' });
    watch(r);
  }

  /** Дуусахыг өөрөө мэднэ. Дууны хүчийг хэмжиж чадахгүй бол товшихыг, эсвэл дээд хугацааг хүлээнэ. */
  function watch(r: Recording): void {
    const started = now();
    const heard = silenceDetector();
    let m: ReturnType<typeof meter> | null = null;
    try {
      m = meter(r.stream);
    } catch {
      m = null;
    }
    const timer = setInterval(() => {
      const t = now();
      const level = m?.read() ?? null;
      const h = level === null ? 'wait' : heard(level, t);
      if (h === 'nothing') {
        stopAll();
        set({ phase: 'idle', note: 'empty' });
      } else if (h === 'done' || t - started >= MAX_TURN_MS) {
        void answer();
      }
    }, TICK_MS);
    endMeter = () => {
      clearInterval(timer);
      m?.close();
    };
  }

  async function answer(): Promise<void> {
    const r = recording;
    if (!r) return;
    recording = null;
    endMeter?.();
    endMeter = null;
    const id = run;
    set({ phase: 'thinking' });
    const heard = await toText(await r.stop());
    if (id !== run) return;
    if (heard.kind !== 'text') {
      set({ phase: 'idle', note: heard.kind });
      return;
    }
    const res = await d.say(heard.text);
    if (id !== run) return;
    if (res.kind === 'end') {
      close();
      d.onEnd();
      return;
    }
    if (res.kind === 'error') {
      set({ phase: 'idle', note: d.isOffline() ? 'offline' : 'error' });
      return;
    }
    set({ reply: res.text });
    // Хэсгүүдийг зэрэг татна: эхний өгүүлбэр бэлэн болмогц уншиж эхэлнэ.
    for (const pending of speechParts(res.text).map((x) => speech(x))) {
      const sound = await pending;
      if (id !== run) return;
      if (sound.kind !== 'audio') {
        set({ phase: 'idle', note: 'noSound' });
        return;
      }
      const p = play(sound.audio);
      playback = p;
      set({ phase: 'speaking' });
      const ok = await p.done;
      if (id !== run) return;
      playback = null;
      if (!ok) {
        set({ phase: 'idle', note: 'noSound' });
        return;
      }
    }
    if (res.more) {
      void listen();
    } else {
      close();
      d.onEnd();
    }
  }

  function close(): void {
    stopAll();
    closed = true;
  }

  return {
    tap: () => {
      if (closed || state.phase === 'opening' || state.phase === 'thinking') return;
      if (state.phase === 'listening') void answer();
      else void listen();
    },
    pause: () => {
      if (closed || state.phase === 'idle') return;
      // Хариу хүлээж байхад таслахгүй: микрофон аль хэдийн хаалттай.
      if (state.phase === 'thinking') return;
      stopAll();
      set({ phase: 'idle', note: null });
    },
    close,
  };
}
