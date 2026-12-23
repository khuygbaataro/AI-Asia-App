// Чатботын админ хэсэг: тохиргооны шалгалт, Sonnet туслахын хамгаалалт, нийтлэх урсгал.
import { claudeHelper, handleHelper, HELPER_MODEL, helperRequestBody, mergeProposal, readProposal, REFUSED, supabaseAdmin } from '../api/_lib/chatbotHelper';
import type { HelperDeps } from '../api/_lib/chatbotHelper';
import { memoryRateLimiter } from '../api/_lib/shared';
import adminJson from '../content/draft/admin.json';
import * as edit from '../src/admin/edit';
import { createDemoAdminRepo, errorCode } from '../src/admin/repo';
import { createAdminStore } from '../src/admin/store';
import { chatbotUrl } from '../src/cloud/config';
import type { BotConfig } from '../src/content/chatbot';
import { applyContent, bundled, validateSection } from '../src/content/overrides';
import { memoryStore } from '../src/db/localStorage';

const config = () => bundled('chatbot');
const nothing = { summary: 'x', declined: '', personality: '', phrases: [], avoid: null, examples: null, forms: null, links: null };
const issuesOf = (c: BotConfig) => validateSection('chatbot', c).map((i) => i.code);

describe('тохиргоо', () => {
  it('анхны тохиргоо шалгалтыг давна, апп түүнийг хэрэглэхгүй', () => {
    expect(validateSection('chatbot', config())).toEqual([]);
    expect(applyContent({ chatbot: { эвдэрсэн: true } })).toEqual([]);
  });
  it('алдааны код бүр монгол тайлбартай', () => {
    for (const k of ['botEmpty', 'botButton', 'botUrl', 'botInventedUrl', 'botTarget', 'botLoop', 'botAppLink', 'botLinkPlace', 'botTooMany', 'botDanger', 'botDiagnosis', 'botPromise', 'botScarcity', 'botOverride', 'needsChatbotSql', 'helperFailed']) {
      expect(adminJson.errors).toHaveProperty(k);
    }
  });
  it('аюул, онош, амлалт, буруу холбоостой нийтлэхгүй', () => {
    const c = config();
    c.phrases.greeting = 'Танд гутрал байна.';
    expect(issuesOf(c)).toContain('botDiagnosis');
    c.phrases.greeting = 'Амиа хорлох бодол байна уу?';
    expect(issuesOf(c)).toContain('botDanger');
    const d = config();
    if (d.links[0]) d.links[0].url = 'http://aiasia.vercel.app';
    expect(issuesOf(d)).toContain('botUrl');
  });
  it('асуулт, холбоос хасахад түүн рүү заасан хариулт «Дуусгах» болно', () => {
    const f = edit.newForm('f');
    const q2 = edit.newQuestion('q2');
    const a = f.questions[0]?.answers;
    if (!a?.[0] || !a[1]) throw new Error('хариулт алга');
    a[0].to = { kind: 'question', id: 'q2' };
    a[1].to = { kind: 'link', id: 'form' };
    f.questions.push(q2);
    expect(edit.removeFormQuestion(f, 'q2').questions.map((q) => q.answers[0]?.to)).toEqual([{ kind: 'end' }]);
    const c = { ...config(), forms: [f] };
    c.links.push({ id: 'form', name: 'Судалгаа', button: 'Бөглөх', url: 'https://example.com', place: 'none' });
    expect(edit.removeBotLink(c, 'form').forms[0]?.questions[0]?.answers[1]?.to).toEqual({ kind: 'end' });
  });
  it('юу өөрчлөгдсөнийг өмнө, дараагаар нь харуулна', () => {
    const c = config();
    c.phrases.greeting = 'Сайн уу?';
    c.examples.push({ id: 'e', q: 'Асуулт', a: 'Хариулт' });
    const d = edit.botDiff(config(), c);
    expect(d.map((x) => [x.kind, x.name])).toEqual([['changed', 'Мэндчилгээ'], ['added', 'Асуулт']]);
    expect(d[0]).toMatchObject({ before: config().phrases.greeting, after: 'Сайн уу?' });
  });
  it('нийтэлнэ, буцаана; хуучин SQL-тэй бол ойлгомжтой алдаа', async () => {
    const kv = memoryStore();
    const store = createAdminStore(createDemoAdminRepo(kv), kv);
    await store.getState().start();
    const c = config();
    c.phrases.greeting = 'Сайн уу?';
    store.getState().edit('chatbot', c);
    expect(await store.getState().publish('chatbot', '')).toEqual({ ok: true, version: 1 });
    await store.getState().loadVersion('chatbot', null);
    expect(store.getState().draft.chatbot).toEqual(config());
    expect(errorCode({ message: 'bad_section' })).toBe('needsChatbotSql');
  });
  it('ботын хаяг зөвхөн https', () => {
    expect(chatbotUrl('https://bot.vercel.app/')).toBe('https://bot.vercel.app');
    expect(chatbotUrl('http://bot.vercel.app')).toBeNull();
    expect(chatbotUrl('')).toBeNull();
  });
});

describe('Sonnet туслах', () => {
  it('зөвхөн өөрчилсөн хэсгийг солино; AI унтраалгад хүрэхгүй', () => {
    const c = { ...config(), ai: false };
    const next = mergeProposal(c, { ...nothing, ai: true, phrases: [{ key: 'greeting', text: 'Сайн уу?' }, { key: 'crisis', text: 'x' }] });
    expect(next).toEqual({ ...c, phrases: { ...c.phrases, greeting: 'Сайн уу?' } });
  });
  it('асуумжийн саналыг бүтцэд буулгана', () => {
    const forms = [{ id: 'Stress 1', title: 'Стресс', place: 'start', questions: [{ id: 'q1', text: 'Өнөөдөр ачаалалтай байв уу?', answers: [{ id: 'a', label: 'Тийм', go: 'link', value: 'app' }, { id: 'b', label: 'Үгүй', go: 'end', value: '' }] }] }];
    const r = readProposal({ ...nothing, forms }, 'асуумж нэм', config());
    expect(r).toMatchObject({ issues: [], config: { forms: [{ id: 'stress-1', enabled: true, questions: [{ answers: [{ to: { kind: 'link', id: 'app' } }, { to: { kind: 'end' } }] }] }] } });
  });
  it('дүрэм зөрчсөн, зохиосон холбоостой саналыг тэмдэглэнэ', () => {
    const bad = readProposal({ ...nothing, phrases: [{ key: 'greeting', text: 'Бид таныг эдгээнэ.' }] }, 'x', config());
    expect(bad).toMatchObject({ issues: [{ code: 'botPromise' }] });
    const links = [...config().links, { id: 'x', name: 'Х', button: 'Нээх', url: 'https://evil.example', place: 'none' }];
    expect(readProposal({ ...nothing, links }, 'холбоос нэм', config())).toMatchObject({ issues: [{ code: 'botInventedUrl' }] });
    expect(readProposal({ ...nothing, links }, 'https://evil.example нэм', config())).toMatchObject({ issues: [] });
    expect(readProposal({ ...nothing, links: [] }, 'x', config())).toMatchObject({ issues: [{ code: 'botAppLink' }] });
  });
  it('ноорогт байсан алдааг туслахад тохохгүй', () => {
    const c = config();
    c.examples.push({ id: 'e', q: '', a: '' });
    expect(readProposal({ ...nothing, phrases: [{ key: 'greeting', text: 'Сайн уу?' }] }, 'x', c)).toMatchObject({ issues: [] });
  });
  it('хүсэлтийн хэлбэр: Sonnet 5.6, схемтэй, хориотой параметргүй', () => {
    const b = helperRequestBody('товчил', config());
    expect(b.model).toBe(HELPER_MODEL);
    expect(b).not.toHaveProperty('temperature');
    expect(b).not.toHaveProperty('thinking');
    // API: объект бүр additionalProperties false, union төрөл 16 хүртэл.
    const schema = JSON.stringify(b.output_config);
    expect(schema.match(/"type":"object"/g)?.length).toBe(schema.match(/"additionalProperties":false/g)?.length);
    expect(schema.match(/anyOf/g)?.length).toBeLessThanOrEqual(16);
  });
  it('дутуу, татгалзсан, алдаатай хариу', async () => {
    const with_ = (body: unknown, status = 200) => claudeHelper('k', async () => new Response(JSON.stringify(body), { status }))('x', config());
    const content = [{ type: 'thinking', thinking: '' }, { type: 'text', text: '{"a":1}' }];
    expect(await with_({ stop_reason: 'end_turn', content })).toEqual({ a: 1 });
    expect(await with_({ stop_reason: 'max_tokens', content })).toBeNull();
    expect(await with_({ stop_reason: 'schema_enforcement_failed', content })).toBeNull();
    expect(await with_({ stop_reason: 'refusal', content: [] })).toBe(REFUSED);
    expect(await with_({}, 500)).toBeNull();
  });
});

describe('POST /api/chatbot-helper', () => {
  const deps = (over: Partial<HelperDeps> = {}): HelperDeps => ({
    admin: async (tok) => (tok === 'admin-token-1' ? 'a@b.c' : null),
    call: async () => ({ ...nothing, phrases: [{ key: 'greeting', text: 'Сайн уу?' }] }),
    limiter: memoryRateLimiter(1, 1000),
    now: () => 0,
    ...over,
  });
  const req = (token: string | null, body: unknown = { request: 'товчил', config: config() }, origin = 'https://app.test') =>
    new Request('https://app.test/api/chatbot-helper', {
      method: 'POST',
      headers: { origin, host: 'app.test', 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
  it('админд санал буцаана, хязгаартай', async () => {
    const d = deps();
    const res = await handleHelper(req('admin-token-1'), d);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, issues: [], config: { phrases: { greeting: 'Сайн уу?' } } });
    expect((await handleHelper(req('admin-token-1'), d)).status).toBe(429);
  });
  it('админ биш, өөр сайт, буруу бие, түлхүүргүй бол загварыг дуудахгүй', async () => {
    const call = jest.fn();
    const d = deps({ call });
    expect((await handleHelper(req(null), d)).status).toBe(401);
    expect((await handleHelper(req('someone-else-1'), d)).status).toBe(403);
    expect((await handleHelper(req('admin-token-1', undefined, 'https://evil.test'), d)).status).toBe(403);
    expect((await handleHelper(req('admin-token-1', { request: 'x', config: {} }), d)).status).toBe(400);
    expect((await handleHelper(req('admin-token-1', { request: 'ж'.repeat(1001), config: config() }), d)).status).toBe(400);
    expect(call).not.toHaveBeenCalled();
    expect((await handleHelper(req('admin-token-1'), deps({ call: null }))).status).toBe(503);
  });
  it('эрхийг Supabase-ийн хариугаар шийднэ', async () => {
    const check = (body: unknown, status = 200) => supabaseAdmin({ url: 'https://x.supabase.co', key: 'k' }, async () => new Response(JSON.stringify(body), { status }))('t');
    expect(await check({ email: 'a@b.c', role: 'editor' })).toBe('a@b.c');
    expect(await check({ email: 'a@b.c', role: null })).toBeNull();
    expect(await check({}, 401)).toBeNull();
  });
});
