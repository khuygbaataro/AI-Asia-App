import { bandFor, questionsOf, scoreTest } from '../_review/src/psych/scoring';
import type { Band, DassResult, SectionsResult, TotalResult } from '../_review/src/psych/scoring';
import { enabledTests, getTest } from '../src/content';
import { fill, test_, withItems } from './helpers';

const dass = test_('dass21');
const gad = test_('gad7');
const cbi = test_('cbi');
const ros = test_('rosenberg');

function dassWith(subscale: string, raw: number): number[] {
  // тухайн дэд хэмжүүрийн асуултуудад нийлбэр нь raw болох утгууд, бусад нь 0
  const items = dass.scoring.subscales?.[subscale] ?? [];
  const values: Record<number, number> = {};
  let left = raw;
  for (const n of items) {
    const v = Math.min(3, left);
    values[n] = v;
    left -= v;
  }
  return withItems(dass, 0, values);
}

describe('тестийн жагсаалт', () => {
  it('DASS-21, GAD-7, CBI, Розенберг идэвхтэй, PSS-10 нуугдсан', () => {
    expect(enabledTests().map((t) => t.id)).toEqual(['dass21', 'gad7', 'cbi', 'rosenberg']);
  });
  it('PSS-10-ийн оноо тооцохгүй', () => {
    const pss = getTest('pss10');
    expect(pss?.enabled).toBe(false);
    expect(() => scoreTest(pss as NonNullable<typeof pss>, fill(pss as NonNullable<typeof pss>, 0))).toThrow();
  });
  it('асуултын тоо', () => {
    expect(questionsOf(dass)).toHaveLength(21);
    expect(questionsOf(gad)).toHaveLength(7);
    expect(questionsOf(cbi)).toHaveLength(12);
    expect(questionsOf(ros)).toHaveLength(10);
  });
});

describe('bandFor', () => {
  const bands: Band[] = [
    [0, 49, 'бага'],
    [50, 74, 'дунд'],
    [75, 100, 'өндөр'],
  ];
  it('хил дээр', () => {
    expect(bandFor(0, bands).band).toBe('бага');
    expect(bandFor(49, bands).band).toBe('бага');
    expect(bandFor(49.5, bands).band).toBe('бага');
    expect(bandFor(50, bands).band).toBe('дунд');
    expect(bandFor(74.9, bands).band).toBe('дунд');
    expect(bandFor(75, bands).band).toBe('өндөр');
    expect(bandFor(100, bands).band).toBe('өндөр');
  });
  it('хязгаараас гадуур бол алдаа', () => {
    expect(() => bandFor(-1, bands)).toThrow();
    expect(() => bandFor(101, bands)).toThrow();
  });
});

describe('DASS-21: дэд хэмжүүрийн нийлбэр × 2', () => {
  it('бүгд 0 → бүгд хэвийн', () => {
    const r = scoreTest(dass, fill(dass, 0)) as DassResult;
    expect(r.kind).toBe('dass');
    for (const s of Object.values(r.subscales)) {
      expect(s.score).toBe(0);
      expect(s.band).toBe('хэвийн');
    }
  });
  it('бүгд 3 → 42, маш хүнд', () => {
    const r = scoreTest(dass, fill(dass, 3)) as DassResult;
    for (const s of Object.values(r.subscales)) {
      expect(s.raw).toBe(21);
      expect(s.score).toBe(42);
      expect(s.band).toBe('маш хүнд');
    }
  });
  it.each([
    ['gutral', 4, 8, 'хэвийн'],
    ['gutral', 5, 10, 'бага'],
    ['gutral', 6, 12, 'бага'],
    ['gutral', 7, 14, 'дунд'],
    ['gutral', 10, 20, 'дунд'],
    ['gutral', 11, 22, 'хүнд'],
    ['gutral', 13, 26, 'хүнд'],
    ['gutral', 14, 28, 'маш хүнд'],
    ['tugshuur', 3, 6, 'хэвийн'],
    ['tugshuur', 4, 8, 'бага'],
    ['tugshuur', 5, 10, 'дунд'],
    ['tugshuur', 7, 14, 'дунд'],
    ['tugshuur', 8, 16, 'хүнд'],
    ['tugshuur', 9, 18, 'хүнд'],
    ['tugshuur', 10, 20, 'маш хүнд'],
    ['stress', 7, 14, 'хэвийн'],
    ['stress', 8, 16, 'бага'],
    ['stress', 9, 18, 'бага'],
    ['stress', 10, 20, 'дунд'],
    ['stress', 12, 24, 'дунд'],
    ['stress', 13, 26, 'хүнд'],
    ['stress', 16, 32, 'хүнд'],
    ['stress', 17, 34, 'маш хүнд'],
  ])('%s raw %i → %i, %s', (sub, raw, score, band) => {
    const r = scoreTest(dass, dassWith(sub, raw)) as DassResult;
    expect(r.subscales[sub]?.raw).toBe(raw);
    expect(r.subscales[sub]?.score).toBe(score);
    expect(r.subscales[sub]?.band).toBe(band);
  });
  it('дэд хэмжүүрийн асуултууд давхцахгүй, 21-ийг бүрэн хамарна', () => {
    const all = Object.values(dass.scoring.subscales ?? {}).flat().sort((a, b) => a - b);
    expect(all).toEqual(Array.from({ length: 21 }, (_, i) => i + 1));
  });
});

describe('GAD-7: нийлбэр 0–21', () => {
  it.each([
    [0, 'хамгийн бага'],
    [4, 'хамгийн бага'],
    [5, 'бага зэрэг'],
    [9, 'бага зэрэг'],
    [10, 'дунд зэрэг'],
    [14, 'дунд зэрэг'],
    [15, 'хүнд'],
    [21, 'хүнд'],
  ])('%i → %s', (total, band) => {
    const values: number[] = [];
    let left = total;
    for (let i = 0; i < 7; i += 1) {
      const v = Math.min(3, left);
      values.push(v);
      left -= v;
    }
    const r = scoreTest(gad, values) as TotalResult;
    expect(r.total.score).toBe(total);
    expect(r.total.band).toBe(band);
  });
});

describe('CBI: хэсэг бүрийн дундаж 0–100, ажлын 7-р асуулт эргэнэ', () => {
  const qs = questionsOf(cbi);
  const build = (huviin: number[], ajil: number[]) => qs.map((q) => (q.section === 'huviin' ? huviin[q.number - 1] : ajil[q.number - 1]) ?? 0);

  it('бүгд "Байнга" → хувийн 100, ажлын (600+0)/7', () => {
    const r = scoreTest(cbi, fill(cbi, 100)) as SectionsResult;
    expect(r.sections.huviin?.score).toBe(100);
    expect(r.sections.huviin?.band).toBe('өндөр');
    expect(r.sections.ajil?.score).toBeCloseTo(600 / 7, 5);
    expect(r.sections.ajil?.band).toBe('өндөр');
  });
  it('бүгд "Хэзээ ч үгүй" → хувийн 0, ажлын 100/7 (7-р асуулт эргэсэн)', () => {
    const r = scoreTest(cbi, fill(cbi, 0)) as SectionsResult;
    expect(r.sections.huviin?.score).toBe(0);
    expect(r.sections.ajil?.score).toBeCloseTo(100 / 7, 5);
    expect(r.sections.ajil?.band).toBe('бага');
  });
  it('хувийн хэсгийн хил 45/50/70/75', () => {
    const ajil = [0, 0, 0, 0, 0, 0, 100];
    const at = (h: number[]) => (scoreTest(cbi, build(h, ajil)) as SectionsResult).sections.huviin;
    expect(at([50, 50, 50, 50, 25])).toMatchObject({ score: 45, band: 'бага' });
    expect(at([50, 50, 50, 50, 50])).toMatchObject({ score: 50, band: 'дунд' });
    expect(at([75, 75, 75, 75, 50])).toMatchObject({ score: 70, band: 'дунд' });
    expect(at([75, 75, 75, 75, 75])).toMatchObject({ score: 75, band: 'өндөр' });
  });
});

describe('Розенберг: нийлбэр 0–30, 2,5,6,8,9 эргэнэ', () => {
  const positive = [1, 3, 4, 7, 10];
  const reverse = [2, 5, 6, 8, 9];
  const make = (pos: number, rev: number) =>
    withItems(ros, 0, Object.fromEntries([...positive.map((n) => [n, pos]), ...reverse.map((n) => [n, rev])]));

  it('эерэгт 3, сөрөгт 0 → 30 өндөр', () => {
    expect((scoreTest(ros, make(3, 0)) as TotalResult).total).toMatchObject({ score: 30, band: 'өндөр' });
  });
  it('эерэгт 0, сөрөгт 3 → 0 бага', () => {
    expect((scoreTest(ros, make(0, 3)) as TotalResult).total).toMatchObject({ score: 0, band: 'бага' });
  });
  it('бүгд "Бүрэн санал нийлж байна" → 15 хэвийн', () => {
    expect((scoreTest(ros, fill(ros, 3)) as TotalResult).total).toMatchObject({ score: 15, band: 'хэвийн' });
  });
  it('хил 14/15, 25/26', () => {
    const at = (vals: Record<number, number>) => (scoreTest(ros, withItems(ros, 0, vals)) as TotalResult).total;
    // эерэг асуултууд + эргэсэн асуултын 3 (=0) → эерэгийн нийлбэр + 5×3
    // бүгд 0: эерэг 0, эргэсэн 5×3=15 → 15
    expect(at({})).toMatchObject({ score: 15, band: 'хэвийн' });
    expect(at({ 2: 1 })).toMatchObject({ score: 14, band: 'бага' });
    expect(at({ 1: 3, 3: 3, 4: 3, 7: 1 })).toMatchObject({ score: 25, band: 'хэвийн' });
    expect(at({ 1: 3, 3: 3, 4: 3, 7: 2 })).toMatchObject({ score: 26, band: 'өндөр' });
  });
});

describe('буруу хариулт', () => {
  it('тоо дутуу бол алдаа', () => {
    expect(() => scoreTest(gad, [0, 0, 0])).toThrow();
  });
  it('байхгүй сонголтын утга бол алдаа', () => {
    expect(() => scoreTest(gad, [0, 0, 0, 0, 0, 0, 4])).toThrow();
    expect(() => scoreTest(cbi, fill(cbi, 10))).toThrow();
  });
});
