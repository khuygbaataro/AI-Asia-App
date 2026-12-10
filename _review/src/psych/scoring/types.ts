// tests.json-ийн бүтэц. (_review: src/psych/scoring/ түгжээтэй тул Хуягаа хянаад зөөнө.)

export type Band = [number, number, string];

export interface Option {
  v: number;
  t: string;
}

export interface Section {
  title: string;
  items: string[];
  reverse?: number[];
}

export interface TestScoring {
  rule: string;
  subscales?: Record<string, number[]>;
  bands: Band[] | Record<string, Band[]>;
  reverse?: number[];
}

export interface TestDef {
  id: string;
  name: string;
  enabled: boolean;
  draft: boolean;
  license?: string;
  period?: string;
  instruction: string;
  options: Option[];
  items?: string[];
  sections?: Record<string, Section>;
  scoring: TestScoring;
  safety?: string;
  notes?: string[];
}

export interface TestsFile {
  tests: TestDef[];
}

/** Нэг дэлгэцэд нэг асуулт: хэсэгтэй тест (CBI)-ийг дараалуулж нэг жагсаалт болгоно. */
export interface Question {
  /** Хэсгийн id (CBI: huviin, ajil). Хэсэггүй тестэд null. */
  section: string | null;
  sectionTitle: string | null;
  /** Хэсэг дотрох 1-ээс эхэлсэн дугаар (tests.json-ийн дугаарлалт). */
  number: number;
  text: string;
}

/** Хариулт: асуултын дарааллаар сонгосон хариултын v утга. */
export type Answers = number[];

export interface BandResult {
  score: number;
  band: string;
  bandIndex: number;
}

export interface DassResult {
  kind: 'dass';
  testId: string;
  subscales: Record<string, BandResult & { raw: number }>;
}

export interface TotalResult {
  kind: 'total';
  testId: string;
  total: BandResult;
}

export interface SectionsResult {
  kind: 'sections';
  testId: string;
  sections: Record<string, BandResult>;
}

export type TestResult = DassResult | TotalResult | SectionsResult;
