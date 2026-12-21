// «Тайлан»: нэргүй тоолуур (src/usage.ts), Google Form-ын скрипт, нэгтгэлийн тооцоо.
import { formScript } from '../src/admin/formScript';
import { cleanTitle, duration, gridGroups, highlights, mainScales, parseSurvey, percent, reportText, scaleStats, score, series, stageOf, startOf, surveyLines, totals, usageLines } from '../src/admin/report';
import type { SurveyDoc, UsageRow } from '../src/admin/report';
import { createDemoAdminRepo } from '../src/admin/repo';
import { editableTexts } from '../src/content/overrides';
import { createLocalStorageRepository, memoryStore } from '../src/db/localStorage';
import { countable, createAppStore } from '../src/state/store';
import { emptyData } from '../src/db';
import { ADMIN_AUTH_KEY, createUsage, ubDay, USAGE_KEY } from '../src/usage';

const config = { url: 'https://x.supabase.co', key: 'public-key' };
const settle = () => new Promise((r) => setTimeout(r, 0));

function counter(kv = memoryStore()) {
  const sent: { url: string; init: RequestInit; p: Record<string, number> }[] = [];
  const clock = { now: Date.parse('2026-12-22T02:00:00Z'), ok: true, status: 204, consent: true };
  const usage = createUsage(
    config,
    kv,
    async (url, init) => {
      if (!clock.ok) throw new Error('offline');
      sent.push({ url, init, p: (JSON.parse(String(init.body)) as { p: Record<string, number> }).p });
      return { ok: clock.status < 300, status: clock.status };
    },
    () => clock.now,
  );
  usage.allow(() => clock.consent);
  return { kv, sent, clock, usage };
}

describe('нэргүй тоолуур', () => {
  it('анхны хүн, өдрийн идэвхтэй, нээлтийг нэг нэг удаа тоолно', async () => {
    const { usage, sent, clock } = counter();
    usage.visit();
    expect(sent.map((x) => x.p)).toEqual([{ people: 1, active: 1, opens: 1 }]);
    clock.now += 10 * 60_000;
    usage.visit(); // 30 минутын дотор буцаж орсон
    expect(sent).toHaveLength(1);
    clock.now += 31 * 60_000;
    usage.visit();
    expect(sent[1]?.p).toEqual({ opens: 1 });
    clock.now += 24 * 3_600_000;
    usage.visit();
    expect(sent[2]?.p).toEqual({ active: 1, opens: 1 });
  });
  it('өдөр нь Улаанбаатарын цагаар солигдоно', () => {
    expect(ubDay(Date.parse('2026-12-22T15:59:00Z'))).toBe('2026-12-22');
    expect(ubDay(Date.parse('2026-12-22T16:00:00Z'))).toBe('2026-12-23');
  });
  it('зөвхөн 7 төрлийн тоо явна: нэвтрэлт, дугаар, агуулга алга', async () => {
    const { usage, sent, kv } = counter();
    const app = createAppStore(createLocalStorageRepository(kv), {
      onStepDone: (s) => usage.count(s === 1 ? 'moods' : 'exercises'),
      onTestDone: () => usage.count('tests'),
    });
    await app.getState().addMood({ id: 'secret-id', at: '2026-12-22T02:00:00Z', moodId: 'gunigtai', note: 'нууц бичвэр' } as never);
    await app.getState().addTest({ id: 't1', testId: 'dass21', at: '2026-12-22T02:00:00Z', answers: [3, 3] } as never);
    usage.seconds(15);
    expect(sent).toEqual([]); // үйлдэл бүрийн яг цагийг илгээхгүй, багцаар
    await usage.flush();
    expect(sent.map((x) => x.p)).toEqual([{ moods: 1, tests: 1, seconds: 15 }]);
    for (const x of sent) {
      expect(x.url).toBe('https://x.supabase.co/rest/v1/rpc/usage_add');
      expect(x.init.headers).toEqual({ apikey: 'public-key', 'Content-Type': 'application/json' });
      expect(x.init.credentials).toBe('omit');
      expect(JSON.stringify(x.init)).not.toMatch(/gunigtai|secret-id|dass21|нууц/);
    }
  });
  it('интернэтгүй үед хадгалаад дараа нь илгээнэ, давхар тоолохгүй', async () => {
    const { usage, sent, clock } = counter();
    clock.ok = false;
    usage.visit();
    usage.count('tests');
    await settle();
    clock.ok = true;
    await usage.flush();
    await usage.flush();
    expect(sent.map((x) => x.p)).toEqual([{ people: 1, active: 1, opens: 1, tests: 1 }]);
  });
  it('серверийн 5xx бол дахин, 4xx бол хаяна; өмнөх өдрийн тоог өнөөдөрт бичихгүй', async () => {
    const { usage, sent, clock } = counter();
    clock.status = 503;
    usage.visit();
    await settle();
    clock.status = 404; // SQL суугаагүй
    await usage.flush();
    clock.status = 204;
    await usage.flush();
    expect(sent.map((x) => x.p)).toEqual([{ people: 1, active: 1, opens: 1 }, { people: 1, active: 1, opens: 1 }]);
    clock.ok = false;
    usage.count('tests');
    await usage.flush();
    clock.ok = true;
    clock.now += 24 * 3_600_000;
    await usage.flush();
    expect(sent).toHaveLength(2);
  });
  it('16+ баталж, зөвшөөрөл өгөхөөс өмнө юу ч тоолохгүй, хуримтлуулахгүй', async () => {
    const { usage, sent, clock, kv } = counter();
    clock.consent = false;
    usage.visit();
    usage.count('moods');
    usage.seconds(15);
    await usage.flush();
    expect(sent).toEqual([]);
    expect(kv.getItem(USAGE_KEY)).toBeNull();
    clock.consent = true;
    usage.visit();
    expect(sent.map((x) => x.p)).toEqual([{ people: 1, active: 1, opens: 1 }]);
    const p = emptyData().profile;
    const yes = { ...p, ageConfirmedAt: 'x', consent: { terms: true, privacy: true, sensitive: true } } as typeof p;
    expect([countable(p), countable(yes), countable({ ...yes, underageAt: 'x' })]).toEqual([false, true, false]);
  });
  it('унтраасан, админаар нэвтэрсэн, тохиргоогүй бол юу ч явахгүй', async () => {
    const off = counter();
    off.usage.setOff(true);
    off.usage.visit();
    off.usage.count('moods');
    off.usage.reset(); // «бүгдийг устгах» нь унтраасан сонголтыг хүндэтгэнэ
    off.usage.visit();
    expect(off.usage.isOff()).toBe(true);
    const admin = counter();
    admin.kv.setItem(ADMIN_AUTH_KEY, '{}');
    admin.usage.visit();
    await settle();
    expect([...off.sent, ...admin.sent]).toEqual([]);
    const kv = memoryStore();
    createUsage(null, kv).visit();
    expect(kv.getItem(USAGE_KEY)).toBeNull();
  });
  it('тоолуурын алдаа тест бөглөхийг зогсоохгүй', async () => {
    const app = createAppStore(createLocalStorageRepository(memoryStore()), {
      onTestDone: () => {
        throw new Error('x');
      },
    });
    await app.getState().addTest({ id: 't', testId: 'gad7', at: '2026-12-22T02:00:00Z' } as never);
    expect(app.getState().data.tests).toHaveLength(1);
  });
  it('тооллогын тайлбарыг админ панелаас өөрчлөхгүй', () => {
    expect(editableTexts.filter((x) => x.path.startsWith('ui.settings.usage'))).toEqual([]);
  });
});

describe('хэрэглээний нэгтгэл', () => {
  const rows: UsageRow[] = [
    { day: '2026-12-20', metric: 'active', n: 3 },
    { day: '2026-12-22', metric: 'active', n: 5 },
    { day: '2026-12-22', metric: 'opens', n: 4 },
    { day: '2026-12-22', metric: 'seconds', n: 480 },
  ];
  it('хугацаа, нийлбэр, хоосон өдөр', () => {
    expect(startOf(rows, 'all', '2026-12-22')).toBe('2026-12-20');
    expect(startOf(rows, 7, '2026-12-22')).toBe('2026-12-20'); // тоолж эхлэхээс өмнөх өдөр орохгүй
    expect(startOf(rows, 7, '2027-01-05')).toBe('2026-12-30');
    expect(startOf([], 'all', '2026-12-22')).toBe('2026-12-22');
    expect(totals(rows, '2026-12-21')).toMatchObject({ active: 5, opens: 4, people: 0 });
    expect(series(rows, 'active', '2026-12-20', '2026-12-22').map((b) => b.n)).toEqual([3, 0, 5]);
  });
  it('урт хугацаанд долоо хоногоор, нийлбэр хэвээр', () => {
    const b = series(rows, 'active', '2026-11-01', '2026-12-22');
    expect(b).toHaveLength(8);
    expect(b.reduce((a, x) => a + x.n, 0)).toBe(8);
    expect(b[7]).toMatchObject({ from: '2026-12-20', to: '2026-12-22' });
  });
  it('хугацаа ба өгүүлбэр', () => {
    expect([duration(0), duration(30), duration(480), duration(3900)]).toEqual(['0 мин', '1 минут хүрэхгүй', '8 мин', '1 ц 5 мин']);
    expect(usageLines(totals(rows, '2026-12-20'), '2026-12-20', '2026-12-22')[1]).toBe('Нийт ашигласан хугацаа 8 мин, нэг удаад дунджаар 2 мин.');
    expect(usageLines(totals([], '2026-12-20'), '2026-12-20', '2026-12-22').join()).not.toMatch(/NaN|\{/);
    expect(percent(1, 0)).toBe(0);
  });
});

// ---------- Google Form-ын скриптийг хуурамч Google орчинд ажиллуулна ----------

type Answer = string | (string | null)[];
interface Item {
  id: number;
  type: string;
  title: string;
  choices?: string[];
  rows?: string[];
  cols?: string[];
}
function runScript(items: Item[], people: Answer[][], status = 204, fromSheet = false, title = 'Гарааны үнэлгээ') {
  const sent: { url: string; doc: SurveyDoc; raw: string; token: string }[] = [];
  const triggers: string[] = [];
  const types = ['MULTIPLE_CHOICE', 'LIST', 'CHECKBOX', 'SCALE', 'GRID', 'CHECKBOX_GRID', 'TEXT', 'PARAGRAPH_TEXT', 'SECTION_HEADER'];
  const choice = (i: Item) => () => ({ getChoices: () => (i.choices ?? []).map((c) => ({ getValue: () => c })) });
  const form = {
    getTitle: () => title,
    getItems: () =>
      items.map((i) => ({
        getId: () => i.id,
        getType: () => i.type,
        getTitle: () => i.title,
        asCheckboxItem: choice(i),
        asListItem: choice(i),
        asMultipleChoiceItem: choice(i),
        asGridItem: () => ({ getRows: () => i.rows ?? [], getColumns: () => i.cols ?? [] }),
        asCheckboxGridItem: () => ({ getRows: () => i.rows ?? [], getColumns: () => i.cols ?? [] }),
        asScaleItem: () => ({ getLowerBound: () => 1, getUpperBound: () => 5, getLeftLabel: () => 'Огт үгүй', getRightLabel: () => 'Бүрэн' }),
      })),
    getResponses: () =>
      people.map((p, n) => ({
        getTimestamp: () => new Date(Date.UTC(2026, 11, 19 + n)),
        getItemResponses: () => p.map((a, k) => ({ getItem: () => ({ getId: () => items[k]?.id }), getResponse: () => a })),
      })),
  };
  const sandbox = {
    console: { log: () => undefined },
    // Sheet-ээс ажиллуулахад getActiveForm() null: Sheet-д холбогдсон Form-ыг хаягаар нь нээнэ.
    FormApp: { ItemType: Object.fromEntries(types.map((x) => [x, x])), getActiveForm: () => (fromSheet ? null : form), openByUrl: (u: string) => (u === 'form-url' ? form : null) },
    SpreadsheetApp: { getActive: () => ({ getFormUrl: () => 'form-url' }) },
    Utilities: { formatDate: (d: Date) => d.toISOString().slice(0, 10) },
    LockService: { getScriptLock: () => ({ waitLock: () => undefined, releaseLock: () => undefined }) },
    ScriptApp: {
      getProjectTriggers: () => [],
      deleteTrigger: () => undefined,
      newTrigger: (fn: string) => ({ timeBased: () => ({ everyDays: (n: number) => ({ atHour: (h: number) => ({ create: () => triggers.push(`${fn} ${n}d ${h}h`) }) }) }) }),
    },
    UrlFetchApp: {
      fetch: (url: string, o: { payload: string }) => {
        const body = JSON.parse(o.payload) as { p_token: string; p_doc: SurveyDoc };
        sent.push({ url, doc: body.p_doc, raw: o.payload, token: body.p_token });
        return { getResponseCode: () => status, getContentText: () => 'bad_token' };
      },
    },
  };
  new Function(...Object.keys(sandbox), `${formScript(config, 'tok-1')}\nsetup();`)(...Object.values(sandbox));
  return { sent, triggers };
}

const items: Item[] = [
  { id: 1, type: 'TEXT', title: 'Хувийн таних код' },
  { id: 2, type: 'MULTIPLE_CHOICE', title: 'Таны нас:', choices: ['18–24', '25–34'] },
  { id: 3, type: 'CHECKBOX', title: 'Та яадаг вэ? (Олон сонголттой)', choices: ['Дасгал, бясалгал', 'Юу ч хийдэггүй'] },
  { id: 4, type: 'SCALE', title: 'Мэдрэмжээ нэрлэж чаддаг.' },
  { id: 5, type: 'SCALE', title: 'Дадалтай.' },
  { id: 6, type: 'PARAGRAPH_TEXT', title: 'Санал' },
];
const people: Answer[][] = [
  ['7391', '18–24', ['Дасгал, бясалгал', 'Юу ч хийдэггүй'], '5', '1', 'нууц санал'],
  ['8462', '18–24', ['Дасгал, бясалгал', 'өөрийн үг'], '4', '2', ''],
  ['9553', '25–34', [], '3', '2', ''],
  ['1004', '25–34', [], '', '', ''],
  ['1005', '25–34', [], '', '', ''],
];

describe('Google Form-ын скрипт', () => {
  const { sent, triggers } = runScript(items, people);
  const doc = parseSurvey(sent[0]?.doc);
  it('шууд илгээж, шинэ хариулт бүрт автомат ажиллахаар тохирно', () => {
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ url: 'https://x.supabase.co/rest/v1/rpc/survey_push', token: 'tok-1' });
    expect(triggers).toEqual(['send 1d 6h']); // хариулт бүрт биш, өдөрт нэг удаа
  });
  it('хувийн код, бичсэн хариулт Google-ээс гарахгүй', () => {
    for (const secret of ['7391', '8462', '9553', 'нууц санал', 'өөрийн үг', 'Хувийн таних код', 'T00:']) expect(sent[0]?.raw).not.toContain(secret);
    expect(sent[0]?.doc).toMatchObject({ first: '2026-12-19', last: '2026-12-23' });
  });
  it('таслалтай сонголтыг зөв тоолно', () => {
    expect(doc).toMatchObject({ title: 'Гарааны үнэлгээ', responses: 5 });
    expect(doc?.questions.map((q) => [q.title, q.kind, q.answered])).toEqual([
      ['Таны нас', 'choice', 5],
      ['Та яадаг вэ? (Олон сонголттой)', 'multi', 2],
      ['Мэдрэмжээ нэрлэж чаддаг.', 'scale', 3],
      ['Дадалтай.', 'scale', 3],
    ]);
    expect(doc?.questions[1]?.options).toEqual([{ label: 'Дасгал, бясалгал', n: 2 }, { label: 'Юу ч хийдэггүй', n: 1 }, { label: 'Бусад', n: 1 }]);
  });
  it('дундаж, дүгнэлт', () => {
    expect(scaleStats(doc!.questions[2]!)).toMatchObject({ max: 5, mean: 4, share: 67, scored: 3 });
    const lines = surveyLines(doc!);
    expect(lines[0]).toBe('Судалгаанд 5 хүн оролцсон (12/19–12/23).');
    expect(lines[1]).toBe('Таны нас: хамгийн олон нь «25–34» гэж хариулсан (3 хүн, 60%).');
    expect(lines[2]).toBe('Та яадаг вэ? Хамгийн олон нь «Дасгал, бясалгал» гэж хариулсан (2 хүн, 100%).');
    expect(lines.join('\n')).toContain('Хамгийн өндөр үнэлсэн: «Мэдрэмжээ нэрлэж чаддаг.» Дундаж 4.0 / 5');
    expect(lines.join('\n')).toContain('Хамгийн бага үнэлсэн: «Дадалтай.» Дундаж 1.7 / 5');
    expect(reportText(['а'], [doc!])).not.toMatch(/\{\w+\}|undefined|NaN/);
  });
  it('гол дүгнэлтийн хавтангууд', () => {
    expect(cleanTitle('Та яадаг вэ? (Олон сонголттой)')).toEqual({ title: 'Та яадаг вэ?', note: 'Олон сонголттой' });
    expect(cleanTitle('Таны нас')).toEqual({ title: 'Таны нас', note: '' });
    expect(highlights(doc!)).toEqual([
      { value: '60%', label: '25–34', about: 'Таны нас' },
      { value: '100%', label: 'Дасгал, бясалгал', about: 'Та яадаг вэ?' },
      { value: '4.0 / 5', label: 'Хамгийн өндөр үнэлгээ', about: 'Мэдрэмжээ нэрлэж чаддаг.' },
      { value: '1.7 / 5', label: 'Хамгийн бага үнэлгээ', about: 'Дадалтай.' },
    ]);
  });
  it('сервер татгалзвал алдаа өгнө (Google Form эзэмшигчид мэдэгдэнэ)', () => {
    expect(() => runScript(items, people, 400)).toThrow('bad_token');
  });
  it('5 хүрэхгүй хариулттай бол асуултын тоо Google-ээс гарахгүй', () => {
    const few = runScript(items, people.slice(0, 4)).sent[0];
    expect(few?.doc.questions).toEqual([]);
    expect(few?.raw).not.toContain('18–24');
    expect(surveyLines(parseSurvey(few?.doc)!)[1]).toContain('Хариулт 5 хүрмэгц');
  });
  it('Google Sheet-ээс ажиллуулсан ч адилхан', () => {
    expect(runScript(items, people, 204, true).sent[0]?.doc).toEqual(sent[0]?.doc);
  });
  it('хариултгүй Form', () => {
    const empty = parseSurvey(runScript(items, []).sent[0]?.doc);
    expect(empty).toMatchObject({ responses: 0, first: null });
    expect(surveyLines(empty!)).toEqual(['Одоогоор хариулт ирээгүй байна.']);
  });
});

describe('судалгааны бүртгэл', () => {
  it('буруу мэдээлэл панелыг эвдэхгүй', () => {
    for (const bad of [null, 5, 'x', {}, { questions: 'x' }]) expect(parseSurvey(bad)).toBeNull();
    const d = parseSurvey({ responses: 'олон', questions: [null, { kind: 'scale', options: [{ label: 'а', n: 1 }] }, { kind: 'choice', title: 'А', options: [{ label: 'б', n: -4 }] }] });
    expect(d).toEqual({ title: '', responses: 0, first: null, last: null, questions: [{ title: 'А', group: '', kind: 'choice', answered: 0, options: [{ label: 'б', n: 0 }], low: '', high: '' }] });
  });
  it('холбож, салгана', async () => {
    const repo = createDemoAdminRepo(memoryStore());
    expect(await repo.newSurvey()).toContain('function setup()');
    const [row] = await repo.surveys();
    expect(row).toMatchObject({ doc: null });
    await repo.removeSurvey(row!.id);
    expect(await repo.surveys()).toEqual([]);
  });
});

// ---------- Барианы үнэлгээ: хүснэгт (grid) асуулт ----------

const cols = ['Огт ашиглаагүй', '1 - Огт тусгүй', '2', '3 - Дунд зэрэг', '4', '5 - Маш тустай'];
const endItems: Item[] = [
  { id: 1, type: 'TEXT', title: '(Таны код) Утасны дугаарын сүүлийн 4 орон' },
  { id: 2, type: 'MULTIPLE_CHOICE', title: 'Хэдэн өдөр ашигласан бэ?', choices: ['1 өдөр', '5 өдөр (бүх өдөр)'] },
  { id: 3, type: 'SCALE', title: 'Мэдрэмжээ нэрлэж чаддаг.' },
  { id: 4, type: 'SCALE', title: 'Тайвшрахаа мэддэг.' },
  { id: 5, type: 'GRID', title: 'Аппын хэсэг тус бүр танд хэр тустай байсан бэ?', rows: ['Дасгал', 'AI чат'], cols },
];
const endPeople: Answer[][] = [
  ['1111', '1 өдөр', '4', '3', ['5 - Маш тустай', 'Огт ашиглаагүй']],
  ['2222', '5 өдөр (бүх өдөр)', '5', '4', ['4', '2']],
  ['3333', '1 өдөр', '3', '2', ['5 - Маш тустай', null]],
  ['4444', '1 өдөр', '4', '4', ['3 - Дунд зэрэг', 'Огт ашиглаагүй']],
  ['5555', '1 өдөр', '4', '5', [null, null]],
];

describe('Барианы үнэлгээ (хүснэгт асуулттай)', () => {
  const sent = runScript(endItems, endPeople, 204, true, 'Амар апп — Барианы үнэлгээ').sent[0];
  const doc = parseSurvey(sent?.doc)!;
  it('хүснэгтийн мөр бүрийг тоолно, кодыг илгээхгүй', () => {
    expect(sent?.raw).not.toMatch(/1111|2222|Таны код/);
    const grid = doc.questions.filter((q) => q.kind === 'grid');
    expect(grid.map((q) => [q.title, q.group, q.answered])).toEqual([
      ['Дасгал', 'Аппын хэсэг тус бүр танд хэр тустай байсан бэ?', 4],
      ['AI чат', 'Аппын хэсэг тус бүр танд хэр тустай байсан бэ?', 3],
    ]);
    expect(grid[1]?.options.map((o) => o.n)).toEqual([2, 0, 1, 0, 0, 0]);
  });
  it('«Огт ашиглаагүй»-г дунджид оруулахгүй', () => {
    expect(score('1 - Огт тусгүй')).toBe(1);
    expect(score('Огт ашиглаагүй')).toBeNaN();
    const ai = doc.questions.find((q) => q.title === 'AI чат')!;
    expect(scaleStats(ai)).toMatchObject({ max: 5, mean: 2, scored: 1 });
    expect(scaleStats(ai).skipped).toEqual([{ label: 'Огт ашиглаагүй', n: 2 }]);
    const ex = doc.questions.find((q) => q.title === 'Дасгал')!;
    expect(scaleStats(ex)).toMatchObject({ mean: 4.25, scored: 4 });
  });
  it('Гараа, Бариа-г нэрээр нь ялгана', () => {
    expect(stageOf(doc.title)).toBe('end');
    expect(stageOf('Амар апп - Гарааны үнэлгээ')).toBe('start');
    expect(stageOf('Өөр судалгаа')).toBeNull();
  });
  it('дүгнэлт, тойм, хуулах бичвэр', () => {
    expect(gridGroups(doc)).toHaveLength(1);
    expect(mainScales(doc).map((q) => q.title)).toEqual(['Мэдрэмжээ нэрлэж чаддаг.', 'Тайвшрахаа мэддэг.']);
    expect(highlights(doc).at(-1)).toEqual({ value: '4.3 / 5', label: 'Дасгал', about: 'Аппын хэсэг тус бүр танд хэр тустай байсан бэ?' });
    const lines = surveyLines(doc).join('\n');
    expect(lines).toContain('Хамгийн өндөр нь «Дасгал» (дундаж 4.3 / 5), хамгийн бага нь «AI чат» (дундаж 2.0 / 5)');
    expect(lines).not.toContain('Хамгийн олон нь «Огт ашиглаагүй»');
    const text = reportText(['а'], [doc]);
    expect(text).toContain('Дасгал: Дундаж 4.3 / 5');
    expect(text).not.toMatch(/\{\w+\}|undefined|NaN/);
  });
  it('ялгаатай тайлбартай 1–5 асуултыг тоймд холихгүй', () => {
    const q = (title: string, low: string) => ({ title, group: '', kind: 'scale' as const, answered: 5, low, high: 'Их', options: [{ label: '1', n: 2 }, { label: '5', n: 3 }] });
    const d: SurveyDoc = { title: 'x', responses: 5, first: null, last: null, questions: [q('А', 'Бага'), q('Б', 'Бага'), q('В', 'Хэцүү')] };
    expect(mainScales(d).map((x) => x.title)).toEqual(['А', 'Б']);
    expect(mainScales({ ...d, questions: [q('А', 'Бага'), q('В', 'Хэцүү')] })).toEqual([]);
  });
});
