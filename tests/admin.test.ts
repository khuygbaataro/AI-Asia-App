// Админ панел: нийтэлсэн контент аппыг, ялангуяа crisis урсгалыг эвдэж чадахгүй.
import { questionsOf, scoreTest } from '../_review/src/psych/scoring';
import * as edit from '../src/admin/edit';
import { buildChatContext } from '../src/ai/chat';
import { AdminError, createDemoAdminRepo, errorCode } from '../src/admin/repo';
import { createAdminStore, DRAFT_KEY } from '../src/admin/store';
import { allMoods, enabledTests, exercises, faceOf, getExercise, getMood, getTest, moods, organizations, ui } from '../src/content';
import type { AppTest } from '../src/content';
import { CONTENT_STORAGE_KEY, fetchContent, flushContent, isBusyPath, restoreContent, saveContent } from '../src/content/live';
import {
  applyContent, bundled, editableTexts, SAFETY_ITEMS, validateLibrary, validateOrganizations, validateTests, validateTexts,
} from '../src/content/overrides';
import type { Library } from '../src/content/overrides';
import { memoryStore } from '../src/db/localStorage';
import { assessTest, riskyAnswer } from '../src/psych/customSafety';
import { testSeries } from '../src/psych/growth';
import { needsProfessionalHint } from '../src/psych/results';
import { gaugesFor } from '../src/psych/resultText';
import { requiredRoute } from '../src/screens/flows';
import { emptyData } from '../src/db/types';

const codes = (x: { code: string }[]) => [...new Set(x.map((i) => i.code))];
/** Postgres jsonb объектын түлхүүрийг урт, дараа нь үсгээр эрэмбэлдэг. */
const jsonb = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(jsonb)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.entries(v)
            .sort(([a], [b]) => a.length - b.length || (a < b ? -1 : 1))
            .map(([k, x]) => [k, jsonb(x)]),
        )
      : v;

afterEach(() => {
  applyContent({});
});

function filledTest(): Parameters<typeof edit.setQuestion>[0] {
  let x = edit.newTest('admin-test-a1');
  if (!edit.isCustom(x)) throw new Error('custom биш');
  x = { ...x, name: 'Нойрны асуумж', instruction: 'Сүүлийн 7 хоногоо бодоорой.' };
  if (!edit.isCustom(x)) throw new Error('custom биш');
  let c = x;
  ['Хэзээ ч', 'Заримдаа', 'Ихэвчлэн', 'Үргэлж'].forEach((o, i) => (c = edit.setOption(c, i, o)));
  ['Унтаж чадахгүй байсан', 'Шөнө сэрсэн', 'Өглөө ядарсан'].forEach((q, i) => (c = edit.setQuestion(c, i, q)));
  ['Тогтвортой', 'Дунд зэрэг', 'Анхаарах'].forEach((l, i) => (c = edit.setLevel(c, i, { label: l, text: `${l} тайлбар` })));
  return c;
}
const reviewed = (c: ReturnType<typeof filledTest>): AppTest => ({ ...c, enabled: true, custom: { ...c.custom, reviewed: true } });

describe('анхны контент', () => {
  it('бүх хэсэг өөрөө шалгалтыг давна', () => {
    expect(validateLibrary(bundled('library'))).toEqual([]);
    expect(validateTests(bundled('tests'))).toEqual([]);
    expect(validateOrganizations(bundled('organizations'))).toEqual([]);
  });
  it('jsonb-ээр дамжсан ч (түлхүүрийн дараалал солигдсон) тестийн асуулт, оноо яг хэвээр', () => {
    const before = enabledTests().map((t) => ({ q: questionsOf(t), r: scoreTest(t, questionsOf(t).map(() => t.options[1]?.v ?? 0)) }));
    expect(applyContent({ tests: jsonb(bundled('tests')) })).toEqual([]);
    const after = enabledTests().map((t) => ({ q: questionsOf(t), r: scoreTest(t, questionsOf(t).map(() => t.options[1]?.v ?? 0)) }));
    expect(JSON.stringify(after)).toBe(JSON.stringify(before));
  });
});

describe('мэдрэмж, дасгал', () => {
  const lib = (f: (l: Library) => void): Library => {
    const l = bundled('library');
    f(l);
    return l;
  };
  it('нэмсэн мэдрэмж, дасгал апп дээр гарна, царайгаа зээлнэ', () => {
    const doc = lib((l) => {
      l.exercises.push({ ...edit.newExercise('admin-ex-1'), title: 'Алхалт', steps: 'Гадаа алхаарай.', method: 'Хөдөлгөөн тусалдаг.' });
      l.moods.push({ ...edit.newMood('admin-mood-1'), label: 'Ядарсан', face: 'gunigtai', exercises: ['admin-ex-1'] });
    });
    expect(applyContent({ library: doc })).toEqual([]);
    expect(moods.at(-1)?.label).toBe('Ядарсан');
    expect(getExercise('admin-ex-1')?.title).toBe('Алхалт');
    expect(faceOf('admin-mood-1')).toBe('gunigtai');
    expect(faceOf('uur')).toBe('uur');
  });
  it('хассан мэдрэмж сонголтод гарахгүй ч хуучин тэмдэглэлд нэр нь үлдэнэ', () => {
    applyContent({ library: lib((l) => { const m = l.moods.find((x) => x.id === 'ichij'); if (m) m.hidden = true; }) });
    expect(moods.some((m) => m.id === 'ichij')).toBe(false);
    expect(getMood('ichij')?.label).toBeTruthy();
    applyContent({});
    expect(moods).toHaveLength(10);
    expect(allMoods).toHaveLength(10);
  });
  it('буруу засварыг барина', () => {
    expect(codes(validateLibrary(lib((l) => { l.moods.splice(0, 1); })))).toEqual(['moodMissing']);
    expect(codes(validateLibrary(lib((l) => { (l.moods[0] as { exercises: string[] }).exercises = []; })))).toEqual(['moodNoExercise']);
    expect(codes(validateLibrary(lib((l) => { l.exercises.splice(0, 1); })))).toEqual(['moodExercise']);
    expect(codes(validateLibrary(lib((l) => l.moods.forEach((m) => (m.hidden = true)))))).toEqual(['moodNone']);
    expect(codes(validateLibrary(lib((l) => { (l.moods[0] as { label: string }).label = ' '; })))).toEqual(['moodLabel']);
    expect(codes(validateLibrary({ moods: 1 }))).toEqual(['shape']);
  });
  it('алдаатай хэсэг хэрэглэгдэхгүй, бусад нь хэрэглэгдэнэ', () => {
    const rejected = applyContent({ library: { moods: [] }, texts: { 'ui.today.title': 'x' }, tests: 'junk', organizations: null });
    expect(rejected.sort()).toEqual(['library', 'tests']);
    expect(moods).toHaveLength(10);
    expect(exercises.length).toBe(bundled('library').exercises.length);
    expect(enabledTests()).toHaveLength(4);
  });
});

describe('стандарт тест: crisis дүрэм эвдрэхгүй', () => {
  const change = (id: string, f: (t: AppTest) => void) => {
    const list = bundled('tests');
    f(list.find((t) => t.id === id) as AppTest);
    return codes(validateTests(list));
  };
  it('асуултын бичвэр, нэр, унтраалт засагдана', () => {
    expect(change('dass21', (t) => { (t.items as string[])[0] = 'Шинэ бичвэр'; t.name = 'DASS'; t.enabled = false; })).toEqual([]);
  });
  it('аюулын асуулт бүрийн бичвэр түгжээтэй', () => {
    for (const [id, items] of Object.entries(SAFETY_ITEMS)) {
      for (const { section, n } of items) {
        const r = change(id, (t) => { ((section ? t.sections?.[section]?.items : t.items) as string[])[n - 1] = 'Өөр асуулт'; });
        expect([id, n, r]).toEqual([id, n, ['testLocked']]);
      }
    }
  });
  it('SAFETY_ITEMS нь түгжээтэй кодын дүрэмтэй таарна', () => {
    for (const t of bundled('tests')) {
      const risky = questionsOf(t).filter((q) => t.options.some((o) => riskyAnswer(t, q, o.v)));
      expect(risky.map((q) => ({ section: q.section, n: q.number }))).toEqual(SAFETY_ITEMS[t.id] ?? []);
    }
  });
  it('асуулт солих, хасах, оноо, хариулт өөрчлөх, устгах боломжгүй', () => {
    expect(change('dass21', (t) => { t.items = edit.move(t.items as string[], 16, 1); })).toEqual(['testLocked']);
    expect(change('dass21', (t) => { t.items?.pop(); })).toEqual(['testLocked']);
    expect(change('gad7', (t) => { t.options.reverse(); })).toEqual(['testLocked']);
    expect(change('gad7', (t) => { t.scoring.bands = [[0, 21, 'x']]; })).toEqual(['testLocked']);
    expect(change('gad7', (t) => { t.custom = { risky: [], levels: [], reviewed: true }; })).toEqual(['testLocked']);
    expect(codes(validateTests(bundled('tests').slice(1)))).toEqual(['testMissing']);
  });
  it('аюулын үгтэй шинэ асуулт оруулахгүй (дүрэмгүй тул карт гарахгүй)', () => {
    expect(change('gad7', (t) => { (t.items as string[])[6] = 'Амиа хорлох тухай бодсон'; })).toEqual(['testDanger']);
    const list = bundled('tests');
    const gad = list.find((t) => t.id === 'gad7') as AppTest;
    (gad.items as string[])[6] = 'Амиа хорлох тухай бодсон';
    expect(applyContent({ tests: list })).toEqual(['tests']);
    expect(getTest('gad7')?.items?.[6]).toBe(bundled('tests').find((t) => t.id === 'gad7')?.items?.[6]);
  });
  it('PSS-10 асаахгүй', () => {
    expect(change('pss10', (t) => { t.enabled = true; })).toEqual(['testBlocked']);
  });
});

describe('шинэ тест', () => {
  const all = (t: AppTest) => [...bundled('tests'), t];
  it('шалгуулсны дараа апп дээр ажиллана: оноо, тайлбар, график', () => {
    const t = reviewed(filledTest());
    expect(validateTests(all(t))).toEqual([]);
    expect(applyContent({ tests: jsonb(all(t)) })).toEqual([]);
    const live = getTest(t.id) as AppTest;
    const result = scoreTest(live, [3, 3, 3]);
    expect(gaugesFor(result)[0]).toMatchObject({ levelLabel: 'Анхаарах', scoreText: '9 / 9', level: 'high' });
    expect(needsProfessionalHint(live, result)).toBe(true);
    expect(needsProfessionalHint(live, scoreTest(live, [0, 0, 0]))).toBe(false);
    const rec = { id: 'r', at: new Date().toISOString(), testId: t.id, answers: [3, 3, 3], result, risk: false };
    expect(testSeries([rec], t.id)[0]).toMatchObject({ min: 0, max: 9 });
  });
  it('сэтгэл зүйч шалгаагүй бол асаахгүй; агуулга өөрчлөгдвөл дахин шалгуулна', () => {
    expect(codes(validateTests(all({ ...filledTest(), enabled: true })))).toEqual(['testReviewed']);
    const ok = reviewed(filledTest());
    if (!edit.isCustom(ok)) throw new Error();
    const after = edit.setQuestion(ok, 0, 'Өөр');
    expect(after.enabled).toBe(false);
    expect(after.custom.reviewed).toBe(false);
  });
  it('аюулын үгтэй асуултыг эрсдэлтэй гэж тэмдэглэлгүй нийтлэхгүй', () => {
    const c = edit.setQuestion(filledTest(), 1, 'Амиа хорлох тухай бодсон');
    expect(codes(validateTests(all(c)))).toEqual(['testRiskyMissing']);
    expect(validateTests(all(edit.toggleRisky(c, 2, 1)))).toEqual([]);
  });
  it('хариултын бичвэрт аюулын үг байвал нийтлэхгүй', () => {
    expect(codes(validateTests(all(edit.setOption(filledTest(), 3, 'Амиа хорлохыг хүссэн'))))).toEqual(['testOptionDanger']);
  });
  it('түвшнийг дараа нь өөрчилсөн ч хуучин үр дүнд шинэ тайлбар наахгүй', () => {
    const t = reviewed(filledTest());
    const old = scoreTest(t, [3, 3, 3]);
    if (!edit.isCustom(t)) throw new Error();
    applyContent({ tests: all(reviewed(edit.setLevel(t, 2, { label: 'Өөр нэр', text: 'Өөр тайлбар' }))) });
    expect(gaugesFor(old)[0]).toMatchObject({ levelLabel: 'Анхаарах', text: '' });
  });
  it('эрсдэлтэй хариулт дэмжлэгийн карт гаргана; эргүүлэлт нөлөөлөхгүй', () => {
    const c = edit.toggleReverse(edit.toggleRisky(filledTest(), 2, 3), 2);
    const q = questionsOf(c)[1];
    if (!q) throw new Error();
    expect(riskyAnswer(c, q, 3)).toBe(true);
    expect(riskyAnswer(c, q, 2)).toBe(false);
    const run = { ...c, enabled: true };
    expect(assessTest(run, [0, 3, 0], scoreTest(run, [0, 3, 0]))).toEqual({ risk: true, reasons: ['2'] });
    expect(assessTest(run, [3, 0, 3], scoreTest(run, [3, 0, 3])).risk).toBe(false);
  });
  it('асуулт зөөх, хасахад эрсдэл, эргүүлэлт асуултаа дагана', () => {
    let c = edit.toggleReverse(edit.toggleRisky(filledTest(), 2, 3), 2);
    c = edit.moveQuestion(c, 1, 1);
    expect(c.items[2]).toBe('Шөнө сэрсэн');
    expect([c.custom.risky, c.scoring.reverse]).toEqual([[{ n: 3, values: [3] }], [3]]);
    c = edit.removeQuestion(c, 0);
    expect(c.custom.risky).toEqual([{ n: 2, values: [3] }]);
    c = edit.removeOption(c, 1);
    expect(c.custom.risky).toEqual([{ n: 2, values: [2] }]);
    expect(edit.removeQuestion(c, 1).custom.risky).toEqual([]);
  });
  it('ямар ч засварын дараа түвшнүүд бүх оноог хамарна', () => {
    let c = filledTest();
    const steps = [
      (x: typeof c) => edit.addQuestion(x), (x: typeof c) => edit.setLevel(x, 0, { max: 99 }), (x: typeof c) => edit.setLevel(x, 1, { max: 0 }),
      (x: typeof c) => edit.addLevel(x), (x: typeof c) => edit.removeOption(x, 0), (x: typeof c) => edit.removeQuestion(x, 0), (x: typeof c) => edit.removeLevel(x, 1),
    ];
    for (const step of steps) {
      c = step(c);
      expect(codes(validateTests(all(c)))).not.toContain('testLevels');
      expect(codes(validateTests(all(c)))).not.toContain('shape');
    }
  });
});

describe('байгууллага, бичвэр', () => {
  it('1800-2000 жагсаалтаас алга болохгүй, солигдохгүй', () => {
    expect(codes(validateOrganizations(bundled('organizations').filter((o) => o.id !== 'hotline-1800-2000')))).toEqual(['orgHotline']);
    const l = bundled('organizations');
    (l.find((o) => o.id === 'hotline-1800-2000') as { phones: string[] }).phones = ['9999-9999'];
    expect(codes(validateOrganizations(l))).toEqual(['orgHotline']);
  });
  it('зөвхөн http(s) холбоос, зөв утас', () => {
    const bad = (p: object) => codes(validateOrganizations([...bundled('organizations'), { ...edit.newOrganization('admin-org-1'), name: 'А', description: 'Б', ...p }]));
    expect(bad({})).toEqual([]);
    expect(bad({ website: 'javascript:alert(1)' })).toEqual(['orgUrl']);
    expect(bad({ phones: ['abc'] })).toEqual(['orgPhone']);
  });
  it('нэмсэн байгууллага апп дээр гарна', () => {
    applyContent({ organizations: [...bundled('organizations'), { ...edit.newOrganization('admin-org-1'), name: 'А', description: 'Б' }] });
    expect(organizations.at(-1)?.name).toBe('А');
  });
  it('зөвшөөрөл, нас, яаралтай, чат, кодын түлхүүр засагдахгүй', () => {
    const paths = editableTexts.map((x) => x.path);
    expect(paths.length).toBeGreaterThan(150);
    expect(paths.filter((p) => /^ui\.(consent|welcome|hotline|support|emergency|legal|chat|journal\.voice)|\.(id|k|kind|level|author|levelMap)(\.|$)/.test(p))).toEqual([]);
    expect(codes(validateTexts({ 'ui.emergency.title': 'x' }))).toEqual(['textLocked']);
    expect(codes(validateTexts({ '__proto__.polluted': 'x' }))).toEqual(['textLocked']);
  });
  it('бичвэр солигдоно, буцаана; орлуулагч алдвал барина', () => {
    const before = ui.mood.title;
    applyContent({ texts: { 'ui.mood.title': 'Ямар байна?' } });
    expect(ui.mood.title).toBe('Ямар байна?');
    applyContent({});
    expect(ui.mood.title).toBe(before);
    const withToken = editableTexts.find((x) => x.value.includes('{n}'));
    expect(codes(validateTexts({ [withToken?.path ?? '']: 'хоосон' }))).toEqual(['textTokens']);
    applyContent({ texts: { 'ui.mood.title': 'Шинэ', 'ui.gone.key': 'x' } });
    expect(ui.mood.title).toBe('Шинэ');
  });
});

describe('аппын дараагийн хувилбар админы засварыг унагахгүй', () => {
  it('шинэ стандарт мэдрэмж, тест нэмэгдэхэд хуучин нийтлэл хэвээр, шинэ нь нэмэгдэнэ', () => {
    const lib = bundled('library');
    const gone = lib.moods.pop();
    lib.exercises = lib.exercises.filter((e) => !gone?.exercises.includes(e.id));
    (lib.moods[0] as { label: string }).label = 'Админы нэр';
    const tests = bundled('tests').filter((t) => t.id !== 'rosenberg');
    (tests[0] as AppTest).notes = ['хуучин тэмдэглэл'];
    (tests[0] as AppTest).name = 'Админы тест';
    expect(applyContent({ library: lib, tests, texts: { 'ui.gone.key': 'x', 'ui.mood.title': 'Ү' } })).toEqual([]);
    expect(moods[0]?.label).toBe('Админы нэр');
    expect(moods.at(-1)?.id).toBe(gone?.id);
    expect(getExercise(gone?.exercises[0] ?? '')).toBeDefined();
    expect(getTest('dass21')?.name).toBe('Админы тест');
    expect(enabledTests()).toHaveLength(4);
  });
  it('аюулын асуулт, хаалттай тест серверээс ирсэн ч анхныхаараа', () => {
    const tests = bundled('tests');
    ((tests.find((t) => t.id === 'dass21') as AppTest).items as string[])[16] = 'Өөр';
    (tests.find((t) => t.id === 'pss10') as AppTest).enabled = true;
    applyContent({ tests });
    expect(getTest('dass21')?.items?.[16]).toBe(bundled('tests').find((t) => t.id === 'dass21')?.items?.[16]);
    expect(getTest('pss10')?.enabled).toBe(false);
  });
  it('чат руу зөвхөн серверийн мэддэг мэдрэмж явна', () => {
    const at = new Date();
    const ctx = (moodId: string) => buildChatContext({ ...emptyData(), moods: [{ id: 'a', at: at.toISOString(), moodId, sleep: null, stress: 2, note: '' }] }, at, {});
    expect(ctx('admin-mood-1')).toMatchObject({ moodId: null, stress: 2 });
    expect(ctx('uur').moodId).toBe('uur');
  });
});

describe('татах, хадгалах', () => {
  const cfg = { url: 'https://x.supabase.co', key: 'k' };
  const reply = (body: unknown, ok = true) => jest.fn(async () => ({ ok, json: async () => body })) as unknown as typeof fetch;
  const rows = [{ section: 'texts', version: 2, doc: { 'ui.mood.title': 'Шинэ асуулт' } }];
  it('зөвхөн нийтийн түлхүүрээр уншина: нэвтрэлтийн токен илгээхгүй', async () => {
    const get = reply(rows);
    expect(await fetchContent(cfg, memoryStore(), get)).toEqual(rows);
    const [url, init] = (get as unknown as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://x.supabase.co/rest/v1/content_live?select=section,version,doc');
    expect(init.headers).toEqual({ apikey: 'k' });
    expect(init.method).toBeUndefined();
  });
  it('хадгалаад дараагийн нээлтэд интернэтгүй сэргээнэ; ижил хувилбарыг дахин хэрэглэхгүй', async () => {
    const kv = memoryStore();
    saveContent((await fetchContent(cfg, kv, reply(rows))) ?? [], kv);
    applyContent({});
    restoreContent(kv);
    expect(ui.mood.title).toBe('Шинэ асуулт');
    expect(await fetchContent(cfg, kv, reply(rows))).toBeNull();
  });
  it('алдаа, хоосон тохиргоо, эвдэрсэн кэш аппыг унагахгүй', async () => {
    expect(await fetchContent(null)).toBeNull();
    expect(await fetchContent(cfg, memoryStore(), reply({ message: 'no table' }, false))).toBeNull();
    expect(await fetchContent(cfg, memoryStore(), reply({ message: 'x' }))).toBeNull();
    expect(await fetchContent(cfg, memoryStore(), (async () => { throw new Error('offline'); }) as unknown as typeof fetch)).toBeNull();
    const kv = memoryStore();
    kv.setItem(CONTENT_STORAGE_KEY, '{эвдэрсэн');
    expect(() => restoreContent(kv)).not.toThrow();
  });
  it('тест, дасгал, тэмдэглэлийн дундуур контент солихгүй', () => {
    for (const p of ['/tests/dass21', '/tests/result', '/mood', '/exercise', '/reflect', '/journal', '/chat', '/emergency']) expect([p, isBusyPath(p)]).toEqual([p, true]);
    for (const p of ['/', '/today', '/tests', '/week', '/settings', '/organizations', '/admin']) expect([p, isBusyPath(p)]).toEqual([p, false]);
  });
  it('тестийн дундуур ирсэн шинэ хувилбар тест дуустал хүлээнэ', () => {
    const kv = memoryStore();
    const before = ui.mood.title;
    flushContent('/tests/dass21', [{ section: 'texts', version: 3, doc: { 'ui.mood.title': 'Хүлээсэн' } }], kv);
    expect(ui.mood.title).toBe(before);
    flushContent('/tests/result', null, kv);
    expect(ui.mood.title).toBe(before);
    flushContent('/today', null, kv);
    expect(ui.mood.title).toBe('Хүлээсэн');
  });
  it('/admin аппын танилцуулга, зөвшөөрлийн алхмаар дамжихгүй', () => {
    const profile = emptyData().profile;
    expect(requiredRoute(profile, '/admin')).toBeNull();
    expect(requiredRoute(profile, '/today')).not.toBeNull();
  });
});

describe('нийтлэх', () => {
  const ready = async (kv = memoryStore()) => {
    const repo = createDemoAdminRepo(kv);
    const store = createAdminStore(repo, kv);
    await store.getState().start();
    return { kv, repo, store };
  };
  it('нийтэлмэгц хэрэглэгдэнэ, түүхэнд орно, буцааж болно', async () => {
    const { store, repo } = await ready();
    const s = () => store.getState();
    expect(s().phase).toBe('ready');
    s().edit('texts', { 'ui.mood.title': 'А' });
    expect(await s().publish('texts', ' туршилт ')).toEqual({ ok: true, version: 1 });
    expect(ui.mood.title).toBe('А');
    s().edit('texts', { 'ui.mood.title': 'Б' });
    await s().publish('texts', '');
    expect((await repo.history()).map((h) => [h.version, h.note])).toEqual([[2, ''], [1, 'туршилт']]);
    await s().loadVersion('texts', 1);
    expect(ui.mood.title).toBe('Б'); // ачаалах нь нийтлэх биш
    await s().publish('texts', '');
    expect(ui.mood.title).toBe('А');
    await s().loadVersion('texts', null);
    expect(await s().publish('texts', '')).toEqual({ ok: true, version: 4 });
    expect((await repo.live())[0]?.doc).toBeNull();
  });
  it('алдаатай ноорог нийтлэгдэхгүй', async () => {
    const { store, repo } = await ready();
    store.getState().edit('tests', store.getState().draft.tests.slice(1));
    expect(await store.getState().publish('tests', '')).toMatchObject({ ok: false, issues: [{ code: 'testMissing' }] });
    expect(await repo.live()).toEqual([]);
  });
  it('өөр админ түрүүлсэн бол дарж бичихгүй; өөр хэсгийн ноорог хэвээр', async () => {
    const { store, repo } = await ready();
    store.getState().edit('texts', { 'ui.mood.title': 'Миний' });
    store.getState().edit('organizations', store.getState().draft.organizations.slice(0, -1));
    await repo.publish('texts', { 'ui.mood.title': 'Тэдний' }, 0, '');
    expect(await store.getState().publish('texts', '')).toEqual({ ok: false, error: 'conflict' });
    await store.getState().discard('texts');
    expect(store.getState().draft.texts).toEqual({ 'ui.mood.title': 'Тэдний' });
    expect(store.getState().draft.organizations).toHaveLength(bundled('organizations').length - 1);
  });
  it('хуудас сэргээхэд ноорог үлдэнэ, хуучин хувилбараас эхэлсэн бол conflict', async () => {
    const { store, repo, kv } = await ready();
    store.getState().edit('texts', { 'ui.mood.title': 'Ноорог' });
    expect(kv.getItem(DRAFT_KEY)).toContain('Ноорог');
    await repo.publish('texts', { 'ui.mood.title': 'Тэдний' }, 0, '');
    const again = (await ready(kv)).store;
    expect(again.getState().draft.texts).toEqual({ 'ui.mood.title': 'Ноорог' });
    expect(await again.getState().publish('texts', '')).toEqual({ ok: false, error: 'conflict' });
  });
  it('нийтлэх зуур хийсэн засвар алдагдахгүй', async () => {
    const { store, kv } = await ready();
    store.getState().edit('texts', { 'ui.mood.title': 'А' });
    const job = store.getState().publish('texts', '');
    store.getState().edit('texts', { 'ui.mood.title': 'А дараагийн' });
    expect(await job).toEqual({ ok: true, version: 1 });
    expect(store.getState().draft.texts).toEqual({ 'ui.mood.title': 'А дараагийн' });
    expect(kv.getItem(DRAFT_KEY)).toContain('А дараагийн');
    expect(await store.getState().publish('texts', '')).toEqual({ ok: true, version: 2 });
  });
  it('хоёр цонх өөр хэсэг засвал хоёр ноорог хоёулаа үлдэнэ', async () => {
    const a = await ready();
    const b = await ready(a.kv);
    a.store.getState().edit('texts', { 'ui.mood.title': 'А цонх' });
    b.store.getState().edit('organizations', b.store.getState().draft.organizations.slice(0, -1));
    const c = (await ready(a.kv)).store.getState();
    expect(c.draft.texts).toEqual({ 'ui.mood.title': 'А цонх' });
    expect(c.draft.organizations).toHaveLength(bundled('organizations').length - 1);
  });
  it('серверийн алдааг ойлгоно; сүүлийн эзэмшигч хасагдахгүй', async () => {
    expect(errorCode({ message: 'conflict' })).toBe('conflict');
    expect(errorCode({ code: 'PGRST202', message: 'x' })).toBe('notInstalled');
    expect(errorCode({ code: '42501', message: 'not_admin' })).toBe('notAdmin');
    expect(errorCode({ message: 'fetch failed' })).toBe('network');
    await expect(createDemoAdminRepo(memoryStore()).removeAdmin('demo@amar.test')).rejects.toEqual(new AdminError('lastOwner'));
  });
  it('юу өөрчлөгдсөнийг нэрээр нь жагсаана', async () => {
    const { store } = await ready();
    const { saved } = store.getState();
    const m = saved.library.moods;
    const next = { ...saved, library: { ...saved.library, moods: edit.move(edit.patchById(m, 'uur', { label: 'Уур' }), 0, 1) } };
    expect(edit.changesOf('library', saved, next)).toEqual([{ kind: 'changed', name: 'Уур' }, { kind: 'order', name: '' }]);
  });
});
