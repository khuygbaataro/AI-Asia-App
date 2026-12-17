// "Миний өсөлт": цаг хугацаанд өөрчлөлтийг харуулах цэвэр функцүүд. Бүх өгөгдөл утсан дээр.
// Оноо тооцохгүй (оноо scoring-аас ирсэн TestRecord.result-д байгаа), зөвхөн унших, бүлэглэх.
// Дүгнэлт, онош, шийтгэл байхгүй: тоо ба өөрчлөлтийг л харуулна.

import type { ExerciseSession, MoodEntry, TestRecord } from '../db/types';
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
  /** Өмнө, дараа хоёуланг нь үнэлсэн дасгалын тоо. */
  rated: number;
  avgBefore: number | null;
  avgAfter: number | null;
  /** before - after. Эерэг = эрч суларсан. */
  avgChange: number | null;
  /** Хэдэн удаа эрч суларсан / өөрчлөгдөөгүй / ихэссэн. */
  lower: number;
  same: number;
  higher: number;
  completed: number;
  helpedYes: number;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

export function exerciseImpact(sessions: readonly ExerciseSession[], keys: readonly string[]): ExerciseImpact {
  const set = new Set(keys);
  const inRange = sessions.filter((s) => s.completedAt !== null && set.has(dayKey(s.completedAt)));
  const rated = inRange.filter((s) => s.before !== null && s.after !== null);
  const sum = (f: (s: ExerciseSession) => number): number => rated.reduce((a, s) => a + f(s), 0);
  const n = rated.length;
  return {
    rated: n,
    avgBefore: n ? round1(sum((s) => s.before ?? 0) / n) : null,
    avgAfter: n ? round1(sum((s) => s.after ?? 0) / n) : null,
    avgChange: n ? round1(sum((s) => (s.before ?? 0) - (s.after ?? 0)) / n) : null,
    lower: rated.filter((s) => (s.after ?? 0) < (s.before ?? 0)).length,
    same: rated.filter((s) => s.after === s.before).length,
    higher: rated.filter((s) => (s.after ?? 0) > (s.before ?? 0)).length,
    completed: inRange.length,
    helpedYes: inRange.filter((s) => s.helped === true).length,
  };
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
    max: TEST_MAX[testId] ?? Math.max(10, ...points.map((p) => p.value)),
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
