// Амартай дуугаар ярилцах горимын урсгал: сонсох → бодох → хариулах → дахин сонсох.
// Товчгүй: микрофон горим дуустал нээлттэй, Амар ярьж байхад ярьж эхэлбэл шууд дуугүй болно.
// Дэлгэцээс тусдаа тул тестлэнэ. Аюулын үгийн шалгалт `say` дотор (submitMessage), AI руу явахаас өмнө.
import { detectCrisis } from '../../_review/src/safety/crisis';
import { createPrefStore } from './prefs';
import type { Playback, SpeechResult } from './speech';
import { fetchSpeech, levelMeter, playSpeech, speechParts, toWav } from './speech';
import type { Mic, Take, VoiceResult } from './voice';
import { openMic, transcribe } from './voice';

export const VOICE_CHAT_PREF_KEY = 'amar.voicechat.enabled';
/** Анх «Ярьж эхлэх» дарахад 'on'. Түүнээс өмнө микрофон нээхгүй. */
export const useVoiceChatPref = createPrefStore(VOICE_CHAT_PREF_KEY);

/** Нэг ээлжийн дээд хугацаа. Чатын 500 тэмдэгтэд ойролцоогоор багтана. */
export const MAX_TURN_MS = 40_000;
const TICK_MS = 50;

// ---------- Чимээг таних ----------

export type Heard = 'wait' | 'done' | 'nothing';

/** Ярьж дуусаад 0.8 с чимээгүй бол 'done', 60 с огт ярихгүй бол 'nothing'. `since`: аль хэдийн ярьж эхэлсэн цаг. */
export function silenceDetector(opts: { silenceMs?: number; nothingMs?: number; minSpeechMs?: number; since?: number; now?: number } = {}) {
  const { silenceMs = 800, nothingMs = 60_000, minSpeechMs = 200 } = opts;
  let start: number | null = null;
  let last = opts.now ?? 0;
  let floor = Infinity;
  let loudMs = opts.since === undefined ? 0 : minSpeechMs;
  let lastLoud = last;
  let since = opts.since ?? null;
  return {
    /** Яриа эхэлсэн цаг. Яриагүй бол null. */
    since: () => since,
    hear: (level: number, now: number): Heard => {
      if (start === null) {
        start = now;
        if (opts.now === undefined) last = now;
      }
      // Орчны чимээнд тааруулна. Эхнээсээ ярьсан ч танихаар дээд хязгаартай.
      floor = level < floor ? level : floor + (level - floor) * 0.005;
      if (level > Math.min(0.04, Math.max(0.012, floor * 2.5))) {
        // Ганц тог гэх чимээг яриатай нийлүүлж тоолохгүй.
        if (loudMs < minSpeechMs && since !== null && now - lastLoud > 1000) {
          loudMs = 0;
          since = null;
        }
        since ??= now;
        loudMs += now - last;
        lastLoud = now;
      }
      last = now;
      if (loudMs >= minSpeechMs) return now - lastLoud >= silenceMs ? 'done' : 'wait';
      return now - start >= nothingMs ? 'nothing' : 'wait';
    },
  };
}

/** Амарын дууны цуурайг суралцах хугацаа. */
const LEARN_MS = 400;

/**
 * Амар ярьж (бодож) байхад хэрэглэгч ярьж эхэлснийг мэднэ: 0.3 с тогтвортой яриа.
 * Чанга яригчаас буцаж орох цуурайнаас чанга байх ёстой. `strict` ихсэх тусам хатуу.
 */
export function interruptDetector(opts: { speaking: boolean; strict?: number }) {
  const strict = opts.strict ?? 1;
  let start: number | null = null;
  let last = 0;
  let echo = 0;
  let loudMs = 0;
  let since: number | null = null;
  return {
    since: () => since,
    hear: (level: number, now: number): boolean => {
      if (start === null) {
        start = now;
        last = now;
      }
      const dt = now - last;
      last = now;
      if (opts.speaking && now - start < LEARN_MS) {
        echo = Math.min(0.04, Math.max(echo, level));
        return false;
      }
      const limit = Math.max(opts.speaking ? 0.03 : 0.02, echo * 2.5) * strict;
      if (level > limit) {
        since ??= now;
        loudMs += dt;
      } else {
        loudMs = Math.max(0, loudMs - dt);
        if (loudMs === 0) since = null;
      }
      return loudMs >= 300;
    },
  };
}

const words = (x: string) => x.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Микрофонд Амарын өөрийнх нь дуу орсон уу. Аюулын үгтэй бол хэзээ ч цуурай гэж хаяхгүй. */
export function isEcho(heard: string, reply: string): boolean {
  const h = words(heard);
  if (h.length < 3 || detectCrisis(heard).crisis) return false;
  const r = new Set(words(reply));
  return h.filter((w) => r.has(w)).length / h.length >= 0.8;
}

// ---------- Урсгал ----------

export type VoicePhase = 'idle' | 'opening' | 'listening' | 'thinking' | 'speaking';
export type VoiceNoteKey = 'noMic' | 'empty' | 'error' | 'offline' | 'off' | 'noSound';

export interface VoiceState {
  phase: VoicePhase;
  note: VoiceNoteKey | null;
  /** Дэлгэц дээр бичгээр харуулах сүүлийн хариу. */
  reply: string;
  /** Дууны хүчийг хэмжиж чадахгүй хөтөч: товч харуулна. */
  manual: boolean;
}

/** reply: хариу ирсэн (more = дахин ярьж болно). error: холбогдоогүй. end: горимыг хаана (crisis, хязгаар г.м.). */
export type SayResult = { kind: 'reply'; text: string; more: boolean } | { kind: 'error' } | { kind: 'end' };

export interface VoiceChatDeps {
  say(text: string): Promise<SayResult>;
  onState(s: VoiceState): void;
  onEnd(): void;
  isOffline(): boolean;
  open?: () => Promise<Mic>;
  meter?: (stream: MediaStream) => { read(): number | null; close(): void };
  /** keepMs: бичлэгийн сүүлийн хэдэн мс-ийг л таних (өмнөх чимээгүй, Амарын дууг хасна). */
  transcribe?: (audio: Blob, keepMs?: number) => Promise<VoiceResult>;
  speech?: (text: string) => Promise<SpeechResult>;
  play?: (audio: Blob) => Playback;
  now?: () => number;
}

export interface VoiceChat {
  /** Эхлүүлнэ. Дараа нь товшихгүйгээр үргэлжилнэ; товшвол сонсохыг дуусгана, эсвэл Амарыг таслана. */
  tap(): void;
  /** Зогсоогоод хүлээнэ, микрофоныг хаана (таб нуугдах үед). */
  pause(): void;
  /** Бүгдийг зогсоож, бичлэгийг хаяна. Дараа нь юу ч хийхгүй. */
  close(): void;
}

interface HeardText {
  text: string;
  /** Юу ч таниагүй шалтгаан. text байвал null. */
  fail: 'empty' | 'error' | 'off' | null;
}
const NOTHING: Promise<HeardText> = Promise.resolve({ text: '', fail: null });

export function createVoiceChat(d: VoiceChatDeps): VoiceChat {
  const open = d.open ?? openMic;
  const meter = d.meter ?? levelMeter;
  const toText = d.transcribe ?? (async (a: Blob, keepMs?: number) => transcribe(await toWav(a, keepMs)));
  const speech = d.speech ?? ((x: string) => fetchSpeech(x));
  const play = d.play ?? playSpeech;
  const now = d.now ?? Date.now;

  let state: VoiceState = { phase: 'idle', note: null, reply: '', manual: false };
  let closed = false;
  // Таслагдсан, зогссон үеийн хуучин ажлыг таних дугаар.
  let run = 0;
  let mic: Mic | null = null;
  let recording: Take | null = null;
  let stopWatch: (() => void) | null = null;
  let playback: Playback | null = null;

  let ear = silenceDetector();
  let listenFrom = 0;
  let interrupt = interruptDetector({ speaking: false });
  let strict = 1;
  let interrupted = false;
  let failures = 0;

  // Танигдсан ч илгээгдээгүй яриа: бодох зуур үргэлжлүүлж ярьвал дараагийнхтай нийлнэ.
  let carry = NOTHING;
  // Илгээсэн ч хариуг нь уншиж эхлээгүй зурвас.
  let asked: Promise<SayResult> | null = null;
  // Хариуны уншаагүй хэсэг: санамсаргүй чимээнд тасарвал эндээс үргэлжилнэ.
  let rest: Promise<SpeechResult>[] = [];
  let more = true;

  const set = (s: Partial<VoiceState>) => {
    if (closed) return;
    state = { ...state, ...s };
    d.onState(state);
  };

  function shutDown(): void {
    run += 1;
    stopWatch?.();
    stopWatch = null;
    recording?.cancel();
    recording = null;
    playback?.stop();
    playback = null;
    mic?.close();
    mic = null;
    carry = NOTHING;
    rest = [];
  }
  const standBy = (note: VoiceNoteKey | null) => {
    shutDown();
    failures = 0;
    set({ phase: 'idle', note });
  };
  function close(): void {
    shutDown();
    closed = true;
  }
  const end = () => {
    if (closed) return;
    close();
    d.onEnd();
  };

  async function start(): Promise<void> {
    shutDown();
    const id = run;
    if (d.isOffline()) {
      set({ phase: 'idle', note: 'offline' });
      return;
    }
    set({ phase: 'opening', note: null });
    let m: Mic;
    try {
      m = await open();
      if (id !== run) {
        m.close();
        return;
      }
      mic = m;
      recording = m.record();
    } catch {
      if (id === run) standBy('noMic');
      return;
    }
    watch(m);
    listen();
  }

  /** Горим дуустал микрофоныг сонсоно: сонсох үед дуусахыг, Амар ярих үед таслахыг мэднэ. */
  function watch(m: Mic): void {
    let levels: ReturnType<typeof meter> | null = null;
    try {
      levels = meter(m.stream);
    } catch {
      levels = null;
    }
    let deafSince: number | null = null;
    const timer = setInterval(() => {
      const t = now();
      const level = levels?.read() ?? null;
      if (level === null) deafSince ??= t;
      else deafSince = null;
      const manual = deafSince !== null && t - deafSince >= 1500;
      if (manual !== state.manual) set({ manual });

      if (state.phase === 'listening') {
        const h = level === null ? 'wait' : ear.hear(level, t);
        if (h === 'nothing') standBy('empty');
        else if (h === 'done' || t - (level === null ? listenFrom : (ear.since() ?? t)) >= MAX_TURN_MS) void answer();
      } else if (level !== null && (state.phase === 'thinking' || state.phase === 'speaking') && interrupt.hear(level, t)) {
        cutIn(interrupt.since() ?? t);
      }
    }, TICK_MS);
    stopWatch = () => {
      clearInterval(timer);
      levels?.close();
    };
  }

  function listen(note: VoiceNoteKey | null = null): void {
    listenFrom = now();
    ear = silenceDetector();
    interrupted = false;
    set({ phase: 'listening', note });
  }

  /** Хэрэглэгч ярьж эхэллээ: Амар шууд дуугүй болж сонсоно. */
  function cutIn(since: number): void {
    run += 1;
    playback?.stop();
    playback = null;
    interrupted = true;
    listenFrom = since;
    ear = silenceDetector({ since, now: now() });
    set({ phase: 'listening', note: null });
  }

  async function answer(): Promise<void> {
    if (!recording || !mic) return;
    const id = run;
    const since = ear.since();
    const keepMs = since === null ? undefined : now() - since + 500;
    const taken = recording;
    const reply = interrupted ? state.reply : '';
    const before = carry;
    interrupt = interruptDetector({ speaking: false, strict });
    set({ phase: 'thinking', note: null });
    // Шинэ бичлэгийг хуучныг зогсоохоос өмнө эхлүүлнэ: үргэлжлүүлж ярьсан үг алдагдахгүй.
    try {
      recording = mic.record();
    } catch {
      recording = null;
    }
    carry = (async (): Promise<HeardText> => {
      const heard = await toText(await taken.stop(), keepMs);
      const b = await before;
      if (heard.kind === 'text' && !isEcho(heard.text, reply)) return { text: `${b.text} ${heard.text}`.trim(), fail: null };
      return { text: b.text, fail: b.text ? null : heard.kind === 'text' ? 'empty' : heard.kind };
    })();
    const h = await carry;
    if (id !== run) return;

    if (h.fail === 'off') {
      standBy('off');
      return;
    }
    if (h.fail) {
      // Ханиах, цуурай зэрэг чимээ тасалсан бол Амар үргэлжлүүлнэ, дараа нь илүү хатуу шалгана.
      if (h.fail === 'empty' && (asked || rest.length > 0)) {
        strict = Math.min(4, strict * 1.5);
        if (asked) await hearReply(id, asked);
        else await speakRest(id);
        return;
      }
      again(h.fail);
      return;
    }
    // Өмнөх зурвас замдаа байвал дуустал нь хүлээнэ, дараа нь шинийг илгээнэ.
    if (asked) {
      const prev = await asked;
      if (prev.kind === 'end') end();
      // Дахин ярьж эхэлсэн: энэ үг carry дотор үлдэж, дараагийнхтай хамт явна.
      if (id !== run) return;
    }
    carry = NOTHING;
    rest = [];
    asked = d.say(h.text);
    await hearReply(id, asked);
  }

  /** Алдаа, хоосон сонсголын дараа дахин сонсоно. Гурав дараалбал зогсоно. */
  function again(note: 'empty' | 'error'): void {
    failures += 1;
    if (d.isOffline()) standBy('offline');
    else if (failures >= 3) standBy(note);
    else listen(note === 'empty' ? null : note);
  }

  async function hearReply(id: number, p: Promise<SayResult>): Promise<void> {
    const res = await p;
    if (res.kind === 'end') {
      // Аюулын үг илэрсэн бол дундуур нь ярьж байсан ч заавал хаана.
      end();
      return;
    }
    if (id !== run) return;
    asked = null;
    if (res.kind === 'error') {
      again('error');
      return;
    }
    failures = 0;
    more = res.more;
    set({ reply: res.text });
    // Хэсгүүдийг зэрэг татна: эхний өгүүлбэр бэлэн болмогц уншиж эхэлнэ.
    rest = speechParts(res.text).map((x) => speech(x));
    await speakRest(id);
  }

  async function speakRest(id: number): Promise<void> {
    let note: VoiceNoteKey | null = null;
    for (let next = rest[0]; next; next = rest[0]) {
      const sound = await next;
      if (id !== run) return;
      let ok = false;
      if (sound.kind === 'audio') {
        const p = play(sound.audio);
        playback = p;
        if (state.phase !== 'speaking') {
          interrupt = interruptDetector({ speaking: true, strict });
          set({ phase: 'speaking' });
        }
        ok = await p.done;
        if (id !== run) return;
        playback = null;
      }
      if (!ok) {
        note = 'noSound';
        break;
      }
      rest = rest.slice(1);
    }
    rest = [];
    if (more) listen(note);
    else end();
  }

  return {
    tap: () => {
      if (closed) return;
      if (state.phase === 'idle') void start();
      else if (state.phase === 'listening') void answer();
      else if (state.phase === 'speaking') cutIn(now());
    },
    pause: () => {
      if (!closed && state.phase !== 'idle') standBy(null);
    },
    close,
  };
}
