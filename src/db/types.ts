// Хадгалалтын интерфэйс. test-v1: localStorage. Дараа нь expo-sqlite-ээр ижил интерфэйсийг хэрэгжүүлнэ.
// Бүх өгөгдөл зөвхөн төхөөрөмж дээр. Сервер рүү юу ч илгээхгүй.

import type { TestResult } from '../../_review/src/psych/scoring/types';

export interface Consent {
  terms: boolean;
  privacy: boolean;
  sensitive: boolean;
  analytics: boolean;
  at: string;
}

export interface Profile {
  ageConfirmedAt: string | null;
  /** 16–17 настай хэрэглэгч асран хамгаалагчийн зөвшөөрөлтэй гэж баталсан цаг. 18+ бол null. */
  guardianConsentAt?: string | null;
  /** "16 хүрээгүй" дарсан бол: дахин ачаалахад ч хаалт хэвээр. */
  underageAt?: string | null;
  /** Бүтэн интро үзсэн цаг. null = үзээгүй. Хуучин өгөгдөлд талбар байхгүй (undefined) бол интро харуулахгүй. */
  introSeenAt?: string | null;
  consent: Consent | null;
}

export interface MoodEntry {
  id: string;
  at: string;
  moodId: string;
  sleep: string | null;
  stress: number | null;
  note: string;
}

export interface ExerciseSession {
  id: string;
  /** Эхэлсэн цаг. */
  at: string;
  moodId: string;
  moodEntryId: string | null;
  exerciseId: string;
  before: number | null;
  after: number | null;
  helped: boolean | null;
  /** "Хийж дууслаа" дарсан цаг. Өдрийн 2-р алхам үүгээр тоологдоно. */
  completedAt: string | null;
}

export interface JournalEntry {
  id: string;
  at: string;
  topic: string | null;
  text: string;
}

export interface TestRecord {
  id: string;
  at: string;
  testId: string;
  answers: number[];
  result: TestResult;
  risk: boolean;
}

export interface DbData {
  version: 1;
  profile: Profile;
  moods: MoodEntry[];
  exercises: ExerciseSession[];
  journal: JournalEntry[];
  tests: TestRecord[];
}

export interface Repository {
  load(): Promise<DbData>;
  setProfile(profile: Profile): Promise<void>;
  addMood(entry: MoodEntry): Promise<void>;
  addExercise(session: ExerciseSession): Promise<void>;
  updateExercise(id: string, patch: Partial<Omit<ExerciseSession, 'id'>>): Promise<void>;
  addJournal(entry: JournalEntry): Promise<void>;
  addTest(record: TestRecord): Promise<void>;
  /** Жишээ өгөгдөл ачаалах (dev). */
  replaceAll(data: DbData): Promise<void>;
  /** Бүх өгөгдөл устгах (App Store шаардлага). */
  clearAll(): Promise<void>;
}

export function emptyData(): DbData {
  return {
    version: 1,
    profile: { ageConfirmedAt: null, introSeenAt: null, consent: null },
    moods: [],
    exercises: [],
    journal: [],
    tests: [],
  };
}
