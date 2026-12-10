import { getTest } from '../src/content';
import { questionsOf } from '../_review/src/psych/scoring';
import type { TestDef } from '../_review/src/psych/scoring';

export function test_(id: string): TestDef {
  const t = getTest(id);
  if (!t) throw new Error(`no test ${id}`);
  return t;
}

/** Бүх асуултад ижил утга. */
export function fill(t: TestDef, v: number): number[] {
  return questionsOf(t).map(() => v);
}

/** 1-ээс эхэлсэн дугаараар зарим асуултын утгыг солино (хэсэггүй тест). */
export function withItems(t: TestDef, base: number, items: Record<number, number>): number[] {
  return questionsOf(t).map((q) => items[q.number] ?? base);
}
