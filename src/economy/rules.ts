// Эрдэнийн дүрэм (цэвэр функц, тесттэй). Supabase-ийн SQL (supabase/migrations/0001_avatar.sql) яг ижил дүрмийг хэрэгжүүлнэ.
// - Эхлэл 120. Өдрийн алхам бүр 10, гурвуулаа +10 (өдөрт ≤ 40).
// - Нийт идэвхтэй 3/7/14 дахь өдөрт 30/70/100, тус бүр нэг л удаа. Дараалал биш: "тасарсан" төлөв байхгүй.
// - Хасалт зөвхөн худалдан авалт. Алгассан өдөр юу ч хасахгүй.
// - Алхмын агуулгаас хамаарахгүй (ямар ч мэдрэмж, "мэдэхгүй" ч, тэмдэглэлийн урт, өмнө/дараах үнэлгээ хамаагүй).
//   Тест хэзээ ч алхам биш, эрдэнэ өгөхгүй.
// - ref зөвхөн ерөнхий утга: step_1..3, welcome, bonus_all3, total_3|7|14, test_grant, барааны id. Mood/тэмдэглэл/дасгалын id хэзээ ч биш.
// - Өдөр: Улаанбаатарын цаг (UTC+8, зуны цаггүй), 04:00-ийн хилтэй (src/psych/habit.ts-тэй ижил).
// - Давхардахгүй: (хэрэглэгч, kind, ref, day) нэг л удаа.

import type { CatalogItem } from '../avatar/types';

export const ECONOMY = {
  welcome: 120,
  perStep: 10,
  allStepsBonus: 10,
  maxDailyFromSteps: 40,
  totalDayBonuses: [
    { days: 3, gems: 30 },
    { days: 7, gems: 70 },
    { days: 14, gems: 100 },
  ],
  testGrant: 200,
  /** Улаанбаатар: UTC+8, 2017 оноос зуны цаг байхгүй. */
  utcOffsetHours: 8,
  dayBoundaryHour: 4,
} as const;

/** Өдрийн 3 алхам: 1 = мэдрэмж, 2 = дасгал, 3 = тэмдэглэл (src/psych/habit.ts STEP_ORDER). */
export type StepNumber = 1 | 2 | 3;
export const STEP_NUMBERS: readonly StepNumber[] = [1, 2, 3];

export function isStepNumber(n: unknown): n is StepNumber {
  return n === 1 || n === 2 || n === 3;
}

export type LedgerKind = 'welcome' | 'step' | 'all_steps' | 'total_days' | 'purchase' | 'test_grant';

export interface LedgerEntry {
  kind: LedgerKind;
  /** welcome: 'welcome', step: 'step_1|2|3', all_steps: 'bonus_all3', total_days: 'total_3|7|14', purchase: барааны id, test_grant: 'test_grant'. */
  ref: string;
  /** YYYY-MM-DD, ubDayKey. */
  day: string;
  amount: number;
}

/** Нэг л удаа олгох эрдэнийн (welcome, total_days) тогтмол өдөр (unique түлхүүрт). */
export const ONCE_DAY = '1970-01-01';

export function stepRef(step: StepNumber): string {
  return `step_${step}`;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Улаанбаатарын цагаар, 04:00-ийн хилтэй өдрийн түлхүүр. Төхөөрөмжийн цагийн бүсээс хамаарахгүй. */
export function ubDayKey(date: Date | string): string {
  const ms = new Date(date).getTime() + (ECONOMY.utcOffsetHours - ECONOMY.dayBoundaryHour) * 3_600_000;
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function entryKey(e: Pick<LedgerEntry, 'kind' | 'ref' | 'day'>): string {
  return `${e.kind}|${e.ref}|${e.day}`;
}

export function balance(ledger: readonly LedgerEntry[]): number {
  return ledger.reduce((sum, e) => sum + e.amount, 0);
}

function has(ledger: readonly LedgerEntry[], e: Pick<LedgerEntry, 'kind' | 'ref' | 'day'>): boolean {
  const k = entryKey(e);
  return ledger.some((x) => entryKey(x) === k);
}

/** Алхам хийсэн нийт өдрийн тоо (дараалал хамаагүй, алгассан өдөр юуг ч бууруулахгүй). */
export function activeDays(ledger: readonly LedgerEntry[]): number {
  return new Set(ledger.filter((e) => e.kind === 'step').map((e) => e.day)).size;
}

export function planWelcome(ledger: readonly LedgerEntry[]): LedgerEntry[] {
  const e: LedgerEntry = { kind: 'welcome', ref: 'welcome', day: ONCE_DAY, amount: ECONOMY.welcome };
  return has(ledger, e) ? [] : [e];
}

/**
 * Алхам дуусахад нэмэх бичлэгүүд. Аль хэдийн авсан бол хоосон.
 * Зөвхөн алхмын дугаар хэрэгтэй: mood, тэмдэглэлийн агуулга энд огт орохгүй.
 */
export function planStepClaim(ledger: readonly LedgerEntry[], step: StepNumber, day: string): LedgerEntry[] {
  const stepEntry: LedgerEntry = { kind: 'step', ref: stepRef(step), day, amount: ECONOMY.perStep };
  if (has(ledger, stepEntry)) return [];

  const out: LedgerEntry[] = [stepEntry];
  const after = [...ledger, stepEntry];
  const stepsToday = new Set(after.filter((e) => e.kind === 'step' && e.day === day).map((e) => e.ref));

  if (stepsToday.size === STEP_NUMBERS.length) {
    const bonus: LedgerEntry = { kind: 'all_steps', ref: 'bonus_all3', day, amount: ECONOMY.allStepsBonus };
    if (!has(ledger, bonus)) out.push(bonus);
  }

  // Шинэ идэвхтэй өдөр (өдрийн анхны алхам) л нийт өдрийг нэмэгдүүлнэ. Хүрсэн, аваагүй шат бүрийг нэг удаа олгоно.
  if (stepsToday.size === 1) {
    const n = activeDays(after);
    for (const b of ECONOMY.totalDayBonuses) {
      if (n < b.days) continue;
      const m: LedgerEntry = { kind: 'total_days', ref: `total_${b.days}`, day: ONCE_DAY, amount: b.gems };
      if (!has(ledger, m)) out.push(m);
    }
  }
  return out;
}

/** Туршилтын +200 (өдөрт 1 удаа). Зөвхөн туршилтын горимд дуудна (isTestMode, SQL app_config.test_mode). */
export function planTestGrant(ledger: readonly LedgerEntry[], day: string): LedgerEntry[] {
  const e: LedgerEntry = { kind: 'test_grant', ref: 'test_grant', day, amount: ECONOMY.testGrant };
  return has(ledger, e) ? [] : [e];
}

export type PurchaseError = 'not_found' | 'owned' | 'insufficient';

export type PurchasePlan =
  | { ok: true; entries: LedgerEntry[]; itemId: string }
  | { ok: false; error: PurchaseError };

/** Худалдан авалт: цорын ганц хасалт. Үнэгүй бараанд ledger бичлэг үүсэхгүй. */
export function planPurchase(
  ledger: readonly LedgerEntry[],
  owned: readonly string[],
  item: CatalogItem | undefined,
  day: string,
): PurchasePlan {
  if (!item) return { ok: false, error: 'not_found' };
  if (owned.includes(item.id)) return { ok: false, error: 'owned' };
  if (item.free || item.price === 0) return { ok: true, entries: [], itemId: item.id };
  if (balance(ledger) < item.price) return { ok: false, error: 'insufficient' };
  return { ok: true, entries: [{ kind: 'purchase', ref: item.id, day, amount: -item.price }], itemId: item.id };
}

/** Тухайн өдөр алхмаас авсан эрдэнэ (≤ maxDailyFromSteps). */
export function gemsFromStepsOn(ledger: readonly LedgerEntry[], day: string): number {
  return ledger
    .filter((e) => (e.kind === 'step' || e.kind === 'all_steps') && e.day === day)
    .reduce((s, e) => s + e.amount, 0);
}

/** avatar.json `earnToast`-ийн түлхүүр. Frontend энэ түлхүүрээр текст уншина. */
export type EarnToastKey = 'step' | 'allThree' | 'milestone3' | 'milestone7' | 'milestone14';

export function earnToastKey(e: Pick<LedgerEntry, 'kind' | 'ref'>): EarnToastKey | null {
  if (e.kind === 'step') return 'step';
  if (e.kind === 'all_steps') return 'allThree';
  if (e.kind === 'total_days') {
    if (e.ref === 'total_3') return 'milestone3';
    if (e.ref === 'total_7') return 'milestone7';
    if (e.ref === 'total_14') return 'milestone14';
  }
  return null;
}
