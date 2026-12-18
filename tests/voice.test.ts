// Дуугаар тэмдэглэл: сервер (/api/transcribe) ба клиент. Түлхүүр зөвхөн сервер талд, дуунаас өөр юу ч явахгүй.
import type { RateLimiter } from '../api/_lib/shared';
import type { TranscribeDeps } from '../api/_lib/transcribe';
import { handleTranscribe, MAX_AUDIO_BYTES, openAiTranscriber, TRANSCRIBE_MODEL, transcribeDepsFromEnv } from '../api/_lib/transcribe';
import { appendSpoken, transcribe } from '../src/ai/voice';
import { ui } from '../src/content';

const open: RateLimiter = { take: () => true };
const deps = (extra: Partial<TranscribeDeps> = {}): TranscribeDeps => ({
  transcribe: async () => ' Өнөөдөр сайхан өдөр байлаа. ',
  limiter: open,
  now: () => 0,
  timeoutMs: 1000,
  ...extra,
});
const req = (bytes = 2000, headers: Record<string, string> = {}) =>
  new Request('https://amar.example/api/transcribe', {
    method: 'POST',
    headers: { 'content-type': 'audio/webm;codecs=opus', origin: 'https://amar.example', host: 'amar.example', ...headers },
    body: new Uint8Array(bytes),
  });

describe('server: /api/transcribe', () => {
  it('дуу → текст', async () => {
    const res = await handleTranscribe(req(), deps());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, text: 'Өнөөдөр сайхан өдөр байлаа.' });
  });
  it('өөр origin 403, түлхүүргүй 503, хязгаар 429, буруу төрөл 400, хэт том 413, OpenAI алдаа 502', async () => {
    const call = jest.fn(async () => 'x');
    const st = async (r: Request, d: Partial<TranscribeDeps> = {}) => (await handleTranscribe(r, deps({ transcribe: call, ...d }))).status;
    expect(await st(req(2000, { origin: 'https://evil.example' }))).toBe(403);
    expect(await st(req(), { transcribe: null })).toBe(503);
    expect(await st(req(), { limiter: { take: () => false } })).toBe(429);
    expect(await st(req(2000, { 'content-type': 'application/json' }))).toBe(400);
    expect(await st(req(10))).toBe(400);
    expect(await st(req(MAX_AUDIO_BYTES + 1))).toBe(413);
    expect(call).not.toHaveBeenCalled();
    expect(await st(req(), { transcribe: async () => null })).toBe(502);
    expect(transcribeDepsFromEnv({}).transcribe).toBeNull();
    expect(transcribeDepsFromEnv({ OPENAI_API_KEY: 'k' }).transcribe).not.toBeNull();
  });
  it('OpenAI хүсэлт: загвар, монгол хэл, файл; түлхүүр зөвхөн толгойд', async () => {
    const f = jest.fn(async (_u: string, _i: RequestInit) => new Response(JSON.stringify({ text: 'Сайн' }), { status: 200 }));
    expect(await openAiTranscriber('test-key', f)(new ArrayBuffer(2000), 'audio/mp4', 1000)).toBe('Сайн');
    const [url, init] = f.mock.calls[0] ?? [];
    expect(url).toBe('https://api.openai.com/v1/audio/transcriptions');
    const form = init?.body as FormData;
    expect([...form.keys()].sort()).toEqual(['file', 'languages[]', 'model', 'prompt']);
    expect(form.get('model')).toBe(TRANSCRIBE_MODEL);
    expect(form.get('languages[]')).toBe('mn');
    expect((form.get('file') as File).name).toBe('note.mp4');
    expect((init?.headers as Record<string, string>).authorization).toBe('Bearer test-key');
  });
  it('хэлний кодыг хүлээж авахгүй бол (400) кодгүйгээр нэг дахин; бусад алдаанд null', async () => {
    const seen: boolean[] = [];
    const f = async (_u: string, i: RequestInit) => {
      const has = (i.body as FormData).has('languages[]');
      seen.push(has);
      return has ? new Response('{}', { status: 400 }) : new Response(JSON.stringify({ text: 'За' }), { status: 200 });
    };
    expect(await openAiTranscriber('k', f)(new ArrayBuffer(2000), 'audio/webm', 1000)).toBe('За');
    expect(seen).toEqual([true, false]);
    expect(await openAiTranscriber('k', async () => new Response('{}', { status: 401 }))(new ArrayBuffer(2000), 'audio/webm', 1000)).toBeNull();
  });
});

describe('client: transcribe', () => {
  const blob = new Blob([new Uint8Array(2000)], { type: 'audio/webm;codecs=opus' });
  const run = (status: number, body: unknown) =>
    transcribe(blob, { fetch: async () => new Response(JSON.stringify(body), { status }), baseUrl: '', timeoutMs: 1000 });
  it('текст, хоосон, холбогдоогүй, алдаа', async () => {
    expect(await run(200, { ok: true, text: 'Сайн' })).toEqual({ kind: 'text', text: 'Сайн' });
    expect(await run(200, { ok: true, text: '  ' })).toEqual({ kind: 'empty' });
    expect(await run(503, {})).toEqual({ kind: 'off' });
    expect(await run(502, {})).toEqual({ kind: 'error' });
  });
  it('хэт богино бичлэг → сүлжээгүй', async () => {
    const fetchMock = jest.fn();
    expect(await transcribe(new Blob([new Uint8Array(10)]), { fetch: fetchMock, baseUrl: '', timeoutMs: 1000 })).toEqual({ kind: 'empty' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('өмнөх бичвэрийг устгахгүй, араас нь нэмнэ', () => {
    expect(appendSpoken('', 'а')).toBe('а');
    expect(appendSpoken('Гараар. ', 'Дуугаар.')).toBe('Гараар.\nДуугаар.');
  });
  it('зөвшөөрлийн текст OpenAI-г нэрлэнэ', () => {
    expect(ui.journal.voice.consentPoints.join(' ')).toMatch(/OpenAI/);
  });
});
