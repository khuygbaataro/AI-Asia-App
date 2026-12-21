// content/-оос уншина. content/approved/ бэлэн болбол энд солино (одоо draft).
import exercisesJson from '../../content/draft/exercises.json';
import moodsJson from '../../content/draft/moods.json';
import resultsJson from '../../content/draft/tests/results.json';
import testsJson from '../../content/draft/tests/tests.json';
import avatarJson from '../../content/draft/avatar.json';
import proJson from '../../content/draft/pro.json';
import uiJson from '../../content/draft/ui.json';
import amarJson from '../../content/draft/amar.json';
import legalJson from '../../content/draft/legal.json';
import organizationsJson from '../../content/draft/organizations.json';

import type { TestDef } from '../../_review/src/psych/scoring/types';

export interface Exercise {
  id: string;
  title: string;
  minutes: number;
  steps: string;
  /** «Яагаад энэ дасгал тустай вэ». */
  method: string;
  outcome: string | null;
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
  /** Мэдрэмжийн хуудасны нэмэлт дасгал: одоогоор апп дээр харуулахгүй. */
  extraExercises: string[];
  sentences: string[];
  notes: string[];
  links: { text: string; url: string }[];
  extraSheet: string | null;
  /** Админ нэмсэн мэдрэмжийн царай, өнгө: анхны 10 мэдрэмжийн аль нэгийн id. */
  face?: string;
  /** Админ хассан: сонголтод гарахгүй, хуучин тэмдэглэлд нэр нь харагдсаар байна. */
  hidden?: boolean;
}

/** Админ нэмсэн тестийн нэмэлт дүрэм. Анхны тестүүдэд байхгүй (тэдний дүрэм түгжээтэй кодонд). */
export interface CustomTest {
  /** Эрсдэлтэй асуулт: n = асуултын дугаар, values = тэр даруй дэмжлэгийн карт гаргах хариултууд. */
  risky: { n: number; values: number[] }[];
  levels: ResultLevel[];
  /** Сэтгэл зүйч эрсдэлтэй асуулт, түвшнийг шалгасан гэж админ баталсан. Үгүй бол асаахгүй. */
  reviewed: boolean;
}

export type AppTest = TestDef & { custom?: CustomTest };
interface TestsFile {
  tests: AppTest[];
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

/** Хассан мэдрэмжийг оролцуулсан бүтэн жагсаалт. */
export const allMoods: Mood[] = moodsFile.moods;
/** Сонголтод гарах мэдрэмжүүд. */
export const moods: Mood[] = allMoods.filter((m) => !m.hidden);
export const exercises: Exercise[] = exercisesFile.exercises;
export const sources: SourceRef[] = exercisesFile.sources;

export const ui = uiJson;
/** Нэвтрэлт, дүр, эрдэнэ, дэлгүүрийн ноорог текст (setgel-hamgaalagch). */
export const avatarText = avatarJson;
/** Pro горим (өөрийн зургаар хувцас өмсөж үзэх) ноорог текст. */
export const proText = proJson;
export type Ui = typeof uiJson;
/** Amar дүр: шат, хэрэгслийн нэр, дэлгэцийн текст. */
export const amarText = amarJson;

export type LegalId = 'terms' | 'privacy';
export interface LegalBlock {
  type: 'h1' | 'h2' | 'p' | 'li' | 'meta' | 'warn';
  text: string;
}
export interface LegalDoc {
  heading: string;
  /** Энэ баримт тусдаа шинэчлэгдсэн бол. Байхгүй бол нийтлэг version. */
  version?: string;
  title: string;
  blocks: LegalBlock[];
}
/** Үйлчилгээний нөхцөл, нууцлалын бодлого (Word эхээс үг үсгээр, scripts/docx_to_legal.py). */
export const legal = legalJson as { version: string; contactEmail: string; docs: Record<LegalId, LegalDoc> };

export interface Organization {
  id: string;
  name: string;
  type: string;
  description: string;
  phones?: string[];
  website?: string;
  facebook?: string;
  address?: string;
  city: string;
  hours?: string;
  free: boolean | null;
  sourceUrl: string;
  verified: boolean;
  /** Багийн (Нандиа) жагсаалтаас: утсыг харуулна. */
  teamList?: boolean;
}

/** Тусламжийн байгууллагын туршилтын жагсаалт (verified:false). */
export const organizations = (organizationsJson as { organizations: Organization[] }).organizations;

export function getMood(id: string): Mood | undefined {
  return allMoods.find((m) => m.id === id);
}

/** Мэдрэмжийн царай, өнгийг авах id. */
export function faceOf(id: string): string {
  return getMood(id)?.face ?? id;
}

export function getExercise(id: string): Exercise | undefined {
  return exercises.find((e) => e.id === id);
}

export function getTest(id: string): AppTest | undefined {
  return testsFile.tests.find((t) => t.id === id);
}

/** Апп дээр харуулах тестүүд: enabled: false (PSS-10) нуугдана. */
export function enabledTests(): AppTest[] {
  return testsFile.tests.filter((t) => t.enabled);
}

// ---------- Тестийн үр дүнгийн тайлбар (сэтгэл зүйчийн бичвэр, үг үсгээр) ----------

export type Level = 'low' | 'mid' | 'high';

export interface ResultLevel {
  min: number;
  max: number;
  label: string;
  level: Level;
  text: string;
  short?: string;
}

export interface GuideGroup {
  title: string;
  items: string[];
}

export type GuideAuthor = 'psychologist' | 'team' | 'agent-draft';

export interface GuideSection {
  title: string;
  /** psychologist = сэтгэл зүйчийн эх (шошгогүй); team = Хуягаагийн өгсөн бичвэр (шошгогүй); agent-draft = агентын ноорог (шошготой). */
  author: GuideAuthor;
  /** true бол «Сэтгэл зүйч бичиж байна» жагсаалтад орно. */
  pending?: boolean;
  text?: string;
  items?: string[];
  groups?: GuideGroup[];
}

export interface Guide {
  pending: boolean;
  title: string;
  icon: string;
  sources: string[];
  sections: GuideSection[];
}

export interface ResultsFile {
  dass21: {
    intro: string;
    levelMap: Record<string, Level>;
    levelLabels: Record<Level, string>;
    subscales: Record<string, { title: string } & Record<Level, string>>;
    guide: Guide;
  };
  gad7: {
    howScored: string;
    levels: ResultLevel[];
    disclaimer: string;
    guide: Guide;
  };
  cbi: {
    howScored: string;
    scaleNote: string;
    levels: ResultLevel[];
    disclaimer: string;
    guide: Guide;
  };
  rosenberg: {
    levels: ResultLevel[];
    guide: Guide;
  };
}

export const resultsFile = resultsJson as unknown as ResultsFile;
