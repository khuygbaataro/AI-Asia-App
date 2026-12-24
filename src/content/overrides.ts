// Админы нийтэлсэн контентыг шалгаад аппын анхны контентын дээр давхарлана (цэвэр логик, сүлжээгүй).
// Нэг хэсэг алдаатай бол зөвхөн тэр хэсэг анхны хувилбараараа ажиллана: апп хэзээ ч эвдрэхгүй.
// Объект, жагсаалтыг БАЙРАНД нь өөрчилнө: дэлгэцүүд `ui`, `moods` г.м.-ийг шууд import хийдэг.

import { detectCrisis } from '../../_review/src/safety/crisis';
import { PRIMARY_HOTLINE } from '../../_review/src/safety/hotlines';
import chatbotJson from '../../content/draft/chatbot.json';
import { isBotConfig, upgradeBotConfig, validateBotConfig } from './chatbot';
import type { BotConfig } from './chatbot';
import {
  allMoods,
  amarText,
  exercises,
  moods,
  organizations,
  resultsFile,
  testsFile,
  ui,
} from './index';
import type { AppTest, Exercise, Mood, Organization } from './index';

export const SECTIONS = ['library', 'tests', 'organizations', 'texts', 'chatbot'] as const;
export type SectionId = (typeof SECTIONS)[number];

export interface Library {
  moods: Mood[];
  exercises: Exercise[];
}
export type Texts = Record<string, string>;

export interface ContentDocs {
  library: Library;
  tests: AppTest[];
  organizations: Organization[];
  /** Зөвхөн өөрчилсөн бичвэр: «ui.today.title» → шинэ бичвэр. */
  texts: Texts;
  /** Messenger-ийн бот (Amarchatbot репо) уншина. Апп өөрөө ашиглахгүй. */
  chatbot: BotConfig;
}

/** Алдаа: `code` нь content/draft/admin.json → errors-ийн түлхүүр, `at` нь аль зүйл дээр гарсан. */
export interface Issue {
  code: string;
  at: string;
}

export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Түлхүүрийн дараалал үл хамаарна: Postgres jsonb объектын талбарын дарааллыг сольдог. */
const canon = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(canon) : isObj(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v;
export const same = (a: unknown, b: unknown) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim() !== '' && v.length <= max;
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const unique = (v: readonly unknown[]) => new Set(v).size === v.length;

// ---------- Анхны (аппад хамт ирсэн) контент ----------

const TEXT_ROOTS: Record<string, unknown> = { ui, results: resultsFile, amar: amarText };
const baseTexts = clone(TEXT_ROOTS);
const base: ContentDocs = clone({ library: { moods: allMoods, exercises }, tests: testsFile.tests, organizations, texts: {}, chatbot: chatbotJson as BotConfig });

export function bundled<S extends SectionId>(section: S): ContentDocs[S] {
  return clone(base[section]);
}

export const isBuiltInMood = (id: string) => base.library.moods.some((m) => m.id === id);
/** Апптай хамт ирсэн, админ бичвэрийг нь өөрчлөөгүй дасгал: сервер яг ижил бичвэрийг мэднэ. */
export const isBuiltInExercise = (id: string) => {
  const b = base.library.exercises.find((e) => e.id === id);
  const now = exercises.find((e) => e.id === id);
  return b !== undefined && now !== undefined && b.steps === now.steps && b.method === now.method;
};
export const isBuiltInTest = (id: string) => base.tests.some((t) => t.id === id);

// ---------- Мэдрэмж, дасгал ----------

const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

export function validateLibrary(v: unknown): Issue[] {
  if (!isObj(v) || !Array.isArray(v.moods) || !Array.isArray(v.exercises)) return [{ code: 'shape', at: '' }];
  const out: Issue[] = [];
  const lib = v as unknown as Library;
  for (const e of lib.exercises) {
    if (!isObj(e) || typeof e.id !== 'string' || !ID.test(e.id) || !Array.isArray(e.sources) || !isObj(e.origin)) return [{ code: 'shape', at: '' }];
    const at = typeof e.title === 'string' && e.title.trim() ? e.title : e.id;
    if (!text(e.title, 120)) out.push({ code: 'exerciseTitle', at });
    if (!text(e.steps, 3000)) out.push({ code: 'exerciseSteps', at });
    if (!text(e.method, 3000)) out.push({ code: 'exerciseMethod', at });
    if (!Number.isInteger(e.minutes) || e.minutes < 1 || e.minutes > 60) out.push({ code: 'exerciseMinutes', at });
    if (e.outcome !== null && typeof e.outcome !== 'string') return [{ code: 'shape', at }];
  }
  const ids = new Set(lib.exercises.map((e) => e.id));
  if (ids.size !== lib.exercises.length) out.push({ code: 'duplicate', at: '' });
  for (const m of lib.moods) {
    if (!isObj(m) || typeof m.id !== 'string' || !ID.test(m.id)) return [{ code: 'shape', at: '' }];
    if (!strings(m.exercises) || !strings(m.extraExercises) || !strings(m.sentences) || !strings(m.notes) || !Array.isArray(m.links)) {
      return [{ code: 'shape', at: m.id }];
    }
    const at = typeof m.label === 'string' && m.label.trim() ? m.label : m.id;
    if (!text(m.label, 40)) out.push({ code: 'moodLabel', at });
    if (!m.hidden && m.exercises.length === 0) out.push({ code: 'moodNoExercise', at });
    if (!m.exercises.every((id) => ids.has(id)) || !unique(m.exercises)) out.push({ code: 'moodExercise', at });
    if (m.face !== undefined && !isBuiltInMood(m.face)) out.push({ code: 'moodFace', at });
  }
  if (!unique(lib.moods.map((m) => m.id))) out.push({ code: 'duplicate', at: '' });
  // Хуучин тэмдэглэл, тестийн дараах «дасгал хийх» алхам эдгээр id-г ашигладаг: устгахгүй, зөвхөн нууна.
  for (const b of base.library.moods) if (!lib.moods.some((m) => m.id === b.id)) out.push({ code: 'moodMissing', at: b.label });
  if (!lib.moods.some((m) => !m.hidden)) out.push({ code: 'moodNone', at: '' });
  return out;
}

// ---------- Тест ----------

/**
 * Crisis дүрэм (түгжээтэй _review/src/psych/scoring/safety.ts) эдгээр асуултыг ДУГААРААР нь таньдаг.
 * Бичвэр нь солигдвол тусламжийн карт буруу асуулт дээр гарах тул админ засахгүй.
 */
export const SAFETY_ITEMS: Record<string, readonly { section: string | null; n: number }[]> = {
  dass21: [{ section: null, n: 17 }, { section: null, n: 21 }],
  cbi: [{ section: 'huviin', n: 4 }],
  rosenberg: [{ section: null, n: 6 }, { section: null, n: 9 }],
};
/** Орчуулга нь засагдаагүй, эргүүлж тооцох дүрэм нь тодорхойгүй: админаас асаахгүй (CLAUDE.md 2-р хэсэг). */
export const BLOCKED_TESTS: readonly string[] = ['pss10'];

export function isSafetyItem(testId: string, section: string | null, n: number): boolean {
  return (SAFETY_ITEMS[testId] ?? []).some((x) => x.section === section && x.n === n);
}

/** Анхны тестээс админ өөрчилж болох талбаруудыг хасаад үлдсэн нь яг ижил байх ёстой. */
function lockedPart(t: AppTest): unknown {
  const { name: _n, instruction: _i, period: _p, enabled: _e, items, sections, ...rest } = t;
  const mask = (list: string[], section: string | null) => list.map((x, i) => (isSafetyItem(t.id, section, i + 1) ? x : null));
  return {
    ...rest,
    items: items ? mask(items, null) : null,
    sections: sections
      ? Object.fromEntries(Object.entries(sections).map(([k, s]) => [k, { ...s, title: null, items: mask(s.items, k) }]))
      : null,
  };
}

export function scoreRange(t: AppTest): { min: number; max: number } {
  const vs = t.options.map((o) => o.v);
  const n = t.items?.length ?? 0;
  return { min: Math.min(...vs) * n, max: Math.max(...vs) * n };
}

function validateCustom(t: AppTest, at: string): Issue[] {
  const out: Issue[] = [];
  const add = (code: string) => out.push({ code, at });
  const c = t.custom;
  const items = t.items;
  if (!c || !items || t.sections || t.scoring.subscales || !Array.isArray(c.risky) || !Array.isArray(c.levels)) return [{ code: 'shape', at }];
  if (items.length < 1 || items.length > 100) add('testItems');
  const vs = t.options.map((o) => o.v);
  if (vs.length < 2 || vs.length > 7 || !unique(vs) || !vs.every((v) => Number.isInteger(v) && v >= 0 && v <= 10)) add('testOptions');
  if (!(t.scoring.reverse ?? []).every((n) => Number.isInteger(n) && n >= 1 && n <= items.length)) add('shape');
  for (const r of c.risky) {
    if (!Number.isInteger(r.n) || r.n < 1 || r.n > items.length || !Array.isArray(r.values) || r.values.length === 0 || !r.values.every((v) => vs.includes(v))) {
      add('testRisky');
    }
  }
  // Аюулын үгтэй асуултыг эрсдэлтэй гэж тэмдэглэлгүй нийтлэхгүй.
  items.forEach((q, i) => {
    if (detectCrisis(q).crisis && !c.risky.some((r) => r.n === i + 1)) out.push({ code: 'testRiskyMissing', at: `${at} · ${i + 1}` });
  });
  if (t.options.some((o) => detectCrisis(o.t).crisis)) add('testOptionDanger');
  // Түвшнүүд бүх боломжит оноог завсаргүй хамарна.
  const { min, max } = scoreRange(t);
  const ls = c.levels;
  const covers =
    ls.length > 0 &&
    ls[0]?.min === min &&
    ls[ls.length - 1]?.max === max &&
    ls.every((l, i) => Number.isInteger(l.min) && Number.isInteger(l.max) && l.max >= l.min && (i === 0 || l.min === (ls[i - 1]?.max ?? NaN) + 1));
  if (!covers) out.push({ code: 'testLevels', at: `${at} (${min}–${max})` });
  for (const l of ls) if (!text(l.label, 80) || !text(l.text, 3000) || !['low', 'mid', 'high'].includes(l.level)) add('testLevelText');
  if (!same(t.scoring.bands, ls.map((l) => [l.min, l.max, l.label]))) add('shape');
  if (t.enabled && c.reviewed !== true) add('testReviewed');
  return out;
}

const questionTexts = (t: AppTest) => [...(t.items ?? []), ...Object.values(t.sections ?? {}).flatMap((s) => [s.title, ...s.items])];

export function validateTests(v: unknown): Issue[] {
  if (!Array.isArray(v)) return [{ code: 'shape', at: '' }];
  const out: Issue[] = [];
  const list = v as AppTest[];
  for (const t of list) {
    if (!isObj(t) || typeof t.id !== 'string' || !ID.test(t.id) || typeof t.enabled !== 'boolean' || !Array.isArray(t.options) || !isObj(t.scoring)) {
      return [{ code: 'shape', at: '' }];
    }
    const at = typeof t.name === 'string' && t.name.trim() ? t.name : t.id;
    if (!text(t.name, 120)) out.push({ code: 'testName', at });
    if (!text(t.instruction, 2000)) out.push({ code: 'testInstruction', at });
    if (t.period !== undefined && typeof t.period !== 'string') return [{ code: 'shape', at }];
    if (t.items !== undefined && !Array.isArray(t.items)) return [{ code: 'shape', at }];
    if (t.sections !== undefined && !(isObj(t.sections) && Object.values(t.sections).every((s) => isObj(s) && Array.isArray(s.items)))) return [{ code: 'shape', at }];
    if (!questionTexts(t).every((q) => text(q, 600))) out.push({ code: 'testQuestion', at });
    if (!t.options.every((o) => isObj(o) && text(o.t, 200))) out.push({ code: 'testOptions', at });
    const original = base.tests.find((b) => b.id === t.id);
    if (original) {
      if (!same(lockedPart(t), lockedPart(original))) out.push({ code: 'testLocked', at });
      if (t.enabled && BLOCKED_TESTS.includes(t.id)) out.push({ code: 'testBlocked', at });
      // Стандарт тестэд эрсдэлийн дүрэм нэмэх боломжгүй тул аюулын үгтэй шинэ асуулт оруулахгүй.
      const old = new Set(questionTexts(original));
      for (const q of questionTexts(t)) if (typeof q === 'string' && !old.has(q) && detectCrisis(q).crisis) out.push({ code: 'testDanger', at });
    } else out.push(...validateCustom(t, at));
  }
  if (!unique(list.map((t) => t.id))) out.push({ code: 'duplicate', at: '' });
  for (const b of base.tests) if (!list.some((t) => t.id === b.id)) out.push({ code: 'testMissing', at: b.name });
  return out;
}

/** Асуултын тоо зөрвөл анхных нь; аюулын асуултын бичвэр ямагт анхных. */
const mergeItems = (id: string, section: string | null, original: string[], from: string[] | undefined): string[] =>
  from?.length === original.length ? original.map((q, i) => (isSafetyItem(id, section, i + 1) ? q : (from[i] ?? q))) : original;

/**
 * Анхны тестэд зөвхөн засаж болох талбаруудыг давхарлана. Хэсгийн дараалал (CBI: хувийн → ажил) асуулт,
 * хариултын дарааллыг тодорхойлдог тул анхны объектоос авна.
 */
export function mergeTest(t: AppTest): AppTest {
  const original = base.tests.find((b) => b.id === t.id);
  if (!original) return clone(t);
  const out = clone(original);
  out.name = t.name;
  out.instruction = t.instruction;
  out.enabled = t.enabled && !BLOCKED_TESTS.includes(t.id);
  if (t.period !== undefined) out.period = t.period;
  if (out.items) out.items = mergeItems(t.id, null, out.items, t.items);
  for (const [k, s] of Object.entries(out.sections ?? {})) {
    const from = t.sections?.[k];
    if (from) {
      s.title = from.title;
      s.items = mergeItems(t.id, k, s.items, from.items);
    }
  }
  return out;
}

// ---------- Байгууллага ----------

const HOTLINE_ORG = 'hotline-1800-2000';
const url = (v: unknown) => typeof v === 'string' && /^https?:\/\/[^\s]+$/i.test(v);

export function validateOrganizations(v: unknown): Issue[] {
  if (!Array.isArray(v)) return [{ code: 'shape', at: '' }];
  const out: Issue[] = [];
  const list = v as Organization[];
  for (const o of list) {
    if (!isObj(o) || typeof o.id !== 'string' || !ID.test(o.id)) return [{ code: 'shape', at: '' }];
    const at = typeof o.name === 'string' && o.name.trim() ? o.name : o.id;
    if (!text(o.name, 160)) out.push({ code: 'orgName', at });
    if (!text(o.type, 60)) out.push({ code: 'orgType', at });
    if (!text(o.description, 1500)) out.push({ code: 'orgDescription', at });
    if (!text(o.city, 80)) out.push({ code: 'orgCity', at });
    if (![true, false, null].includes(o.free)) return [{ code: 'shape', at }];
    for (const k of ['address', 'hours'] as const) if (o[k] !== undefined && typeof o[k] !== 'string') return [{ code: 'shape', at }];
    for (const k of ['website', 'facebook'] as const) if (o[k] !== undefined && !url(o[k])) out.push({ code: 'orgUrl', at });
    if (!o.teamList && !url(o.sourceUrl)) out.push({ code: 'orgUrl', at });
    if (o.phones !== undefined && !(Array.isArray(o.phones) && o.phones.every((p) => typeof p === 'string' && /^\+?[\d\s-]{3,20}$/.test(p)))) {
      out.push({ code: 'orgPhone', at });
    }
  }
  if (!unique(list.map((o) => o.id))) out.push({ code: 'duplicate', at: '' });
  if (!same(list.find((o) => o.id === HOTLINE_ORG)?.phones, [PRIMARY_HOTLINE.display])) out.push({ code: 'orgHotline', at: PRIMARY_HOTLINE.display });
  return out;
}

export const isHotlineOrg = (id: string) => id === HOTLINE_ORG;

// ---------- Аппын бичвэр ----------

/** Зөвшөөрөл, насны хаалга, яаралтай тусламж, AI чатын хамгаалалтын бичвэр: админ панелаас засахгүй. */
const LOCKED_TEXTS = [
  'ui.appName', 'ui.hotline', 'ui.welcome', 'ui.consent', 'ui.support', 'ui.emergency', 'ui.legal', 'ui.ai', 'ui.chat', 'ui.settings.usage',
  'ui.journal.voice', 'ui.common.emergencyButton', 'ui.common.callTo', 'ui.common.notDiagnosis',
  'results._note', 'results.updated', 'results.status', 'results.pmDecisions', 'results.reviewFlags', 'results.changeLog',
  'amar._note', 'ui._note',
];
/** Бичвэр биш, кодонд ашиглагддаг түлхүүрүүд. */
const CODE_KEYS = new Set(['k', 'h', 'id', 'slot', 'kind', 'level', 'levelMap', 'author', 'icon', 'sources']);

export interface EditableText {
  path: string;
  value: string;
}

function walk(node: unknown, path: string, out: EditableText[]): void {
  if (LOCKED_TEXTS.includes(path)) return;
  if (typeof node === 'string') {
    if (/[а-яөүё]/i.test(node)) out.push({ path, value: node });
  } else if (Array.isArray(node)) node.forEach((x, i) => walk(x, `${path}.${i}`, out));
  else if (isObj(node)) for (const [k, x] of Object.entries(node)) if (!CODE_KEYS.has(k)) walk(x, `${path}.${k}`, out);
}

/** Засаж болох бичвэрүүд, анхны утгатайгаа. */
export const editableTexts: readonly EditableText[] = (() => {
  const out: EditableText[] = [];
  for (const [root, node] of Object.entries(baseTexts)) walk(node, root, out);
  return out;
})();
const editable = new Map(editableTexts.map((t) => [t.path, t.value]));

/** «{n}» зэрэг орлуулагч, тусламжийн утас бичвэрт үлдсэн байх ёстой. */
const tokens = (s: string) => [...(s.match(/\{\w+\}/g) ?? []), ...(s.includes(PRIMARY_HOTLINE.display) ? [PRIMARY_HOTLINE.display] : [])].sort();

function textIssue(path: string, value: unknown): Issue | null {
  const original = editable.get(path);
  if (original === undefined) return { code: 'textLocked', at: path };
  if (!text(value, 4000)) return { code: 'textEmpty', at: original.slice(0, 60) };
  if (!same(tokens(value), tokens(original))) return { code: 'textTokens', at: `${original.slice(0, 60)} (${tokens(original).join(', ')})` };
  return null;
}

export function validateTexts(v: unknown): Issue[] {
  if (!isObj(v)) return [{ code: 'shape', at: '' }];
  return Object.entries(v).flatMap(([p, x]) => textIssue(p, x) ?? []);
}

function setText(path: string, value: string): void {
  const keys = path.split('.');
  const last = keys.pop() as string;
  let node: unknown = TEXT_ROOTS;
  for (const k of keys) node = (node as Record<string, unknown>)[k];
  (node as Record<string, unknown>)[last] = value;
}

// ---------- Хэрэглэх ----------

/**
 * Өмнөх хувилбарын апп дээр нийтэлсэн баримтыг одоогийн аппын контенттой нийцүүлнэ: шинээр нэмэгдсэн стандарт
 * мэдрэмж, тестийг оруулж, байхгүй болсон бичвэрийн түлхүүрийг хаяна. Ингэснээр аппын шинэчлэлт админы засварыг унагахгүй.
 */
export function upgradeDoc(section: SectionId, doc: unknown): unknown {
  try {
    if (section === 'tests' && Array.isArray(doc)) {
      const list = doc as AppTest[];
      return [...list.map(mergeTest), ...bundled('tests').filter((b) => !list.some((t) => t.id === b.id))];
    }
    if (section === 'library' && isObj(doc)) {
      const lib = clone(doc) as unknown as Library;
      const missing = bundled('library').moods.filter((b) => !lib.moods.some((m) => m.id === b.id));
      const need = new Set(missing.flatMap((m) => m.exercises));
      for (const m of lib.moods) if (m.face !== undefined && !isBuiltInMood(m.face)) m.face = 'taivan';
      return {
        moods: [...lib.moods, ...missing],
        exercises: [...lib.exercises, ...bundled('library').exercises.filter((e) => need.has(e.id) && !lib.exercises.some((x) => x.id === e.id))],
      };
    }
    if (section === 'chatbot' && isBotConfig(doc)) return upgradeBotConfig(doc, bundled('chatbot'));
    if (section === 'texts' && isObj(doc)) return Object.fromEntries(Object.entries(doc).filter(([k]) => editable.has(k)));
  } catch {
    // Бүтэц нь буруу: доорх шалгалт татгалзана.
  }
  return doc;
}

export function validateSection(section: SectionId, doc: unknown): Issue[] {
  try {
    if (section === 'library') return validateLibrary(doc);
    if (section === 'tests') return validateTests(doc);
    if (section === 'organizations') return validateOrganizations(doc);
    if (section === 'chatbot') return validateBotConfig(doc, (x) => detectCrisis(x).crisis);
    return validateTexts(doc);
  } catch {
    return [{ code: 'shape', at: '' }];
  }
}

const fill = <T>(target: T[], items: T[]) => target.splice(0, target.length, ...items);

/**
 * Нийтлэгдсэн контентыг хэрэглэнэ. Байхгүй, null эсвэл алдаатай хэсэг анхны хувилбараараа.
 * Буцаах утга: алдаатай тул хэрэглээгүй хэсгүүд.
 */
export function applyContent(docs: Partial<Record<SectionId, unknown>>): SectionId[] {
  const rejected: SectionId[] = [];
  const pick = <S extends Exclude<SectionId, 'texts'>>(section: S): ContentDocs[S] => {
    if (docs[section] === undefined || docs[section] === null) return bundled(section);
    const doc = upgradeDoc(section, docs[section]);
    if (validateSection(section, doc).length > 0) {
      rejected.push(section);
      return bundled(section);
    }
    return clone(doc) as ContentDocs[S];
  };
  const lib = pick('library');
  fill(allMoods, lib.moods);
  fill(moods, lib.moods.filter((m) => !m.hidden));
  fill(exercises, lib.exercises);
  fill(testsFile.tests, pick('tests'));
  fill(organizations, pick('organizations'));
  // Бичвэр тус бүрийг тусад нь шалгана: нэг хуучирсан түлхүүр бусдыгаа унагахгүй.
  const texts = isObj(docs.texts) ? docs.texts : {};
  for (const [path, original] of editable) {
    const v = texts[path];
    setText(path, typeof v === 'string' && !textIssue(path, v) ? v : original);
  }
  return rejected;
}
