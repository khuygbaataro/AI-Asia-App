// Өдрийн 3 алхам ба дадал (wireframe "Дадлын дүрэм").
// - 3 алхмаас 1-ийг хийвэл тэр өдөр "хийсэн".
// - 04:00 хүртэлх бичлэг өмнөх өдөрт.
// - "Энэ 7 хоногт N/7 өдөр" (Даваа–Ням), "Нийт N өдөр".
// - Оноо хасахгүй: алгассан өдөр юуг ч бууруулахгүй. Дараалсан өдрийн тоо (streak) харуулахгүй.

export const DAY_BOUNDARY_HOUR = 4;

export type StepKind = 'mood' | 'exercise' | 'journal';
export const STEP_ORDER: readonly StepKind[] = ['mood', 'exercise', 'journal'];

export interface Activity {
  kind: StepKind;
  /** ISO огноо, цаг. */
  at: string;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function formatLocal(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Төхөөрөмжийн цагаар өдрийн түлхүүр (YYYY-MM-DD), 04:00-ийн хилтэй. */
export function dayKey(date: Date | string): string {
  const d = new Date(typeof date === 'string' ? date : date.getTime());
  d.setHours(d.getHours() - DAY_BOUNDARY_HOUR);
  return formatLocal(d);
}

/** Түлхүүрийг орон нутгийн үдийн 12 цаг болгож задлана (өдөр тоолоход аюулгүй). */
export function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12, 0, 0, 0);
}

export function addDays(key: string, n: number): string {
  const d = parseDayKey(key);
  d.setDate(d.getDate() + n);
  return formatLocal(d);
}

/** Тухайн өдрийг агуулсан долоо хоногийн 7 түлхүүр, Даваагаас Ням хүртэл. */
export function weekKeys(key: string): string[] {
  const d = parseDayKey(key);
  const mondayOffset = (d.getDay() + 6) % 7;
  const monday = addDays(key, -mondayOffset);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Өдөр бүрт хийсэн алхмууд. */
export function stepsByDay(activities: readonly Activity[]): Map<string, Set<StepKind>> {
  const map = new Map<string, Set<StepKind>>();
  for (const a of activities) {
    const k = dayKey(a.at);
    const set = map.get(k) ?? new Set<StepKind>();
    set.add(a.kind);
    map.set(k, set);
  }
  return map;
}

export function stepsOn(activities: readonly Activity[], key: string): Set<StepKind> {
  return stepsByDay(activities).get(key) ?? new Set<StepKind>();
}

/** 3 алхмаас дор хаяж 1 хийсэн өдрүүд. */
export function doneDays(activities: readonly Activity[]): Set<string> {
  const out = new Set<string>();
  for (const [k, set] of stepsByDay(activities)) if (set.size > 0) out.add(k);
  return out;
}

export interface WeekProgress {
  keys: string[];
  done: boolean[];
  count: number;
  todayIndex: number;
}

export function weekProgress(activities: readonly Activity[], now: Date): WeekProgress {
  const today = dayKey(now);
  const keys = weekKeys(today);
  const days = doneDays(activities);
  const done = keys.map((k) => days.has(k));
  return { keys, done, count: done.filter(Boolean).length, todayIndex: keys.indexOf(today) };
}

/** Нийт хийсэн өдөр. Алгассан өдөр хасагдахгүй, зөвхөн өсөнө. */
export function totalDays(activities: readonly Activity[]): number {
  return doneDays(activities).size;
}
