// Долоо хоногийн тойм (06): өдөр бүрийн мэдрэмж, стресс, дундаж нойр, стресс.

import { dayKey, weekKeys } from './habit';

export interface MoodPoint {
  at: string;
  moodId: string;
  sleep: string | null;
  stress: number | null;
}

export interface DaySummary {
  key: string;
  moodId: string | null;
  stress: number | null;
}

export interface WeekSummary {
  days: DaySummary[];
  avgSleepHours: number | null;
  avgStress: number | null;
  entries: number;
}

function avg(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
}

/**
 * @param sleepHours нойрны сонголтын түлхүүр → цаг (content/draft/ui.json mood.sleepOptions)
 */
export function weekSummary(
  moods: readonly MoodPoint[],
  now: Date,
  sleepHours: Record<string, number>,
): WeekSummary {
  const keys = weekKeys(dayKey(now));
  const inWeek = moods.filter((m) => keys.includes(dayKey(m.at)));
  const days = keys.map((key) => {
    const ofDay = inWeek
      .filter((m) => dayKey(m.at) === key)
      .sort((a, b) => (a.at < b.at ? -1 : 1));
    const last = ofDay[ofDay.length - 1];
    const stresses = ofDay.map((m) => m.stress).filter((s): s is number => s !== null);
    return { key, moodId: last?.moodId ?? null, stress: avg(stresses) };
  });
  const sleeps = inWeek
    .map((m) => (m.sleep ? sleepHours[m.sleep] : undefined))
    .filter((h): h is number => h !== undefined);
  const stresses = inWeek.map((m) => m.stress).filter((s): s is number => s !== null);
  return { days, avgSleepHours: avg(sleeps), avgStress: avg(stresses), entries: inWeek.length };
}
