// Админы засварын цэвэр үйлдлүүд (дэлгэцгүй, тесттэй).
import type { AppTest, CustomTest, Exercise, Mood, Organization, ResultLevel } from '../content';
import type { BotConfig, BotForm, FormAnswer, FormQuestion, FormTarget } from '../content/chatbot';
import { PHRASE_KEYS } from '../content/chatbot';
import { same, scoreRange } from '../content/overrides';
import type { ContentDocs, SectionId, Texts } from '../content/overrides';
import { t as words } from './text';

export function move<T>(list: readonly T[], from: number, by: -1 | 1): T[] {
  const to = from + by;
  const out = [...list];
  const item = out[from];
  if (item === undefined || to < 0 || to >= out.length) return out;
  out.splice(from, 1);
  out.splice(to, 0, item);
  return out;
}

export const replaceAt = <T>(list: readonly T[], i: number, v: T): T[] => list.map((x, j) => (j === i ? v : x));
export const removeAt = <T>(list: readonly T[], i: number): T[] => list.filter((_, j) => j !== i);
export const patchById = <T extends { id: string }>(list: readonly T[], id: string, patch: Partial<T>): T[] =>
  list.map((x) => (x.id === id ? { ...x, ...patch } : x));

/** Давхцахгүй id: «admin-mood-lz3k9f2a». */
export function newId(kind: 'mood' | 'ex' | 'test' | 'org' | 'bot', seed: number = Date.now(), rand: number = Math.random()): string {
  return `admin-${kind}-${seed.toString(36)}${Math.floor(rand * 1296).toString(36).padStart(2, '0')}`;
}

export const newMood = (id: string): Mood => ({
  id, label: '', exercises: [], extraExercises: [], sentences: [], notes: [], links: [], extraSheet: null, face: 'taivan',
});
export const newExercise = (id: string): Exercise => ({
  id, title: '', minutes: 2, steps: '', method: '', outcome: null, sources: [], origin: { sheet: 'admin', row: 0 },
});
export const newOrganization = (id: string): Organization => ({
  id, name: '', type: 'сэтгэл зүйн төв', description: '', city: 'Улаанбаатар', phones: [], free: null, sourceUrl: '', verified: false, teamList: true,
});

// ---------- Шинэ тест ----------

type Custom = AppTest & { custom: CustomTest; items: string[] };
export const isCustom = (t: AppTest): t is Custom => t.custom !== undefined && t.items !== undefined;

/** Асуулт, хариулт өөрчлөгдөх бүрт түвшний хилийг бүх боломжит оноонд завсаргүй тааруулна. */
export function normalizeTest(t: Custom): Custom {
  const { min, max } = scoreRange(t);
  const n = t.custom.levels.length;
  let next = min;
  const levels: ResultLevel[] = t.custom.levels.map((l, i) => {
    const lo = next;
    // Дараагийн түвшнүүдэд дор хаяж нэг оноо үлдээнэ.
    const hi = i === n - 1 ? max : Math.max(lo, Math.min(l.max, max - (n - 1 - i)));
    next = hi + 1;
    return { ...l, min: lo, max: hi };
  });
  return {
    ...t,
    custom: { ...t.custom, levels },
    scoring: { ...t.scoring, rule: `нийлбэр ${min}–${max}`, bands: levels.map((l) => [l.min, l.max, l.label]) },
  };
}

/** Агуулга өөрчлөгдвөл сэтгэл зүйчийн баталгаа, идэвх арилна: дахин шалгуулна. */
function changed(t: Custom): Custom {
  return normalizeTest({ ...t, enabled: false, custom: { ...t.custom, reviewed: false } });
}

export function newTest(id: string): AppTest {
  const t: Custom = {
    id,
    name: '',
    enabled: false,
    draft: true,
    instruction: '',
    period: '',
    options: ['', '', '', ''].map((x, v) => ({ v, t: x })),
    items: ['', '', ''],
    scoring: { rule: '', bands: [], reverse: [] },
    custom: {
      risky: [],
      reviewed: false,
      levels: [
        { min: 0, max: 3, label: '', level: 'low', text: '' },
        { min: 4, max: 6, label: '', level: 'mid', text: '' },
        { min: 7, max: 9, label: '', level: 'high', text: '' },
      ],
    },
  };
  return normalizeTest(t);
}

/** Асуултын дугаар өөрчлөгдөхөд эрсдэлтэй, эргүүлэх тэмдгүүд асуултаа дагаж явна. */
function renumber(t: Custom, map: (n: number) => number | null, items: string[]): Custom {
  const move1 = (n: number) => map(n) ?? [];
  return changed({
    ...t,
    items,
    scoring: { ...t.scoring, reverse: (t.scoring.reverse ?? []).flatMap(move1) },
    custom: { ...t.custom, risky: t.custom.risky.flatMap((r) => { const n = map(r.n); return n === null ? [] : [{ ...r, n }]; }) },
  });
}

export const setQuestion = (t: Custom, i: number, text: string): Custom => changed({ ...t, items: replaceAt(t.items, i, text) });
export const addQuestion = (t: Custom): Custom => changed({ ...t, items: [...t.items, ''] });
export const removeQuestion = (t: Custom, i: number): Custom =>
  renumber(t, (n) => (n === i + 1 ? null : n > i + 1 ? n - 1 : n), removeAt(t.items, i));
export function moveQuestion(t: Custom, i: number, by: -1 | 1): Custom {
  if (i + by < 0 || i + by >= t.items.length) return t;
  return renumber(t, (n) => (n === i + 1 ? n + by : n === i + 1 + by ? n - by : n), move(t.items, i, by));
}
export function toggleReverse(t: Custom, n: number): Custom {
  const r = t.scoring.reverse ?? [];
  return changed({ ...t, scoring: { ...t.scoring, reverse: r.includes(n) ? r.filter((x) => x !== n) : [...r, n].sort((a, b) => a - b) } });
}
export function toggleRisky(t: Custom, n: number, value: number): Custom {
  const cur = t.custom.risky.find((r) => r.n === n)?.values ?? [];
  const values = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value].sort((a, b) => a - b);
  const risky = t.custom.risky.filter((r) => r.n !== n);
  if (values.length > 0) risky.push({ n, values });
  return changed({ ...t, custom: { ...t.custom, risky: risky.sort((a, b) => a.n - b.n) } });
}

/** Хариултын оноо = дарааллын дугаар (0, 1, 2 …). */
export const setOption = (t: Custom, i: number, text: string): Custom => changed({ ...t, options: t.options.map((o, j) => (j === i ? { ...o, t: text } : o)) });
export const addOption = (t: Custom): Custom => changed({ ...t, options: [...t.options, { v: t.options.length, t: '' }] });
export function removeOption(t: Custom, i: number): Custom {
  const risky = t.custom.risky
    .map((r) => ({ ...r, values: r.values.flatMap((v) => (v === i ? [] : v > i ? [v - 1] : [v])) }))
    .filter((r) => r.values.length > 0);
  return changed({ ...t, options: removeAt(t.options, i).map((o, v) => ({ ...o, v })), custom: { ...t.custom, risky } });
}

export const setLevel = (t: Custom, i: number, patch: Partial<ResultLevel>): Custom =>
  changed({ ...t, custom: { ...t.custom, levels: t.custom.levels.map((l, j) => (j === i ? { ...l, ...patch } : l)) } });
export const addLevel = (t: Custom): Custom =>
  changed({ ...t, custom: { ...t.custom, levels: [...t.custom.levels, { min: 0, max: 0, label: '', level: 'high', text: '' }] } });
export const removeLevel = (t: Custom, i: number): Custom =>
  changed({ ...t, custom: { ...t.custom, levels: removeAt(t.custom.levels, i) } });

// ---------- Юу өөрчлөгдсөн бэ ----------

export interface Change {
  kind: 'added' | 'changed' | 'removed' | 'order';
  name: string;
}

function listChanges<T extends { id: string }>(from: readonly T[], to: readonly T[], name: (x: T) => string): Change[] {
  const old = new Map(from.map((x) => [x.id, x]));
  const now = new Set(to.map((x) => x.id));
  const out: Change[] = to.flatMap((x): Change[] => {
    const o = old.get(x.id);
    if (!o) return [{ kind: 'added', name: name(x) }];
    return same(o, x) ? [] : [{ kind: 'changed', name: name(x) }];
  });
  for (const x of from) if (!now.has(x.id)) out.push({ kind: 'removed', name: name(x) });
  const keep = (l: readonly T[], other: (id: string) => boolean) => l.filter((x) => other(x.id)).map((x) => x.id);
  if (!same(keep(from, (id) => now.has(id)), keep(to, (id) => old.has(id)))) out.push({ kind: 'order', name: '' });
  return out;
}

// ---------- Чатбот ----------

export const newAnswer = (id: string): FormAnswer => ({ id, label: '', to: { kind: 'end' } });
export const newQuestion = (id: string): FormQuestion => ({ id, text: '', answers: [newAnswer(`${id}-a`), newAnswer(`${id}-b`)] });
export const newForm = (id: string): BotForm => ({ id, title: '', enabled: true, place: 'afterResult', questions: [newQuestion(`${id}-q`)] });

/** Асуултыг хасна. Түүн рүү заасан хариултууд «Дуусгах» болно. */
export function removeFormQuestion(f: BotForm, id: string): BotForm {
  const fix = (to: FormTarget): FormTarget => (to.kind === 'question' && to.id === id ? { kind: 'end' } : to);
  return { ...f, questions: f.questions.filter((q) => q.id !== id).map((q) => ({ ...q, answers: q.answers.map((a) => ({ ...a, to: fix(a.to) })) })) };
}

/** Холбоосыг хасна. Асуумжаас түүн рүү заасан хариултууд «Дуусгах» болно. */
export function removeBotLink(c: BotConfig, id: string): BotConfig {
  const fix = (to: FormTarget): FormTarget => (to.kind === 'link' && to.id === id ? { kind: 'end' } : to);
  return {
    ...c,
    links: c.links.filter((l) => l.id !== id),
    forms: c.forms.map((f) => ({ ...f, questions: f.questions.map((q) => ({ ...q, answers: q.answers.map((a) => ({ ...a, to: fix(a.to) })) })) })),
  };
}

export interface BotChange extends Change {
  before: string;
  after: string;
}

/** Юу нь юу болсныг бичвэрээр: туслахын санал, нийтлэхийн өмнөх жагсаалт. */
export function botDiff(from: BotConfig, to: BotConfig): BotChange[] {
  const w = words.chatbot;
  const out: BotChange[] = [];
  const one = (name: string, before: string, after: string) => {
    if (before !== after) out.push({ kind: 'changed', name, before, after });
  };
  const target = (c: BotConfig, f: BotForm, x: FormTarget): string => {
    if (x.kind === 'question') return f.questions.find((q) => q.id === x.id)?.text ?? '?';
    if (x.kind === 'link') return c.links.find((l) => l.id === x.id)?.name ?? '?';
    return x.kind === 'text' ? x.text : w.go.end;
  };
  const formText = (c: BotConfig) => (f: BotForm) =>
    [
      `${f.title} (${w.place[f.place]}, ${f.enabled ? words.common.on : words.common.off})`,
      ...f.questions.map((q, i) => [`${i + 1}. ${q.text}`, ...q.answers.map((a) => `   • ${a.label} → ${target(c, f, a.to)}`)].join('\n')),
    ].join('\n');
  const many = <T extends { id: string }>(a: readonly T[], b: readonly T[], name: (x: T) => string, before: (x: T) => string, after: (x: T) => string, order: string) => {
    for (const c of listChanges(a, b, (x) => x.id)) {
      const old = a.find((x) => x.id === c.name);
      const now = b.find((x) => x.id === c.name);
      const item = now ?? old;
      out.push({ kind: c.kind, name: item ? name(item) : order, before: old ? before(old) : '', after: now ? after(now) : '' });
    }
  };
  const onOff = (v: boolean) => (v ? words.common.on : words.common.off);
  one(w.ai, onOff(from.ai), onOff(to.ai));
  one(w.personality, from.personality, to.personality);
  for (const k of PHRASE_KEYS) one(w.phrase[k], from.phrases[k], to.phrases[k]);
  const avoid = (x: BotConfig['avoid'][number]) => `«${x.say}» → «${x.instead}»`;
  many(from.avoid, to.avoid, (x) => x.say, avoid, avoid, w.avoid);
  const example = (x: BotConfig['examples'][number]) => `${x.q}\n→ ${x.a}`;
  many(from.examples, to.examples, (x) => x.q, example, example, w.examples);
  many(from.forms, to.forms, (x) => x.title, formText(from), formText(to), w.forms);
  const link = (x: BotConfig['links'][number]) => `${x.name} · ${x.button}\n${x.url}\n${w.linkPlace[x.place]}`;
  many(from.links, to.links, (x) => x.name, link, link, w.menu.links);
  return out;
}

export function changesOf(section: SectionId, from: ContentDocs, to: ContentDocs): Change[] {
  if (section === 'library') {
    return [
      ...listChanges(from.library.moods, to.library.moods, (m) => m.label),
      ...listChanges(from.library.exercises, to.library.exercises, (e) => e.title),
    ];
  }
  if (section === 'tests') return listChanges(from.tests, to.tests, (t) => t.name);
  if (section === 'organizations') return listChanges(from.organizations, to.organizations, (o) => o.name);
  if (section === 'chatbot') return botDiff(from.chatbot, to.chatbot).map(({ kind, name }) => ({ kind, name }));
  const a: Texts = from.texts;
  const b: Texts = to.texts;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]).map((k) => ({ kind: 'changed', name: (b[k] ?? a[k] ?? k).slice(0, 60) }));
}
