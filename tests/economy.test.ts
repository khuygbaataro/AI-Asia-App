import { catalog } from '../src/avatar/catalog';
import type { LedgerEntry, StepNumber } from '../src/economy';
import { readText } from './readText';
import {
  ECONOMY,
  ONCE_DAY,
  activeDays,
  balance,
  earnToastKey,
  gemsFromStepsOn,
  planPurchase,
  planStepClaim,
  planTestGrant,
  planWelcome,
  ubDayKey,
} from '../src/economy';

function apply(ledger: LedgerEntry[], add: LedgerEntry[]): LedgerEntry[] {
  return [...ledger, ...add];
}

/** Өдрүүдэд алхмуудыг хийнэ. */
function doDays(days: string[], steps: StepNumber[] = [1]): LedgerEntry[] {
  let l: LedgerEntry[] = [];
  for (const d of days) for (const s of steps) l = apply(l, planStepClaim(l, s, d));
  return l;
}

const day = (n: number) => `2026-12-${String(n).padStart(2, '0')}`;

describe('өдрийн түлхүүр: Улаанбаатар, 04:00 хил', () => {
  it('UTC-ээс УБ руу хөрвүүлнэ', () => {
    expect(ubDayKey('2026-12-10T04:00:00Z')).toBe('2026-12-10'); // УБ 12:00
  });
  it('04:00 хүртэл өмнөх өдөрт', () => {
    expect(ubDayKey('2026-12-10T19:59:00Z')).toBe('2026-12-10'); // УБ 03:59
    expect(ubDayKey('2026-12-10T20:00:00Z')).toBe('2026-12-11'); // УБ 04:00
    expect(ubDayKey('2026-12-11T15:59:00Z')).toBe('2026-12-11'); // УБ 23:59
  });
  it('он дамжина', () => {
    expect(ubDayKey('2026-12-31T20:00:00Z')).toBe('2027-01-01');
  });
});

describe('эхлэл', () => {
  it('120 нэг л удаа', () => {
    let l = apply([], planWelcome([]));
    expect(balance(l)).toBe(120);
    l = apply(l, planWelcome(l));
    expect(balance(l)).toBe(120);
    expect(l[0]).toMatchObject({ kind: 'welcome', ref: 'welcome', day: ONCE_DAY });
  });
});

describe('өдрийн алхам', () => {
  it('алхам бүр 10, гурвуулаа +10, өдөрт ≤ 40', () => {
    let l: LedgerEntry[] = [];
    l = apply(l, planStepClaim(l, 1, day(10)));
    expect(balance(l)).toBe(10);
    l = apply(l, planStepClaim(l, 2, day(10)));
    expect(balance(l)).toBe(20);
    l = apply(l, planStepClaim(l, 3, day(10)));
    expect(balance(l)).toBe(40);
    expect(gemsFromStepsOn(l, day(10))).toBe(ECONOMY.maxDailyFromSteps);
  });
  it('давхар дуудвал юу ч нэмэхгүй (idempotent)', () => {
    let l = doDays([day(10)], [1, 2, 3]);
    for (const s of [1, 2, 3] as StepNumber[]) {
      expect(planStepClaim(l, s, day(10))).toEqual([]);
      l = apply(l, planStepClaim(l, s, day(10)));
    }
    expect(gemsFromStepsOn(l, day(10))).toBe(40);
  });
  it('ref зөвхөн ерөнхий утга', () => {
    const l = doDays([day(1), day(2), day(3)], [1, 2, 3]);
    const allowed = new Set(['step_1', 'step_2', 'step_3', 'bonus_all3', 'total_3', 'total_7', 'total_14']);
    for (const e of l) expect(allowed.has(e.ref)).toBe(true);
  });
  it('алхам хийх дарааллаас хамаарахгүй', () => {
    const a = doDays([day(10)], [3, 1, 2]);
    expect(balance(a)).toBe(40);
  });
});

describe('нийт идэвхтэй өдөр (дараалал биш)', () => {
  it('3/7/14 дэх өдөрт 30/70/100, тус бүр нэг удаа', () => {
    const l = doDays([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map(day));
    const bonuses = l.filter((e) => e.kind === 'total_days');
    expect(bonuses.map((b) => [b.ref, b.amount])).toEqual([
      ['total_3', 30],
      ['total_7', 70],
      ['total_14', 100],
    ]);
    expect(bonuses.every((b) => b.day === ONCE_DAY)).toBe(true);
  });
  it('алгассан өдөр тасалдуулахгүй: зайтай 3 өдөр ч 3 дахь өдөр', () => {
    const l = doDays([day(1), day(5), day(20)]);
    expect(activeDays(l)).toBe(3);
    expect(l.some((e) => e.ref === 'total_3')).toBe(true);
  });
  it('нэг өдрийн олон алхам нэг л өдөр тоологдоно', () => {
    const l = doDays([day(1), day(2)], [1, 2, 3]);
    expect(activeDays(l)).toBe(2);
    expect(l.some((e) => e.kind === 'total_days')).toBe(false);
  });
  it('14 хоногт ~880 (эхлэл + өдөр бүр 3 алхам + шатууд)', () => {
    let l = apply([], planWelcome([]));
    l = [...l, ...doDays(Array.from({ length: 14 }, (_, i) => day(i + 1)), [1, 2, 3])];
    expect(balance(l)).toBe(120 + 14 * 40 + 30 + 70 + 100);
  });
});

describe('хасалт байхгүй', () => {
  it('алгассан өдөр баланс буурахгүй, зөвхөн худалдан авалт хасна', () => {
    const l = doDays([day(1), day(9)]);
    let prev = 0;
    for (let i = 1; i <= l.length; i++) {
      const b = balance(l.slice(0, i));
      expect(b).toBeGreaterThanOrEqual(prev);
      prev = b;
    }
    expect(l.every((e) => e.amount > 0)).toBe(true);
  });
});

describe('худалдан авалт', () => {
  const paid = catalog.items.find((i) => i.price === 60);
  const free = catalog.items.find((i) => i.free);
  if (!paid || !free) throw new Error('catalog');
  const rich: LedgerEntry[] = planWelcome([]);

  it('үнэгээр хасна', () => {
    const p = planPurchase(rich, [], paid, day(10));
    expect(p).toEqual({ ok: true, itemId: paid.id, entries: [{ kind: 'purchase', ref: paid.id, day: day(10), amount: -60 }] });
  });
  it('эрдэнэ хүрэхгүй, аль хэдийн байгаа, байхгүй бараа', () => {
    expect(planPurchase([], [], paid, day(10))).toEqual({ ok: false, error: 'insufficient' });
    expect(planPurchase(rich, [paid.id], paid, day(10))).toEqual({ ok: false, error: 'owned' });
    expect(planPurchase(rich, [], undefined, day(10))).toEqual({ ok: false, error: 'not_found' });
  });
  it('үнэгүй бараа хасалтгүй', () => {
    expect(planPurchase([], [], free, day(10))).toEqual({ ok: true, itemId: free.id, entries: [] });
  });
  it('яг хүрэлцэх эрдэнээр авна, баланс 0-ээс доош орохгүй', () => {
    const l = doDays([day(1)], [1, 2, 3]).concat(doDays([day(2)], [1, 2])); // 40 + 20 = 60
    expect(balance(l)).toBe(60);
    const p = planPurchase(l, [], paid, day(2));
    expect(p.ok).toBe(true);
    if (p.ok) expect(balance([...l, ...p.entries])).toBe(0);
  });
});

describe('туршилтын +200', () => {
  it('өөрийн kind-аар, өдөрт нэг удаа', () => {
    const l = planTestGrant([], day(10));
    expect(l).toEqual([{ kind: 'test_grant', ref: 'test_grant', day: day(10), amount: 200 }]);
    expect(planTestGrant(l, day(10))).toEqual([]);
    expect(planTestGrant(l, day(11))).toHaveLength(1);
  });
});

describe('toast түлхүүр', () => {
  it('avatar.json earnToast-тэй таарна', () => {
    expect(earnToastKey({ kind: 'step', ref: 'step_1' })).toBe('step');
    expect(earnToastKey({ kind: 'all_steps', ref: 'bonus_all3' })).toBe('allThree');
    expect(earnToastKey({ kind: 'total_days', ref: 'total_7' })).toBe('milestone7');
    expect(earnToastKey({ kind: 'purchase', ref: 'x' })).toBeNull();
  });
});

describe('SQL (0001_avatar.sql) ижил дүрэмтэй', () => {
  const sql = readText('supabase/migrations/0001_avatar.sql');
  it('тоо, ref, цагийн бүс', () => {
    expect(sql).toContain("'welcome', 'welcome', amar_private.once_day(), 120");
    expect(sql).toContain("'step_' || claim_step.step::text, d, 10");
    expect(sql).toContain("'all_steps', 'bonus_all3', d, 10");
    expect(sql).toContain('(values (3, 30), (7, 70), (14, 100))');
    expect(sql).toContain("'test_grant', 'test_grant', amar_private.econ_day(), 200");
    expect(sql).toContain("at time zone 'Asia/Ulaanbaatar') - interval '4 hours'");
    expect(sql).toContain(`date '${ONCE_DAY}'`);
    // Сэтгэлзүйн өгөгдлийн хүснэгт, багана байхгүй (тайлбарыг хасаад шалгана).
    const code = sql.replace(/--.*$/gm, '');
    expect(code).not.toMatch(/mood|journal|exercise|sleep|stress|answer/i);
  });
});
