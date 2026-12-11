// content/-оос уншина. content/approved/ бэлэн болбол энд солино (одоо draft).
import exercisesJson from '../../content/draft/exercises.json';
import moodsJson from '../../content/draft/moods.json';
import testsJson from '../../content/draft/tests/tests.json';
import avatarJson from '../../content/draft/avatar.json';
import uiJson from '../../content/draft/ui.json';

import type { TestDef, TestsFile } from '../../_review/src/psych/scoring/types';

export interface Exercise {
  id: string;
  title: string;
  minutes: number;
  steps: string;
  method: string;
  outcome: string;
  sources: number[];
  origin: { sheet: string; row: number };
}

export interface SourceRef {
  n: number;
  author: string;
  topic: string;
  url: string | null;
}

export interface Mood {
  id: string;
  label: string;
  exercises: string[];
  sentences: string[];
  notes: string[];
  links: { text: string; url: string }[];
  extraSheet: string | null;
}

interface MoodsFile {
  draft: boolean;
  moods: Mood[];
}

interface ExercisesFile {
  draft: boolean;
  sources: SourceRef[];
  exercises: Exercise[];
}

export const moodsFile = moodsJson as MoodsFile;
export const exercisesFile = exercisesJson as ExercisesFile;
export const testsFile = testsJson as unknown as TestsFile;

export const moods: Mood[] = moodsFile.moods;
export const exercises: Exercise[] = exercisesFile.exercises;
export const sources: SourceRef[] = exercisesFile.sources;

export const ui = uiJson;
/** Нэвтрэлт, дүр, эрдэнэ, дэлгүүрийн ноорог текст (setgel-hamgaalagch). */
export const avatarText = avatarJson;
export type Ui = typeof uiJson;

export function getMood(id: string): Mood | undefined {
  return moods.find((m) => m.id === id);
}

export function getExercise(id: string): Exercise | undefined {
  return exercises.find((e) => e.id === id);
}

export function getTest(id: string): TestDef | undefined {
  return testsFile.tests.find((t) => t.id === id);
}

/** Апп дээр харуулах тестүүд: enabled: false (PSS-10) нуугдана. */
export function enabledTests(): TestDef[] {
  return testsFile.tests.filter((t) => t.enabled);
}
