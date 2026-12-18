import { amarSvg, itemSvg } from '../src/amar/compose';
import type { AmarState } from '../src/amar/rules';
import {
  buyItem,
  earnedWater,
  ITEMS,
  MAX_LEVEL,
  newAmar,
  nothingWorn,
  parseAmar,
  slotVisible,
  takeOff,
  waterLeft,
  waterOnce,
  wearItem,
} from '../src/amar/rules';
import { amarText } from '../src/content';
import { memoryStore } from '../src/db/localStorage';
import type { Activity } from '../src/psych/habit';
import { AMAR_STORAGE_KEY, createAmarStore } from '../src/state/amar';

const act = (kind: Activity['kind'], at: string): Activity => ({ kind, at });

function must(r: ReturnType<typeof waterOnce>): AmarState {
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

describe('ус цуглуулах', () => {
  it('мэдрэмж 3, дасгал 5, тэмдэглэл 5, алхам бүр өдөрт нэг удаа', () => {
    const day1 = [act('mood', '2026-12-19T10:00:00'), act('mood', '2026-12-19T12:00:00'), act('exercise', '2026-12-19T12:05:00')];
    expect(earnedWater(day1)).toBe(8);
    expect(earnedWater([...day1, act('journal', '2026-12-19T20:00:00'), act('mood', '2026-12-20T10:00:00')])).toBe(16);
  });
  it('юу ч хийгээгүй бол 0, үлдэгдэл хэзээ ч сөрөг биш', () => {
    expect(earnedWater([])).toBe(0);
    expect(waterLeft({ ...newAmar(), spent: 9 }, 3)).toBe(0);
  });
});

describe('услах', () => {
  it('3 удаа услахад дараагийн шат, дусал бүр 1 ус', () => {
    let s = newAmar();
    s = must(waterOnce(s, 10));
    s = must(waterOnce(s, 10));
    expect([s.level, s.waterings]).toEqual([1, 2]);
    const third = waterOnce(s, 10);
    expect(third.ok && third.leveledUp).toBe(true);
    s = must(third);
    expect([s.level, s.waterings, s.spent]).toEqual([2, 0, 3]);
  });
  it('27 дуслаар 10-р шатанд хүрээд цааш услахгүй, ус ч хасахгүй', () => {
    let s = newAmar();
    for (let i = 0; i < 27; i++) s = must(waterOnce(s, 100));
    expect(s.level).toBe(MAX_LEVEL);
    expect(waterOnce(s, 100)).toEqual({ ok: false, error: 'full' });
  });
  it('ус байхгүй бол услахгүй', () => {
    expect(waterOnce(newAmar(), 0)).toEqual({ ok: false, error: 'noWater' });
  });
});

describe('хэрэгсэл', () => {
  const at = (level: number): AmarState => ({ ...newAmar(), level });
  it('авахад ус хасагдаж, шууд өмсөнө; нэг байрлалд нэг хэрэгсэл', () => {
    let s = must(buyItem(at(5), 100, 'straw'));
    expect([s.spent, s.worn.hat]).toEqual([12, 'straw']);
    s = must(buyItem(s, 100, 'crown'));
    expect([s.spent, s.worn.hat, s.owned]).toEqual([32, 'crown', ['straw', 'crown']]);
    s = must(wearItem(s, 'straw'));
    expect([s.spent, s.worn.hat]).toEqual([32, 'straw']);
    expect(takeOff(s, 'hat').worn.hat).toBeNull();
  });
  it('дутуу ус, давхар авалт, аваагүйг өмсөх, танихгүй зүйлийг зөвшөөрөхгүй', () => {
    expect(buyItem(at(5), 11, 'straw')).toEqual({ ok: false, error: 'noWater' });
    const owned = must(buyItem(at(5), 12, 'straw'));
    expect(buyItem(owned, 100, 'straw')).toEqual({ ok: false, error: 'owned' });
    expect(wearItem(at(5), 'crown')).toEqual({ ok: false, error: 'notOwned' });
    expect(buyItem(at(5), 100, 'x')).toEqual({ ok: false, error: 'unknown' });
  });
  it('үр юу ч өмсөхгүй; хүзүүний хэрэгсэл 2–8-р шатанд', () => {
    expect(buyItem(at(1), 100, 'straw')).toEqual({ ok: false, error: 'hidden' });
    expect([1, 2, 8, 9, 10].map((n) => slotVisible('neck', n))).toEqual([false, true, true, false, false]);
    expect([1, 2, 10].map((n) => slotVisible('hat', n))).toEqual([false, true, true]);
  });
});

describe('хадгалалт', () => {
  it('хадгалаад дахин уншихад ижил', () => {
    const kv = memoryStore();
    const a = createAmarStore(kv);
    for (let i = 0; i < 4; i++) a.getState().water(50);
    a.getState().buy(50, 'round');
    expect(createAmarStore(kv).getState().amar).toEqual(a.getState().amar);
    a.getState().reset();
    expect(kv.getItem(AMAR_STORAGE_KEY)).toBeNull();
    expect(a.getState().amar).toEqual(newAmar());
  });
  it('эвдэрсэн өгөгдлийг аюулгүй уншина', () => {
    for (const raw of [null, '', '{', 'null', '[]', '{"version":9}']) expect(parseAmar(raw)).toEqual(newAmar());
    const s = parseAmar(JSON.stringify({ version: 1, level: 99, waterings: -1, spent: 'x', owned: ['straw', 'hack'], worn: { hat: 'crown', eyes: 'straw' } }));
    expect(s).toEqual({ version: 1, level: 1, waterings: 0, spent: 0, owned: ['straw'], worn: nothingWorn() });
  });
});

describe('зураг', () => {
  const worn = { hat: 'straw', neck: 'scarf', eyes: 'round', fx: 'hearts' } as const;
  it('10 шат, 10 хэрэгсэл текст, зурагтай', () => {
    expect(amarText.stages).toHaveLength(MAX_LEVEL);
    expect(ITEMS).toHaveLength(10);
    for (const i of ITEMS) expect(itemSvg(i.id, 'u')).toMatch(/^<svg[^>]+viewBox="[-\d. ]+"/);
  });
  it.each(Array.from({ length: MAX_LEVEL }, (_, i) => i + 1))('%i-р шат: gradient бүр тодорхойлогдсон, id давтагдахгүй', (level) => {
    const xml = amarSvg({ level, worn, uid: 'u1' });
    const ids = [...xml.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of xml.matchAll(/url\(#([^)]+)\)/g)) expect(ids).toContain(m[1]);
  });
  it('үр хэрэгсэлгүй, унтсан хэвээр; 2–10-р шат баяртай төрхтэй', () => {
    expect(amarSvg({ level: 1, worn, uid: 'u' })).toBe(amarSvg({ level: 1, uid: 'u' }));
    expect(amarSvg({ level: 1, happy: true, uid: 'u' })).toBe(amarSvg({ level: 1, uid: 'u' }));
    for (let n = 2; n <= MAX_LEVEL; n++) expect(amarSvg({ level: n, happy: true, uid: 'u' })).toContain('M186 282q14 22 28 0Z');
  });
  it('хүзүүний хэрэгсэл модонд зурагдахгүй', () => {
    const scarf = { ...nothingWorn(), neck: 'scarf' as const };
    expect(amarSvg({ level: 9, worn: scarf, uid: 'u' })).toBe(amarSvg({ level: 9, uid: 'u' }));
    expect(amarSvg({ level: 8, worn: scarf, uid: 'u' })).not.toBe(amarSvg({ level: 8, uid: 'u' }));
  });
});
