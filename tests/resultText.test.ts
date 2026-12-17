import type { DassResult, SectionsResult, TotalResult } from '../_review/src/psych/scoring/types';
import { isRiskyAnswer, questionsOf } from '../_review/src/psych/scoring';
import { getTest, resultsFile } from '../src/content';
import { answerNumber } from '../src/psych/display';
import { needsProfessionalHint } from '../src/psych/results';
import {
  cbiSectionView,
  compareLines,
  dassLevel,
  gad7View,
  gaugesFor,
  howScoredTexts,
  levelForScore,
  guideFor,
  guideSections,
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
  it('оноо эх зургийн 10–40 хуваариар харагдана', () => {
    expect(rosenbergView(0).scoreText).toBe('10 / 40');
    expect(rosenbergView(30).scoreText).toBe('40 / 40');
  });
  it('хариулт 4–1 гэж харагдана, бусад тест тоогүй', () => {
    expect(getTest('rosenberg')?.options.map((o) => [answerNumber('rosenberg', o.v), o.t])).toEqual([
      [4, 'Бүрэн санал нийлж байна'],
      [3, 'Зарим тохиолдолд санал нийлж байна.'],
      [2, 'Ихэнх тохиолдолд санал нийлэхгүй'],
      [1, 'Бүрэн санал нийлэхгүй'],
    ]);
    expect(answerNumber('gad7', 3)).toBeUndefined();
  });
  it('дэлгэцийн 4 («Бүрэн санал нийлж байна») 6, 9-р асуултад дэмжлэгийн карт гаргана', () => {
    const ros = getTest('rosenberg');
    if (!ros) throw new Error('rosenberg');
    const full = ros.options.find((o) => answerNumber('rosenberg', o.v) === 4);
    if (!full) throw new Error('4 алга');
    const risky = questionsOf(ros).filter((q) => isRiskyAnswer('rosenberg', q, full.v)).map((q) => q.number);
    expect(risky).toEqual([6, 9]);
  });
  it('бага түвшинд 1800-2000 картын дүрэм хэвээр', () => {
    const ros = getTest('rosenberg');
    if (!ros) throw new Error('rosenberg');
    const low: TotalResult = { kind: 'total', testId: 'rosenberg', total: { score: 5, band: 'бага', bandIndex: 0 } };
    expect(needsProfessionalHint(ros, low)).toBe(true);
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
    for (const id of ['gad7', 'dass21', 'rosenberg', 'cbi']) expect(pendingSections(id)).toEqual([]);
    expect(howScoredTexts('cbi')).toHaveLength(3);
  });
});

describe('Тестийн тайлбар (guide)', () => {
  const ids = ['dass21', 'gad7', 'rosenberg', 'cbi'] as const;
  const expected: Record<(typeof ids)[number], number> = { dass21: 4, gad7: 4, rosenberg: 1, cbi: 4 };
  const allText = (id: string): string[] => {
    const g = guideFor(id);
    if (!g) return [];
    return [g.title, ...g.sections.flatMap((x) => [x.title, x.text ?? '', ...(x.items ?? []), ...(x.groups ?? []).flatMap((gr) => [gr.title, ...gr.items])])];
  };

  it.each(ids)('%s: бүтэц зөв', (id) => {
    const g = guideFor(id);
    expect(g).not.toBeNull();
    if (!g) return;
    expect(g.title.length).toBeGreaterThan(0);
    // Агентын бичсэн хэсэгтэй бол эх сурвалж заавал.
    if (g.sections.some((x) => x.author === 'agent-draft')) expect(g.sources.length).toBeGreaterThan(0);
    for (const u of g.sources) expect(u).toMatch(/^https:\/\//);
    expect(guideSections(id)).toHaveLength(expected[id]);
    for (const sec of g.sections) {
      expect(['psychologist', 'team', 'agent-draft']).toContain(sec.author);
      expect(Boolean(sec.text) || Boolean(sec.items?.length) || Boolean(sec.groups?.length)).toBe(true);
      for (const gr of sec.groups ?? []) expect(gr.items.length).toBeGreaterThan(0);
    }
  });

  it.each(ids)('%s: зөвхөн 1800-2000, хориотой үггүй', (id) => {
    const txt = allText(id).join('\n');
    expect(txt).not.toMatch(/\b10[38]\b/);
    for (const w of ['онош тавина', 'эмчилнэ', 'эдгээнэ', 'гарантай']) expect(txt).not.toContain(w);
  });

  it.each(['dass21', 'gad7'])('%s: алхмын сүүлийн мөр 1800-2000 руу чиглүүлнэ', (id) => {
    const secs = guideSections(id);
    const last = secs[secs.length - 1]?.items ?? [];
    expect(last.length).toBeGreaterThanOrEqual(4);
    expect(last.length).toBeLessThanOrEqual(6);
    expect(last[last.length - 1]).toContain('1800-2000');
  });

  it('CBI: сэтгэл зүйчийн текст үг үсгээрээ, шошгогүй', () => {
    const psych = resultsFile.cbi.guide.sections.filter((x) => x.author === 'psychologist');
    expect(psych).toHaveLength(2);
    expect(psych[0]?.groups?.[1]?.items).toContain('Ичүүргүй сөрөг зүйлүүд хийх;');
    expect(psych[1]?.items?.[0]).toBe('Ажил, амралтаа зохицуулах;');
  });

  it('GAD-7: засвар орсон', () => {
    expect(resultsFile.gad7.levels[2]?.text).toContain('Мэргэжлийн сэтгэл зүйчтэй');
    expect(resultsFile.gad7.levels[3]?.text).toContain('Мэргэжлийн сэтгэл зүйчтэй');
  });
});
