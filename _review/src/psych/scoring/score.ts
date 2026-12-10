// Тестийн оноо: AI биш, tests.json-ийн тогтмол дүрмээр.
// (_review: src/psych/scoring/ түгжээтэй тул энд. Хуягаа хянаад зөөнө.)

import type {
  Answers,
  Band,
  BandResult,
  DassResult,
  Question,
  SectionsResult,
  TestDef,
  TestResult,
  TotalResult,
} from './types';

/** DASS-21: "дэд хэмжүүр бүрийн нийлбэр × 2" (tests.json → scoring.rule). */
export const DASS_MULTIPLIER = 2;

export function questionsOf(test: TestDef): Question[] {
  if (test.sections) {
    const out: Question[] = [];
    for (const [id, section] of Object.entries(test.sections)) {
      section.items.forEach((text, i) => {
        out.push({ section: id, sectionTitle: section.title, number: i + 1, text });
      });
    }
    return out;
  }
  return (test.items ?? []).map((text, i) => ({
    section: null,
    sectionTitle: null,
    number: i + 1,
    text,
  }));
}

/** Оноо аль түвшинд орохыг олно: доод хил нь оноонд хүрсэн хамгийн сүүлийн түвшин. */
export function bandFor(score: number, bands: Band[]): BandResult {
  if (bands.length === 0) throw new Error('bands хоосон');
  let index = -1;
  bands.forEach(([lo], i) => {
    if (score >= lo) index = i;
  });
  if (index < 0) throw new Error(`оноо ${score} түвшнээс доогуур`);
  const last = bands[bands.length - 1] as Band;
  if (score > last[1]) throw new Error(`оноо ${score} түвшнээс дээгүүр`);
  const band = bands[index] as Band;
  return { score, band: band[2], bandIndex: index };
}

function optionRange(test: TestDef): { min: number; max: number } {
  const values = test.options.map((o) => o.v);
  return { min: Math.min(...values), max: Math.max(...values) };
}

function reverseValue(test: TestDef, v: number): number {
  const { min, max } = optionRange(test);
  return max + min - v;
}

export function validateAnswers(test: TestDef, answers: Answers): void {
  const qs = questionsOf(test);
  if (answers.length !== qs.length) {
    throw new Error(`${test.id}: ${qs.length} хариулт хэрэгтэй, ${answers.length} ирсэн`);
  }
  const allowed = new Set(test.options.map((o) => o.v));
  answers.forEach((v, i) => {
    if (!allowed.has(v)) throw new Error(`${test.id}: ${i + 1}-р хариулт буруу утгатай (${v})`);
  });
}

function bandsList(test: TestDef): Band[] {
  if (!Array.isArray(test.scoring.bands)) throw new Error(`${test.id}: bands жагсаалт биш`);
  return test.scoring.bands;
}

function scoreDass(test: TestDef, answers: Answers): DassResult {
  const subscales = test.scoring.subscales ?? {};
  const bandsBy = test.scoring.bands;
  if (Array.isArray(bandsBy)) throw new Error(`${test.id}: дэд хэмжүүр бүрийн bands хэрэгтэй`);
  const out: DassResult['subscales'] = {};
  for (const [id, items] of Object.entries(subscales)) {
    const raw = items.reduce((sum, n) => sum + (answers[n - 1] ?? 0), 0);
    const score = raw * DASS_MULTIPLIER;
    const bands = bandsBy[id];
    if (!bands) throw new Error(`${test.id}: ${id}-ийн bands алга`);
    out[id] = { raw, ...bandFor(score, bands) };
  }
  return { kind: 'dass', testId: test.id, subscales: out };
}

function scoreSections(test: TestDef, answers: Answers): SectionsResult {
  const qs = questionsOf(test);
  const sections = test.sections ?? {};
  const out: SectionsResult['sections'] = {};
  for (const [id, section] of Object.entries(sections)) {
    const reverse = new Set(section.reverse ?? []);
    const values: number[] = [];
    qs.forEach((q, i) => {
      if (q.section !== id) return;
      const v = answers[i] ?? 0;
      values.push(reverse.has(q.number) ? reverseValue(test, v) : v);
    });
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    out[id] = bandFor(mean, bandsList(test));
  }
  return { kind: 'sections', testId: test.id, sections: out };
}

function scoreTotal(test: TestDef, answers: Answers): TotalResult {
  const reverse = new Set(test.scoring.reverse ?? []);
  const total = answers.reduce(
    (sum, v, i) => sum + (reverse.has(i + 1) ? reverseValue(test, v) : v),
    0,
  );
  return { kind: 'total', testId: test.id, total: bandFor(total, bandsList(test)) };
}

export function scoreTest(test: TestDef, answers: Answers): TestResult {
  if (!test.enabled) throw new Error(`${test.id}: идэвхгүй тест (оноо тооцохгүй)`);
  validateAnswers(test, answers);
  if (test.scoring.subscales) return scoreDass(test, answers);
  if (test.sections) return scoreSections(test, answers);
  return scoreTotal(test, answers);
}
