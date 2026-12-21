// Тестийн үр дүнг харуулах хэлбэрт хөрвүүлнэ (оноо тооцохгүй: оноо _review/.../scoring-аас ирнэ).
// Сэтгэл зүйчийн бичвэр content/draft/tests/results.json-оос үг үсгээр, засахгүй.

import type { TestResult } from '../../_review/src/psych/scoring/types';
import type { Guide, GuideSection, Level, ResultLevel, ResultsFile } from '../content';
import { getTest, resultsFile, ui } from '../content';
import { displayScore } from './display';

export type { Level } from '../content';

/** Нэг заагуурын (gauge) харуулах өгөгдөл. */
export interface GaugeView {
  key: string;
  /** Дэд хэмжүүр / хэсгийн нэр (нэг заагуурт null). */
  title: string | null;
  level: Level;
  levelLabel: string;
  /** Сэтгэл зүйчийн тайлбар. */
  text: string;
  /** "12 / 21" */
  scoreText: string;
}

/** Оноо хамаарах түвшинг олно. Бутархай оноонд (CBI 24.5) доод хилээр нь тохируулна. */
export function levelForScore(levels: readonly ResultLevel[], score: number): ResultLevel {
  const first = levels[0];
  if (!first) throw new Error('levels хоосон');
  let found: ResultLevel = first;
  for (const l of levels) {
    if (score >= l.min) found = l;
  }
  return found;
}

/** DASS-ийн 5 түвшнийг 3 болгоно. Мэдэхгүй шошго бол алдаа (чимээгүй буруу харуулахгүй). */
export function dassLevel(band: string, file: ResultsFile = resultsFile): Level {
  const level = file.dass21.levelMap[band];
  if (!level) throw new Error(`DASS түвшин танигдсангүй: ${band}`);
  return level;
}

const fmt = (n: number): string => String(Math.round(n));

export function dassView(subscaleId: string, band: string, doubledScore: number, file: ResultsFile = resultsFile): GaugeView {
  const level = dassLevel(band, file);
  const sub = file.dass21.subscales[subscaleId];
  if (!sub) throw new Error(`DASS дэд хэмжүүр алга: ${subscaleId}`);
  const labels = ui.result.dassSubscales as Record<string, string>;
  return {
    key: subscaleId,
    title: labels[subscaleId] ?? sub.title,
    level,
    levelLabel: file.dass21.levelLabels[level],
    text: sub[level],
    scoreText: `${fmt(doubledScore)} / 42`,
  };
}

export function gad7View(score: number, file: ResultsFile = resultsFile): GaugeView {
  const l = levelForScore(file.gad7.levels, score);
  return { key: 'total', title: null, level: l.level, levelLabel: l.label, text: l.text, scoreText: `${fmt(score)} / 21` };
}

export function rosenbergView(score: number, file: ResultsFile = resultsFile): GaugeView {
  const l = levelForScore(file.rosenberg.levels, score);
  return { key: 'total', title: null, level: l.level, levelLabel: l.label, text: l.text, scoreText: `${fmt(displayScore('rosenberg', score))} / 40` };
}

export function cbiSectionView(sectionId: string, score: number, file: ResultsFile = resultsFile): GaugeView {
  const l = levelForScore(file.cbi.levels, score);
  const labels = ui.result.cbiSections as Record<string, string>;
  return {
    key: sectionId,
    title: labels[sectionId] ?? sectionId,
    level: l.level,
    levelLabel: l.label,
    text: l.text,
    scoreText: `${fmt(score)} / 100`,
  };
}

/** Үр дүнгээс заагуурын жагсаалт. Танигдаагүй тест бол хоосон. */
export function gaugesFor(result: TestResult, file: ResultsFile = resultsFile): GaugeView[] {
  if (result.kind === 'dass') {
    return Object.entries(result.subscales).map(([id, r]) => dassView(id, r.band, r.score, file));
  }
  if (result.kind === 'sections') {
    return Object.entries(result.sections).map(([id, r]) => cbiSectionView(id, r.score, file));
  }
  if (result.testId === 'gad7') return [gad7View(result.total.score, file)];
  if (result.testId === 'rosenberg') return [rosenbergView(result.total.score, file)];
  const custom = getTest(result.testId)?.custom;
  if (!custom) return [];
  const { score, band } = result.total;
  // Админ түвшнийг дараа нь өөрчилсөн бол хуучин үр дүнг тухайн үеийнх нь нэрээр үлдээнэ, шинэ тайлбар наахгүй.
  const same = custom.levels.find((x) => x.label === band);
  const l = same ?? { ...levelForScore(custom.levels, score), label: band, text: '' };
  const max = custom.levels[custom.levels.length - 1]?.max ?? score;
  return [{ key: 'total', title: null, level: l.level, levelLabel: l.label, text: l.text, scoreText: `${fmt(score)} / ${max}` }];
}

// ---------- Алхам (аппын боломжтой холбох) ----------

export type StepAction =
  | { kind: 'exercise'; moodId: string; labelKey: 'breathe' | 'calm' | 'gentle' }
  | { kind: 'journal' }
  | { kind: 'mood' };

/** Тест + хамгийн өндөр түвшнээр 2–3 алхам. Дасгалыг mood-ын дасгалын сангаас авна. */
export function stepsFor(testId: string, level: Level): StepAction[] {
  const breathe: StepAction = { kind: 'exercise', moodId: 'tugshij', labelKey: 'breathe' };
  const calm: StepAction = { kind: 'exercise', moodId: 'taivan', labelKey: 'calm' };
  const gentle: StepAction = { kind: 'exercise', moodId: 'gunigtai', labelKey: 'gentle' };
  const journal: StepAction = { kind: 'journal' };
  const mood: StepAction = { kind: 'mood' };
  switch (testId) {
    case 'gad7':
      return level === 'low' ? [journal, mood] : [breathe, journal, mood];
    case 'cbi':
      return level === 'low' ? [journal, mood] : [calm, journal, mood];
    case 'rosenberg':
      return level === 'high' ? [journal, mood] : [gentle, journal, mood];
    case 'dass21':
      return level === 'low' ? [journal, mood] : [breathe, gentle, journal];
    default:
      return [journal, mood];
  }
}

export const LEVEL_ORDER: Record<Level, number> = { low: 0, mid: 1, high: 2 };

/** Хамгийн өндөр түвшин (алхмын сонголтод). */
export function topLevel(gauges: readonly GaugeView[]): Level {
  return gauges.reduce<Level>((m, g) => (LEVEL_ORDER[g.level] > LEVEL_ORDER[m] ? g.level : m), 'low');
}

/** Хоёр дахь удаагийн харьцуулалт: "Өмнөх: Дунд → Одоо: Бага". Дүгнэлтгүй. */
export function compareLines(prev: readonly GaugeView[], now: readonly GaugeView[]): string[] {
  return now.flatMap((g) => {
    const p = prev.find((x) => x.key === g.key);
    if (!p) return [];
    const line = ui.result.compare.replace('{from}', p.levelLabel).replace('{to}', g.levelLabel);
    return [g.title ? `${g.title}: ${line}` : line];
  });
}

/** Тестийн тайлбар (guide). Танигдаагүй тест бол null. */
export function guideFor(testId: string, file: ResultsFile = resultsFile): Guide | null {
  switch (testId) {
    case 'dass21':
      return file.dass21.guide;
    case 'gad7':
      return file.gad7.guide;
    case 'rosenberg':
      return file.rosenberg.guide;
    case 'cbi':
      return file.cbi.guide;
    default:
      return null;
  }
}

/** "Сэтгэл зүйч бичиж байна" жагсаалт: pending хэсгүүдийн гарчиг. */
export function pendingSections(testId: string, file: ResultsFile = resultsFile): string[] {
  const g = guideFor(testId, file);
  return g ? g.sections.filter((x) => x.pending === true).map((x) => x.title) : [];
}

/** Харуулах хэсгүүд (pending биш). */
export function guideSections(testId: string, file: ResultsFile = resultsFile): GuideSection[] {
  const g = guideFor(testId, file);
  return g ? g.sections.filter((x) => x.pending !== true) : [];
}

/** "Оноог хэрхэн тооцдог вэ": мэдэгдэж буй бичвэрүүд. */
export function howScoredTexts(testId: string, file: ResultsFile = resultsFile): string[] {
  switch (testId) {
    case 'dass21':
      return [file.dass21.intro];
    case 'gad7':
      return [file.gad7.howScored, file.gad7.disclaimer];
    case 'cbi':
      return [file.cbi.howScored, file.cbi.scaleNote, file.cbi.disclaimer];
    default:
      return [];
  }
}
