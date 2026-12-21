// «Тайлан»-ы тооцоо: цэвэр функцүүд. Тайлбарыг тогтмол дүрмээр угсарна (AI биш).

import { METRICS, ubDay } from '../usage';
import type { Metric } from '../usage';
import { fill, t } from './text';

export interface UsageRow {
  day: string;
  metric: Metric;
  n: number;
}
export type Period = 7 | 30 | 'all';
export interface Bucket {
  from: string;
  to: string;
  n: number;
}

export interface SurveyQuestion {
  title: string;
  /** Хүснэгт асуултын (grid) мөр бол тэр асуултын гарчиг, бусад үед ''. */
  group: string;
  kind: 'choice' | 'multi' | 'scale' | 'grid';
  answered: number;
  options: { label: string; n: number }[];
  low: string;
  high: string;
}
export interface SurveyDoc {
  title: string;
  responses: number;
  first: string | null;
  last: string | null;
  questions: SurveyQuestion[];
}
export interface SurveyRow {
  id: string;
  doc: unknown;
  created_at: string;
  updated_at: string | null;
}

// ---------- Аппын хэрэглээ ----------

const DAY = 86_400_000;
const shift = (day: string, by: number) => new Date(Date.parse(day) + by * DAY).toISOString().slice(0, 10);
export const dayCount = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;

/** Хугацааны эхний өдөр. Тоолж эхлэхээс өмнөх хоосон өдрийг оруулахгүй. */
export function startOf(rows: readonly UsageRow[], period: Period, today: string): string {
  const first = rows.reduce((min, r) => (r.day < min ? r.day : min), today);
  if (period === 'all') return first;
  const from = shift(today, 1 - period);
  return from < first ? first : from;
}

export function totals(rows: readonly UsageRow[], from: string): Record<Metric, number> {
  const out = Object.fromEntries(METRICS.map((m) => [m, 0])) as Record<Metric, number>;
  for (const r of rows) if (r.day >= from && r.metric in out) out[r.metric] += r.n;
  return out;
}

/** Өдрөөр; 45 хоногоос урт бол долоо хоногоор нэгтгэнэ. Хоосон өдөр 0. */
export function series(rows: readonly UsageRow[], metric: Metric, from: string, today: string): Bucket[] {
  const byDay = new Map(rows.filter((r) => r.metric === metric).map((r) => [r.day, r.n]));
  const size = dayCount(from, today) > 45 ? 7 : 1;
  const out: Bucket[] = [];
  for (let d = from; d <= today; d = shift(d, size)) {
    const end = shift(d, size - 1);
    const to = end > today ? today : end;
    let n = 0;
    for (let x = d; x <= to; x = shift(x, 1)) n += byDay.get(x) ?? 0;
    out.push({ from: d, to, n });
  }
  return out;
}

export const percent = (n: number, of: number) => (of > 0 ? Math.round((100 * n) / of) : 0);
export const shortDay = (day: string) => `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))}`;
/** «2026-12-19» (скриптийн өдөр) эсвэл бүтэн ISO цаг (Улаанбаатарын өдөр болгоно). */
export const isoDay = (iso: string) => shortDay(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : ubDay(Date.parse(iso)));

export function duration(seconds: number): string {
  if (seconds > 0 && seconds < 60) return t.report.underMinute;
  const min = Math.round(seconds / 60);
  if (min < 60) return fill(t.report.minutes, { m: min });
  return fill(t.report.hours, { h: Math.floor(min / 60), m: min % 60 });
}

// ---------- Судалгаа ----------

/** Скрипт үүнээс цөөн хариулттай үед асуултын тоог илгээхгүй (formScript.ts-ийн MIN). */
export const MIN_RESPONSES = 5;

const str = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 600) : '');
const int = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const date = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : null);
const obj = (v: unknown) => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : null);

/** Скриптээс ирсэн мэдээллийг шалгана: буруу хэлбэртэй асуултыг алгасна. */
export function parseSurvey(v: unknown): SurveyDoc | null {
  const d = obj(v);
  if (!d || !Array.isArray(d.questions)) return null;
  const questions = (d.questions as unknown[]).flatMap((x): SurveyQuestion[] => {
    const q = obj(x);
    if (!q || (q.kind !== 'choice' && q.kind !== 'multi' && q.kind !== 'scale' && q.kind !== 'grid') || !Array.isArray(q.options)) return [];
    const options = (q.options as unknown[]).flatMap((o) => {
      const label = str(obj(o)?.label);
      return label && (q.kind !== 'scale' || Number.isFinite(Number(label))) ? [{ label, n: int(obj(o)?.n) }] : [];
    });
    if (options.length === 0) return [];
    return [{ title: str(q.title).replace(/\s*:$/, ''), group: q.kind === 'grid' ? str(q.group).replace(/\s*:$/, '') : '', kind: q.kind, answered: int(q.answered), options, low: str(q.low), high: str(q.high) }];
  });
  return { title: str(d.title), responses: int(d.responses), first: date(d.first), last: date(d.last), questions };
}

/** «3», «1 - Огт тусгүй» → 3, 1. «Огт ашиглаагүй» → NaN (оноо биш). */
export const score = (label: string) => Number(/^\s*(\d+)/.exec(label)?.[1] ?? NaN);

/** Үнэлгээтэй асуулт: дундаж ба хамгийн өндөр хоёр оноог өгсөн хувь. Оноо биш сонголтыг (жишээ нь «Огт ашиглаагүй») тооцохгүй, `skipped`-д. */
export function scaleStats(q: SurveyQuestion) {
  const scored = q.options.filter((o) => Number.isFinite(score(o.label)));
  const n = scored.reduce((a, o) => a + o.n, 0);
  const max = scored.length ? Math.max(...scored.map((o) => score(o.label))) : 0;
  const mean = n ? scored.reduce((a, o) => a + score(o.label) * o.n, 0) / n : 0;
  const high = scored.filter((o) => score(o.label) >= max - 1).reduce((a, o) => a + o.n, 0);
  return { max, mean, share: percent(high, n), scored: n, skipped: q.options.filter((o) => !Number.isFinite(score(o.label))) };
}

/** Гараа эсвэл Бариа: Form-ын нэрээс («Амар апп - Гарааны үнэлгээ»). */
export type Stage = 'start' | 'end';
export function stageOf(title: string): Stage | null {
  const x = title.toLowerCase();
  return x.includes('бариа') ? 'end' : x.includes('гараа') ? 'start' : null;
}

/** Хүснэгт асуулт бүрийн мөрүүд (хариулттай нь). */
export function gridGroups(d: SurveyDoc): { title: string; rows: SurveyQuestion[] }[] {
  const out: { title: string; rows: SurveyQuestion[] }[] = [];
  for (const q of d.questions) {
    if (q.kind !== 'grid' || scaleStats(q).scored === 0) continue;
    const g = out.find((x) => x.title === q.group);
    if (g) g.rows.push(q);
    else out.push({ title: q.group, rows: [q] });
  }
  return out;
}

/** Тойм: ижил тайлбартай (1 = …, 5 = …) хамгийн олон 1–5 асуулт. 2-оос цөөн бол хоосон. */
export function mainScales(d: SurveyDoc): SurveyQuestion[] {
  const groups = new Map<string, SurveyQuestion[]>();
  for (const q of answeredScales(d)) groups.set(`${q.low}|${q.high}`, [...(groups.get(`${q.low}|${q.high}`) ?? []), q]);
  const best = [...groups.values()].sort((a, b) => b.length - a.length)[0] ?? [];
  return best.length > 1 ? best : [];
}

/** «… (Олон сонголттой)» → гарчиг ба тайлбар тусдаа. */
export function cleanTitle(title: string): { title: string; note: string } {
  const m = /^(.*\S)\s*\(([^()]*)\)$/.exec(title);
  return m && m[1] && m[2] ? { title: m[1], note: m[2] } : { title, note: '' };
}

export interface Highlight {
  value: string;
  label: string;
  about: string;
}

/** «Гол дүгнэлт»: асуулт бүрийн хамгийн олон хариулт, хамгийн өндөр ба бага үнэлгээ. 6 хүртэл. */
export function highlights(d: SurveyDoc): Highlight[] {
  const out: Highlight[] = [];
  for (const q of d.questions) {
    if (q.kind === 'scale' || q.kind === 'grid' || q.answered === 0) continue;
    const best = q.options.reduce((a, b) => (b.n > a.n ? b : a));
    out.push({ value: `${percent(best.n, q.answered)}%`, label: best.label, about: cleanTitle(q.title).title });
  }
  const scales = [...answeredScales(d)].sort((a, b) => scaleStats(b).mean - scaleStats(a).mean);
  const [hi, lo] = [scales[0], scales[scales.length - 1]];
  const tile = (q: SurveyQuestion, label: string) => {
    const x = scaleStats(q);
    return { value: `${x.mean.toFixed(1)} / ${x.max}`, label, about: cleanTitle(q.title).title };
  };
  if (hi && lo && hi !== lo) out.push(tile(hi, t.report.highest), tile(lo, t.report.lowest));
  else if (hi) out.push(tile(hi, t.report.meanLabel));
  for (const g of gridGroups(d)) {
    const top = byMean(g.rows)[0];
    if (top) out.push({ value: `${scaleStats(top).mean.toFixed(1)} / ${scaleStats(top).max}`, label: top.title, about: cleanTitle(g.title).title });
  }
  return out.slice(0, 6);
}

/** Дунджаар нь буурахаар. */
export const byMean = (list: readonly SurveyQuestion[]) => [...list].sort((a, b) => scaleStats(b).mean - scaleStats(a).mean);

const scaleParts = (q: SurveyQuestion) => {
  const { max, mean, share } = scaleStats(q);
  return { q: q.title, m: mean.toFixed(1), max, p: share, hi: max - 1 };
};
export const answeredScales = (d: SurveyDoc) => d.questions.filter((q) => q.kind === 'scale' && q.answered > 0);

/** Тайлагнахад шууд уншиж болох өгүүлбэрүүд. */
export function surveyLines(d: SurveyDoc): string[] {
  const r = t.report;
  if (d.responses === 0) return [r.noResponses];
  const out = [fill(r.lineResponses, { n: d.responses, from: d.first ? isoDay(d.first) : '?', to: d.last ? isoDay(d.last) : '?' })];
  if (d.questions.length === 0) return [...out, fill(r.tooFew, { n: MIN_RESPONSES })];
  for (const q of d.questions) {
    if (q.kind === 'scale' || q.kind === 'grid' || q.answered === 0) continue;
    const best = q.options.reduce((a, b) => (b.n > a.n ? b : a));
    // Асуултаар төгссөн гарчиг: «...бэ? Хамгийн олон нь», бусад нь: «Таны нас: хамгийн олон нь».
    const { title } = cleanTitle(q.title);
    const lead = /[?.!]$/.test(title) ? `${title} ${r.topAfterQuestion}` : `${title}: ${r.topAfterTitle}`;
    out.push(fill(r.lineTop, { lead, a: best.label, n: best.n, p: percent(best.n, q.answered) }));
  }
  const scales = [...answeredScales(d)].sort((a, b) => scaleStats(b).mean - scaleStats(a).mean);
  const [first, last] = [scales[0], scales[scales.length - 1]];
  if (first && last && first !== last) out.push(fill(r.lineHighest, scaleParts(first)), fill(r.lineLowest, scaleParts(last)));
  for (const g of gridGroups(d)) {
    const rows = byMean(g.rows);
    const [a, b] = [rows[0], rows[rows.length - 1]];
    if (!a || !b) continue;
    const x = scaleStats(a);
    const y = scaleStats(b);
    out.push(fill(rows.length > 1 ? r.lineGrid : r.lineGridOne, { q: cleanTitle(g.title).title, a: a.title, m: x.mean.toFixed(1), b: b.title, m2: y.mean.toFixed(1), max: x.max }));
  }
  if (d.responses < 100) out.push(r.lineSmall);
  return out;
}

export function usageLines(x: Record<Metric, number>, from: string, today: string): string[] {
  const r = t.report;
  const out = [fill(r.linePeople, { from: shortDay(from), to: shortDay(today), people: x.people, opens: x.opens })];
  if (x.opens > 0) out.push(fill(r.lineTime, { total: duration(x.seconds), each: duration(x.seconds / x.opens) }));
  out.push(fill(r.lineDone, { moods: x.moods, exercises: x.exercises, tests: x.tests }));
  return out;
}

/** «Тайланг хуулах»: чат, имэйл, слайдад буулгах энгийн бичвэр. */
export function reportText(usage: readonly string[], surveys: readonly SurveyDoc[]): string {
  const r = t.report;
  const block = (title: string, lines: readonly string[]) => [title, ...lines.map((l) => `• ${l}`)].join('\n');
  const parts = [`${block(r.copyTitle, usage)}\n${r.deviceNote}`];
  for (const d of surveys) {
    parts.push(block(d.title, surveyLines(d)));
    const scales = answeredScales(d);
    if (scales.length > 0) parts.push(block(r.scaleTitle, scales.map((q) => fill(r.lineScale, scaleParts(q)))));
    for (const g of gridGroups(d)) parts.push(block(cleanTitle(g.title).title, byMean(g.rows).map((q) => fill(r.lineScale, { ...scaleParts(q), q: `${q.title}:` }))));
  }
  return parts.join('\n\n');
}
