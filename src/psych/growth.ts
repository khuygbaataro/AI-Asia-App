// "Миний өсөлт": цаг хугацаанд өөрчлөлтийг харуулах цэвэр функцүүд. Бүх өгөгдөл утсан дээр.
// Оноо тооцохгүй (оноо scoring-аас ирсэн TestRecord.result-д байгаа), зөвхөн унших, бүлэглэх.
// Дүгнэлт, онош, шийтгэл байхгүй: тоо ба өөрчлөлтийг л харуулна.

import type { ExerciseSession, MoodEntry, TestRecord } from '../db/types';
import { getTest } from '../content';
import { displayMin, displayScore } from './display';
import { addDays, dayKey } from './habit';

/** Сүүлийн n өдрийн түлхүүр (хуучнаас шинэ рүү), өнөөдрийг оролцуулна. */
export function lastDays(now: Date, n: number): string[] {
  const today = dayKey(now);
  return Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)));
}

export interface DayStress {
  key: string;
  /** null = тэр өдөр тэмдэглээгүй (хоосон цэг, "алдсан" биш). */
  value: number | null;
}

export function stressSeries(moods: readonly MoodEntry[], keys: readonly string[]): DayStress[] {
  return keys.map((key) => {
    const vals = moods
      .filter((m) => m.stress !== null && dayKey(m.at) === key)
      .map((m) => m.stress as number);
    const value = vals.length === 0 ? null : Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
    return { key, value };
  });
}

export interface ExerciseImpact {
  completed: number;
  /** «Энэ дасгал тусалсан уу?» 1–5 үнэлсэн дасгалын тоо, дундаж. */
  scored: number;
  avgHelp: number | null;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

export function exerciseImpact(sessions: readonly ExerciseSession[], keys: readonly string[]): ExerciseImpact {
  const set = new Set(keys);
  const inRange = sessions.filter((s) => s.completedAt !== null && set.has(dayKey(s.completedAt)));
  const scores = inRange.map((s) => s.helpScore).filter((x): x is number => typeof x === 'number');
  return {
    completed: inRange.length,
    scored: scores.length,
    avgHelp: scores.length ? round1(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
  };
}

/** Хугацааны товч өгүүлбэр (AI биш, тогтмол дүрэм). */
export function summaryLine(
  days: number,
  entries: number,
  t: { summary: string; summaryEmpty: string; summaryNoMood: string },
): string {
  if (days === 0) return t.summaryEmpty;
  // Мэдрэмж тэмдэглээгүй ч дасгал/тэмдэглэл хийсэн өдөр байвал "0 удаа" гэж бичихгүй.
  if (entries === 0) return t.summaryNoMood.replace('{days}', String(days));
  return t.summary.replace('{days}', String(days)).replace('{entries}', String(entries));
}

export interface MoodCount {
  moodId: string;
  count: number;
}

/** Хамгийн олон тэмдэглэсэн мэдрэмжүүд (буурах дарааллаар). */
export function moodCounts(moods: readonly MoodEntry[], keys: readonly string[]): MoodCount[] {
  const set = new Set(keys);
  const map = new Map<string, number>();
  for (const m of moods) if (set.has(dayKey(m.at))) map.set(m.moodId, (map.get(m.moodId) ?? 0) + 1);
  return [...map.entries()].map(([moodId, count]) => ({ moodId, count })).sort((a, b) => b.count - a.count);
}

// ---------- Тестийн түүх ----------

/** Тест бүрийн оноо хамгийн ихдээ хэд байх вэ (tests.json-ийн хуваарь, зөвхөн графикийн тэнхлэгт). */
export const TEST_MAX: Record<string, number> = { dass21: 42, gad7: 21, cbi: 100, rosenberg: 40 };

export interface SeriesPoint {
  /** ms */
  at: number;
  value: number;
  recordId: string;
}

export interface TestSeries {
  key: string;
  min: number;
  max: number;
  points: SeriesPoint[];
}

/** Нэг тестийн бүх удаагийн хариултаас график зурах цуваанууд (дэд хэмжүүр тус бүр). Хуучнаас шинэ рүү. */
export function testSeries(records: readonly TestRecord[], testId: string): TestSeries[] {
  const mine = records.filter((r) => r.testId === testId).sort((a, b) => (a.at < b.at ? -1 : 1));
  const byKey = new Map<string, SeriesPoint[]>();
  for (const r of mine) {
    const res = r.result;
    const entries: [string, number][] =
      res.kind === 'dass'
        ? Object.entries(res.subscales).map(([k, v]) => [k, v.score])
        : res.kind === 'sections'
          ? Object.entries(res.sections).map(([k, v]) => [k, v.score])
          : [['total', displayScore(testId, res.total.score)]];
    for (const [key, value] of entries) {
      const list = byKey.get(key) ?? [];
      list.push({ at: new Date(r.at).getTime(), value, recordId: r.id });
      byKey.set(key, list);
    }
  }
  return [...byKey.entries()].map(([key, points]) => ({
    key,
    min: displayMin(testId),
    max: TEST_MAX[testId] ?? getTest(testId)?.custom?.levels.at(-1)?.max ?? Math.max(10, ...points.map((p) => p.value)),
    points,
  }));
}

/** Хамгийн сүүлийн хариулт. */
export function latestRecord(records: readonly TestRecord[], testId: string): TestRecord | undefined {
  return records.filter((r) => r.testId === testId).sort((a, b) => (a.at < b.at ? 1 : -1))[0];
}

/** "12/13" хэлбэрийн богино огноо (график, жагсаалтад). */
export function shortDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
