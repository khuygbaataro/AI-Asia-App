// Дуугаар ярилцах горим: Чимэгэ сервер (/api/speak), чимээгүйг таних, сонсох → бодох → хариулах урсгал.
import type { RateLimiter } from '../api/_lib/shared';
import { chimegeTranscriber, handleTranscribe, pickTranscriber, transcribeDepsFromEnv } from '../api/_lib/transcribe';
import type { SpeakDeps } from '../api/_lib/speak';
import { chimegeSpeaker, cyrillicOnly, handleSpeak, joinWavs, MAX_SPEECH_TEXT, speakable, speakDepsFromEnv, splitSpeech } from '../api/_lib/speak';
import { encodeWav, fetchSpeech, speechParts } from '../src/ai/speech';
import type { Playback } from '../src/ai/speech';
import type { Mic } from '../src/ai/voice';
import type { SayResult, VoiceChatDeps, VoiceState } from '../src/ai/voiceChat';
import { createVoiceChat, interruptDetector, isEcho, MAX_TURN_MS, silenceDetector } from '../src/ai/voiceChat';
import { ui } from '../src/content';

function wav(bytes: number[], rate = 22050): ArrayBuffer {
  const b = new Uint8Array(44 + bytes.length);
  const v = new DataView(b.buffer);
  const tag = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  tag(0, 'RIFF');
  v.setUint32(4, b.length - 8, true);
  tag(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  tag(36, 'data');
  v.setUint32(40, bytes.length, true);
  b.set(bytes, 44);
  return b.buffer;
}

const open: RateLimiter = { take: () => true };
const deps = (extra: Partial<SpeakDeps> = {}): SpeakDeps => ({ speak: async () => wav([1, 2]), limiter: open, now: () => 0, timeoutMs: 1000, ...extra });
const req = (body: unknown = { text: 'Сайн уу' }, headers: Record<string, string> = {}) =>
  new Request('https://amar.example/api/speak', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://amar.example', host: 'amar.example', ...headers },
    body: JSON.stringify(body),
  });

describe('server: /api/speak', () => {
  it('текст → дуу, кэшлэхгүй', async () => {
    const res = await handleSpeak(req(), deps());
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('audio/wav');
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
  it('өөр origin 403, токенгүй 503, хязгаар 429, буруу бие 400, урт 413, Чимэгэ алдаа 502', async () => {
    const speak = jest.fn(async () => null);
    const st = async (r: Request, d: Partial<SpeakDeps> = {}) => (await handleSpeak(r, deps({ speak, ...d }))).status;
    expect(await st(req({ text: 'а' }, { origin: 'https://evil.example' }))).toBe(403);
    expect(await st(req(), { speak: null })).toBe(503);
    expect(await st(req(), { limiter: { take: () => false } })).toBe(429);
    expect(await st(req({ text: ' ' }))).toBe(400);
    expect(await st(req({ text: 'а', name: 'б' }))).toBe(400);
    expect(await st(req({ text: 'а'.repeat(MAX_SPEECH_TEXT + 1) }))).toBe(413);
    expect(speak).not.toHaveBeenCalled();
    expect(await st(req())).toBe(502);
    expect(speakDepsFromEnv({}).speak).toBeNull();
    expect(speakDepsFromEnv({ CHIMEGE_TOKEN: 't' }).speak).not.toBeNull();
  });
  it('Чимэгэ: тоотой хэсгийг эхлээд задална, токен зөвхөн толгойд', async () => {
    const f = jest.fn(async (u: string, _i: RequestInit) => (u.endsWith('normalize-text') ? new Response('Таван минут амьсгална.') : new Response(wav([1, 2]))));
    expect(await chimegeSpeaker('tok', f)('5 минут амьсгална.', 1000)).not.toBeNull();
    expect(f.mock.calls.map((c) => [c[0], c[1].body])).toEqual([
      ['https://api.chimege.com/v1.2/normalize-text', '5 минут амьсгална.'],
      ['https://api.chimege.com/v1.2/synthesize', 'Таван минут амьсгална.'],
    ]);
    expect((f.mock.calls[1]?.[1].headers as Record<string, string>).token).toBe('tok');
  });
  it('цэвэр кирилл бол шууд дуу болгоно; аль нэг хэсэг бүтэхгүй бол null', async () => {
    const f = jest.fn(async (_u: string, _i: RequestInit) => new Response(wav([1, 2])));
    await chimegeSpeaker('t', f)('Сайн байна уу?', 1000);
    expect(f).toHaveBeenCalledTimes(1);
    expect(await chimegeSpeaker('t', async () => new Response('', { status: 403 }))('Сайн уу', 1000)).toBeNull();
    expect(await chimegeSpeaker('t', async () => Promise.reject(new Error('x')))('Сайн уу', 1000)).toBeNull();
  });
  it('тусламжийн утсыг цифрээр, emoji-г уншихгүй, хуваахад үг алдахгүй', () => {
    expect(speakable('1800-2000, AI')).toBe('арван найм, тэг тэг, хорь, тэг тэг, эй ай');
    expect(cyrillicOnly('Сайн 🙂 «уу»')).toBe('Сайн уу');
    const text = Array.from({ length: 40 }, (_, i) => (i % 9 === 8 ? 'амарна.' : 'өнөөдөр')).join(' ');
    const parts = splitSpeech(text, 60);
    expect(parts.every((p) => p.length <= 60)).toBe(true);
    expect(parts.join(' ')).toBe(text);
  });
  it('WAV-уудыг нэгтгэнэ; эвдэрхий, өөр форматтай бол null', () => {
    const j = joinWavs([wav([1, 2]), wav([3, 4, 5, 6])]);
    expect([...new Uint8Array(j ?? new ArrayBuffer(0)).slice(44)]).toEqual([1, 2, 3, 4, 5, 6]);
    expect(joinWavs([wav([1, 2]), wav([1, 2], 8000)])).toBeNull();
    expect(joinWavs([new ArrayBuffer(100)])).toBeNull();
  });
});

describe('server: яриа таних (Чимэгэ, нөөц нь OpenAI)', () => {
  const audio = new ArrayBuffer(2000);
  it('Чимэгэ: заавраар нь дуудна, алдаа бол null', async () => {
    const f = jest.fn(async (_u: string, _i: RequestInit) => new Response('Ядарч байна.'));
    expect(await chimegeTranscriber('tok', f)(audio, 'audio/wav', 1000)).toBe('Ядарч байна.');
    expect(f.mock.calls[0]?.[0]).toBe('https://api.chimege.com/v1.2/transcribe');
    expect(f.mock.calls[0]?.[1].headers).toEqual({ 'content-type': 'application/octet-stream', punctuate: 'true', token: 'tok' });
    expect(await chimegeTranscriber('t', async () => new Response('limit', { status: 403 }))(audio, 'audio/wav', 1000)).toBeNull();
  });
  it('WAV → Чимэгэ, webm → OpenAI, Чимэгэ бүтэхгүй бол OpenAI', async () => {
    const c = jest.fn(async (): Promise<string | null> => 'ч');
    const o = jest.fn(async (): Promise<string | null> => 'о');
    const pick = pickTranscriber(c, o);
    expect(await pick?.(audio, 'audio/wav', 9000)).toBe('ч');
    expect(o).not.toHaveBeenCalled();
    expect(await pick?.(audio, 'audio/webm', 9000)).toBe('о');
    expect(c).toHaveBeenCalledTimes(1);
    c.mockResolvedValue(null);
    expect(await pick?.(audio, 'audio/wav', 9000)).toBe('о');
    expect(pickTranscriber(null, null)).toBeNull();
    expect(transcribeDepsFromEnv({ CHIMEGE_STT_TOKEN: 't' }).transcribe).not.toBeNull();
  });
  it('апп WAV явуулахад сервер хүлээж авна', async () => {
    const body = encodeWav(new Float32Array(1000).fill(2), 16_000);
    expect(body.size).toBe(2044);
    const r = new Request('https://amar.example/api/transcribe', {
      method: 'POST',
      headers: { 'content-type': 'audio/wav', origin: 'https://amar.example', host: 'amar.example' },
      body: new Uint8Array(2044),
    });
    const res = await handleTranscribe(r, { transcribe: async (_a, type) => type, limiter: open, now: () => 0, timeoutMs: 1000 });
    expect(await res.json()).toEqual({ ok: true, text: 'audio/wav' });
  });
});

describe('speechParts', () => {
  it('богиныг салгахгүй, уртын эхний өгүүлбэрийг салгана, үг алдахгүй', () => {
    expect(speechParts('Сайн уу. Яаж байна?')).toHaveLength(1);
    const long = `Тийм ээ. ${'Өнөөдөр их ачаалалтай өдөр байжээ. '.repeat(6)}`.trim();
    const parts = speechParts(long);
    expect(parts).toHaveLength(2);
    expect(parts[0]).toBe('Тийм ээ. Өнөөдөр их ачаалалтай өдөр байжээ.');
    expect(parts.join(' ')).toBe(long);
    expect(speechParts('а'.repeat(300))).toHaveLength(1);
  });
});

describe('client: fetchSpeech', () => {
  const run = (r: Response) => fetchSpeech('Сайн', { fetch: async () => r, baseUrl: '', timeoutMs: 100 });
  it('дуу, холбоогүй, алдаа', async () => {
    expect((await run(new Response(wav([1]), { headers: { 'content-type': 'audio/wav' } }))).kind).toBe('audio');
    expect((await run(new Response('', { status: 503 }))).kind).toBe('off');
    expect((await run(new Response('<html>', { headers: { 'content-type': 'text/html' } }))).kind).toBe('error');
  });
});

describe('silenceDetector', () => {
  const feed = (levels: [number, number][]) => {
    const d = silenceDetector();
    let t = 0;
    for (const [level, ms] of levels) for (let i = 0; i < ms; i += 100) {
      const h = d.hear(level, (t += 100));
      if (h !== 'wait') return [h, t];
    }
    return ['wait', t];
  };
  it('ярьж дуусаад чимээгүй болмогц зогсоно, богино завсарт зогсохгүй', () => {
    expect(feed([[0.004, 1000], [0.1, 2000], [0.004, 600], [0.1, 1000], [0.004, 3000]])[0]).toBe('done');
    expect(feed([[0.1, 2000], [0.004, 600]])[0]).toBe('wait');
  });
  it('эхнээсээ ярьсан ч, шуугиантай орчинд ч танина; огт ярихгүй бол nothing', () => {
    expect(feed([[0.08, 3000], [0.004, 2000]])[0]).toBe('done');
    expect(feed([[0.015, 1000], [0.12, 2000], [0.015, 2000]])[0]).toBe('done');
    expect(feed([[0.004, 61_000]])[0]).toBe('nothing');
  });
});

describe('урсгал', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  function setup(extra: Partial<VoiceChatDeps> = {}, said: SayResult = { kind: 'reply', text: 'Би сонсож байна.', more: true }) {
    const states: VoiceState[] = [];
    const cancel = jest.fn();
    const stopSound = jest.fn();
    let finish: (ok: boolean) => void = () => undefined;
    let level: number | null = null;
    const record = jest.fn(() => ({ stop: async () => new Blob(['x']), cancel }));
    const closeMic = jest.fn();
    const openMic = jest.fn(async (): Promise<Mic> => ({ stream: {} as MediaStream, record, close: closeMic }));
    const say = jest.fn(async (_t: string) => said);
    const onEnd = jest.fn();
    const v = createVoiceChat({
      say,
      onEnd,
      onState: (s) => states.push(s),
      isOffline: () => false,
      open: openMic,
      meter: () => ({ read: () => level, close: () => undefined }),
      transcribe: async () => ({ kind: 'text', text: 'Ядарч байна' }),
      speech: async () => ({ kind: 'audio', audio: new Blob(['a']) }),
      play: (): Playback => ({ done: new Promise((r) => (finish = r)), stop: stopSound }),
      ...extra,
    });
    const flush = () => jest.advanceTimersByTimeAsync(0);
    /** Микрофонд ийм хүчтэй дуу ийм удаан орлоо. */
    const hear = async (l: number, ms: number) => {
      level = l;
      await jest.advanceTimersByTimeAsync(ms);
    };
    return { v, states, last: () => states.at(-1), closeMic, stopSound, openMic, say, onEnd, flush, finish: (ok: boolean) => finish(ok), hear };
  }

  it('сонсоно → бодно → хариулна → дахин сонсоно', async () => {
    const x = setup();
    x.v.tap();
    await x.flush();
    expect(x.last()?.phase).toBe('listening');
    x.v.tap();
    await x.flush();
    expect(x.say).toHaveBeenCalledWith('Ядарч байна');
    expect(x.last()).toMatchObject({ phase: 'speaking', note: null, reply: 'Би сонсож байна.' });
    x.finish(true);
    await x.flush();
    expect(x.last()?.phase).toBe('listening');
    expect(x.openMic).toHaveBeenCalledTimes(1);
    x.v.close();
  });
  it('crisis (end) бол дуу гаргахгүй, горимыг хаана', async () => {
    const speech = jest.fn();
    const x = setup({ speech }, { kind: 'end' });
    x.v.tap();
    await x.flush();
    x.v.tap();
    await x.flush();
    expect(x.onEnd).toHaveBeenCalledTimes(1);
    expect(speech).not.toHaveBeenCalled();
  });
  it('Чимэгэ холбоогүй бол хариуг бичгээр үлдээгээд сонсоно', async () => {
    const x = setup({ speech: async () => ({ kind: 'off' }) });
    x.v.tap();
    await x.flush();
    x.v.tap();
    await x.flush();
    expect(x.last()).toMatchObject({ phase: 'listening', note: 'noSound', reply: 'Би сонсож байна.' });
    x.v.close();
  });
  it('урт хариуг хэсгээр дараалж уншаад дараа нь сонсоно; дундуур нь таславал үлдсэнийг уншихгүй', async () => {
    const text = 'Өнөөдөр их ачаалалтай өдөр байжээ. '.repeat(6).trim();
    const speech = jest.fn(async (_x: string) => ({ kind: 'audio' as const, audio: new Blob(['a']) }));
    const x = setup({ speech }, { kind: 'reply', text, more: true });
    x.v.tap();
    await x.flush();
    x.v.tap();
    await x.flush();
    expect(speech).toHaveBeenCalledTimes(2);
    x.finish(true);
    await x.flush();
    expect(x.last()?.phase).toBe('speaking');
    x.finish(true);
    await x.flush();
    expect(x.last()?.phase).toBe('listening');
    x.v.close();
  });
  it('ярьж байхад товшвол таслаад сонсоно', async () => {
    const x = setup();
    x.v.tap();
    await x.flush();
    x.v.tap();
    await x.flush();
    x.v.tap();
    await x.flush();
    expect(x.stopSound).toHaveBeenCalled();
    expect(x.last()?.phase).toBe('listening');
    x.v.close();
  });
  it('хаавал бичлэгийг хаяж, хожуу ирсэн хариунд дуугарахгүй', async () => {
    let release: (r: SayResult) => void = () => undefined;
    const speech = jest.fn();
    const x = setup({ speech, say: () => new Promise((r) => (release = r)) });
    x.v.tap();
    await x.flush();
    x.v.tap();
    await x.flush();
    x.v.close();
    release({ kind: 'reply', text: 'хожуу', more: true });
    await x.flush();
    expect(speech).not.toHaveBeenCalled();
    const y = setup();
    y.v.tap();
    await y.flush();
    y.v.close();
    expect(y.closeMic).toHaveBeenCalled();
  });
  it('дээд хугацаанд өөрөө илгээнэ; микрофонгүй, интернэтгүй бол хэлнэ', async () => {
    const x = setup();
    x.v.tap();
    await x.flush();
    await jest.advanceTimersByTimeAsync(MAX_TURN_MS + 200);
    expect(x.say).toHaveBeenCalledTimes(1);
    x.v.close();
    const y = setup({ open: async () => Promise.reject(new Error('no')) });
    y.v.tap();
    await y.flush();
    expect(y.last()?.note).toBe('noMic');
    const z = setup({ isOffline: () => true });
    z.v.tap();
    expect(z.last()?.note).toBe('offline');
    expect(z.openMic).not.toHaveBeenCalled();
  });
  it('товчгүй: ярьж дуусмагц хариулна, Амарыг таслаад ярихад шууд дуугүй болж сонсоно', async () => {
    const heard: (number | undefined)[] = [];
    const texts = ['Ядарч байна', 'Болъё өөр зүйл ярья'];
    const x = setup({
      transcribe: async (_a, keep) => {
        heard.push(keep);
        return { kind: 'text', text: texts.shift() ?? '' };
      },
    });
    x.v.tap();
    await x.hear(0.004, 5000);
    expect(x.say).not.toHaveBeenCalled();
    await x.hear(0.1, 1000);
    await x.hear(0.004, 1000);
    expect(x.say).toHaveBeenCalledTimes(1);
    expect(x.last()?.phase).toBe('speaking');
    // Чимээгүй орсон 5 секунд танилтад явахгүй.
    expect(heard[0]).toBeLessThan(2700);
    // Амарын дууны сул цуурай таслахгүй.
    await x.hear(0.015, 1500);
    expect(x.stopSound).not.toHaveBeenCalled();
    await x.hear(0.12, 400);
    expect(x.stopSound).toHaveBeenCalled();
    expect(x.last()?.phase).toBe('listening');
    await x.hear(0.12, 1000);
    await x.hear(0.004, 1000);
    expect(x.say.mock.calls.map((c) => c[0])).toEqual(['Ядарч байна', 'Болъё өөр зүйл ярья']);
    expect(x.openMic).toHaveBeenCalledTimes(1);
    x.v.close();
    expect(x.closeMic).toHaveBeenCalled();
  });
  it('ханиалга, өөрийнх нь цуурай тасалбал Амар хариугаа үргэлжлүүлнэ', async () => {
    const texts = ['Ядарч байна', '', 'би сонсож байна'];
    const speech = jest.fn(async (_x: string) => ({ kind: 'audio' as const, audio: new Blob(['a']) }));
    const x = setup({
      speech,
      transcribe: async () => {
        const text = texts.shift() ?? '';
        return text ? { kind: 'text', text } : { kind: 'empty' };
      },
    });
    x.v.tap();
    await x.hear(0.1, 500);
    await x.hear(0.004, 1500);
    for (let i = 0; i < 2; i++) {
      expect(x.last()?.phase).toBe('speaking');
      await x.hear(0.2, 400);
      expect(x.last()?.phase).toBe('listening');
      await x.hear(0.004, 1500);
    }
    expect(x.last()?.phase).toBe('speaking');
    expect(x.say).toHaveBeenCalledTimes(1);
    expect(speech).toHaveBeenCalledTimes(1);
    x.v.close();
  });
  it('бодох зуур үргэлжлүүлж ярьвал: таниагүй байвал нийлүүлнэ, илгээсэн бол хариуг нь уншихгүй дараагийнхыг илгээнэ', async () => {
    const waiting: ((t: string) => void)[] = [];
    const x = setup({ transcribe: () => new Promise((r) => waiting.push((text) => r({ kind: 'text', text }))) });
    x.v.tap();
    await x.hear(0.1, 500);
    await x.hear(0.004, 1000);
    await x.hear(0.1, 800);
    await x.hear(0.004, 1000);
    waiting[1]?.('бас нойр хүрэхгүй байна');
    waiting[0]?.('Ажил их');
    await x.flush();
    expect(x.say.mock.calls).toEqual([['Ажил их бас нойр хүрэхгүй байна']]);
    x.v.close();

    const release: ((r: SayResult) => void)[] = [];
    const say = jest.fn((_t: string) => new Promise<SayResult>((r) => release.push(r)));
    const speech = jest.fn(async (_x: string) => ({ kind: 'audio' as const, audio: new Blob(['a']) }));
    const y = setup({ say, speech });
    y.v.tap();
    for (let i = 0; i < 2; i++) {
      await y.hear(0.1, 800);
      await y.hear(0.004, 1000);
    }
    expect(say).toHaveBeenCalledTimes(1);
    release[0]?.({ kind: 'reply', text: 'нэг', more: true });
    await y.flush();
    expect(say).toHaveBeenCalledTimes(2);
    // Гурав дахь яриа эхэлсэн ч хоёр дахь нь алдагдахгүй.
    release[1]?.({ kind: 'reply', text: 'хоёр', more: true });
    await y.flush();
    expect(speech.mock.calls).toEqual([['хоёр']]);
    y.v.close();
  });
  it('бодох зуур ярьж байсан ч аюулын хариу (end) ирвэл шууд хаана', async () => {
    let release: (r: SayResult) => void = () => undefined;
    const x = setup({ say: () => new Promise((r) => (release = r)) });
    x.v.tap();
    await x.hear(0.1, 500);
    await x.hear(0.004, 1000);
    await x.hear(0.1, 500);
    expect(x.last()?.phase).toBe('listening');
    release({ kind: 'end' });
    await x.flush();
    expect(x.onEnd).toHaveBeenCalledTimes(1);
    expect(x.closeMic).toHaveBeenCalled();
  });
  it('таб нуугдвал микрофон хаагдана; удаан юу ч ярихгүй бол зогсоно', async () => {
    const x = setup();
    x.v.tap();
    await x.flush();
    x.v.pause();
    expect(x.closeMic).toHaveBeenCalled();
    expect(x.last()?.phase).toBe('idle');
    const y = setup();
    y.v.tap();
    await y.hear(0.004, 61_000);
    expect(y.last()).toMatchObject({ phase: 'idle', note: 'empty' });
    expect(y.closeMic).toHaveBeenCalled();
  });
  it('цуурайг таних ч аюулын үгийг хэзээ ч хаяхгүй; богино тог чимээ таслахгүй', () => {
    expect(isEcho('Би сонсож байна', 'Би сонсож байна.')).toBe(true);
    expect(isEcho('Би ажлаасаа их ядарч байна', 'Би сонсож байна.')).toBe(false);
    expect(isEcho('Тийм', 'Тийм')).toBe(false);
    expect(isEcho('би амиа хорлохыг бодож байна', 'би амиа хорлохыг бодож байна')).toBe(false);
    const b = interruptDetector({ speaking: true });
    let hit = false;
    for (let t = 0; t < 3000; t += 50) hit = b.hear(t % 1000 < 150 ? 0.2 : 0.005, t) || hit;
    expect(hit).toBe(false);
  });
  it('бичвэрт AI гэдэг нь, дуу хаашаа явах нь бий', () => {
    expect(ui.chat.voice.privacyNote).toMatch(/Чимэгэ.*OpenAI.*Чимэгэ.*AI, хүн биш/);
  });
});
