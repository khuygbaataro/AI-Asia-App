import type { DassResult, SectionsResult, TotalResult } from '../_review/src/psych/scoring/types';
import { getTest, resultsFile } from '../src/content';
import {
  cbiSectionView,
  compareLines,
  dassLevel,
  gad7View,
  gaugesFor,
  howScoredTexts,
  levelForScore,
  pendingSections,
  rosenbergView,
  stepsFor,
  topLevel,
} from '../src/psych/resultText';

describe('GAD-7: оноо → түвшин (хил бүр)', () => {
  it.each([
    [0, 'Маш бага', 'low'],
    [4, 'Маш бага', 'low'],
    [5, 'Хөнгөн', 'low'],
    [9, 'Хөнгөн', 'low'],
    [10, 'Дунд', 'mid'],
    [14, 'Дунд', 'mid'],
    [15, 'Хүнд', 'high'],
    [21, 'Хүнд', 'high'],
  ] as const)('%i → %s', (score, label, level) => {
    const v = gad7View(score);
    expect(v.levelLabel).toBe(label);
    expect(v.level).toBe(level);
    expect(v.scoreText).toBe(`${score} / 21`);
  });
});

describe('Розенберг: оноо → түвшин (хил бүр)', () => {
  it.each([
    [0, 'low'],
    [14, 'low'],
    [15, 'mid'],
    [25, 'mid'],
    [26, 'high'],
    [30, 'high'],
  ] as const)('%i → %s', (score, level) => {
    expect(rosenbergView(score).level).toBe(level);
  });
  it('бичвэр үг үсгээр', () => {
    expect(rosenbergView(20).text).toBe(resultsFile.rosenberg.levels[1]?.text);
  });
});

describe('CBI: хэсэг бүр 0–24 / 25–49 / 50–100', () => {
  it.each([
    [0, 'low', 'Бага'],
    [24, 'low', 'Бага'],
    [24.5, 'low', 'Бага'],
    [25, 'mid', 'Дунд'],
    [49, 'mid', 'Дунд'],
    [49.9, 'mid', 'Дунд'],
    [50, 'high', 'Өндөр'],
    [100, 'high', 'Өндөр'],
  ] as const)('%d → %s', (score, level, label) => {
    const v = cbiSectionView('huviin', score);
    expect(v.level).toBe(level);
    expect(v.levelLabel).toBe(label);
  });
  it('хэсэг бүр тусдаа заагуур', () => {
    const r: SectionsResult = {
      kind: 'sections',
      testId: 'cbi',
      sections: {
        huviin: { score: 10, band: 'бага', bandIndex: 0 },
        ajil: { score: 60, band: 'өндөр', bandIndex: 2 },
      },
    };
    const g = gaugesFor(r);
    expect(g.map((x) => [x.key, x.level, x.scoreText])).toEqual([
      ['huviin', 'low', '10 / 100'],
      ['ajil', 'high', '60 / 100'],
    ]);
    expect(topLevel(g)).toBe('high');
  });
});

describe('DASS-21: 5 түвшин → 3', () => {
  it.each([
    ['хэвийн', 'low'],
    ['бага', 'low'],
    ['дунд', 'mid'],
    ['хүнд', 'high'],
    ['маш хүнд', 'high'],
  ] as const)('%s → %s', (band, level) => {
    expect(dassLevel(band)).toBe(level);
  });
  it('мэдэхгүй шошго алдаа өгнө', () => {
    expect(() => dassLevel('ямар нэг')).toThrow();
  });
  it('холимог: гурван заагуур, "хүнд" гэдэг үг хэрэглэгчид харагдахгүй', () => {
    const r: DassResult = {
      kind: 'dass',
      testId: 'dass21',
      subscales: {
        gutral: { raw: 3, score: 6, band: 'хэвийн', bandIndex: 0 },
        tugshuur: { raw: 6, score: 12, band: 'дунд', bandIndex: 2 },
        stress: { raw: 17, score: 34, band: 'маш хүнд', bandIndex: 4 },
      },
    };
    const g = gaugesFor(r);
    expect(g.map((x) => x.level)).toEqual(['low', 'mid', 'high']);
    expect(g.map((x) => x.title)).toEqual(['Сэтгэл гутрал', 'Түгшүүр', 'Стресс']);
    expect(g[2]?.scoreText).toBe('34 / 42');
    for (const x of g) expect(x.levelLabel).not.toMatch(/хүнд/i);
    for (const l of Object.values(resultsFile.dass21.levelLabels)) expect(l).not.toMatch(/хүнд/i);
  });
});

describe('results.json ба tests.json босго таарна', () => {
  const rangesOf = (id: string) => {
    const b = getTest(id)?.scoring.bands;
    if (!b || !Array.isArray(b)) throw new Error('bands');
    return b.map(([lo, hi]) => [lo, hi]);
  };
  it.each([
    ['gad7', resultsFile.gad7.levels],
    ['cbi', resultsFile.cbi.levels],
    ['rosenberg', resultsFile.rosenberg.levels],
  ] as const)('%s', (id, levels) => {
    expect(levels.map((l) => [l.min, l.max])).toEqual(rangesOf(id));
  });
  it('levelForScore хоосон жагсаалтад алдаа', () => {
    expect(() => levelForScore([], 1)).toThrow();
  });
});

describe('алхам, харьцуулалт, хүлээгдэж буй хэсэг', () => {
  it('алхам бүр 2–3, дасгал mood-той холбогдсон', () => {
    for (const id of ['dass21', 'gad7', 'cbi', 'rosenberg']) {
      for (const lv of ['low', 'mid', 'high'] as const) {
        const s = stepsFor(id, lv);
        expect(s.length).toBeGreaterThanOrEqual(2);
        expect(s.length).toBeLessThanOrEqual(3);
      }
    }
    expect(stepsFor('gad7', 'mid')[0]).toMatchObject({ kind: 'exercise', moodId: 'tugshij' });
  });
  it('өмнөх → одоо', () => {
    const a: TotalResult = { kind: 'total', testId: 'gad7', total: { score: 12, band: 'дунд зэрэг', bandIndex: 2 } };
    const b: TotalResult = { kind: 'total', testId: 'gad7', total: { score: 3, band: 'хамгийн бага', bandIndex: 0 } };
    expect(compareLines(gaugesFor(a), gaugesFor(b))).toEqual(['Өмнөх: Дунд → Одоо: Маш бага']);
  });
  it('pending жагсаалт', () => {
    expect(pendingSections('gad7')).toHaveLength(4);
    expect(pendingSections('dass21')).toHaveLength(4);
    expect(pendingSections('rosenberg')).toHaveLength(3);
    expect(pendingSections('cbi')).toHaveLength(2);
    expect(howScoredTexts('cbi')).toHaveLength(3);
  });
});
