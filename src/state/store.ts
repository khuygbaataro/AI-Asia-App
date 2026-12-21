// Аппын төлөв (Zustand). Бүх бичилт src/db-ээр дамжина.

import { create } from 'zustand';

import type {
  DbData,
  ExerciseSession,
  JournalEntry,
  MoodEntry,
  Profile,
  Repository,
  TestRecord,
} from '../db';
import { db as defaultDb, emptyData } from '../db';
import { sampleData } from '../db/sample';
import type { StepNumber } from '../economy/rules';
import type { Activity } from '../psych/habit';
import { usage } from '../usage';

export interface AppState {
  loaded: boolean;
  data: DbData;
  load(): Promise<void>;
  setProfile(p: Profile): Promise<void>;
  addMood(e: MoodEntry): Promise<void>;
  updateMood(id: string, patch: Partial<Omit<MoodEntry, 'id'>>): Promise<void>;
  addExercise(s: ExerciseSession): Promise<void>;
  updateExercise(id: string, patch: Partial<Omit<ExerciseSession, 'id'>>): Promise<void>;
  addJournal(e: JournalEntry): Promise<void>;
  addTest(r: TestRecord): Promise<void>;
  loadSample(now: Date): Promise<void>;
  clearAll(): Promise<void>;
}

export interface AppHooks {
  /**
   * Өдрийн алхам дуусахад (1 = мэдрэмж, 2 = дасгал, 3 = тэмдэглэл). Зөвхөн дугаар дамжина:
   * мэдрэмж, бичвэр, үнэлгээ хэзээ ч энэ hook-оор гарахгүй. Алдаа нь алхмыг хэзээ ч зогсоохгүй.
   */
  onStepDone?: (step: StepNumber) => void;
  /** Тест бөглөж дуусахад. Аль тест, хариу, оноо дамжихгүй. */
  onTestDone?: () => void;
}

export function createAppStore(repo: Repository, hooks: AppHooks = {}) {
  return create<AppState>((set, get) => {
    const refresh = async () => set({ data: await repo.load(), loaded: true });
    const stepDone = (step: StepNumber) => {
      try {
        hooks.onStepDone?.(step);
      } catch {
        // эрдэнийн алдаа алхмыг зогсоохгүй
      }
    };
    return {
      loaded: false,
      data: emptyData(),
      load: refresh,
      setProfile: async (p) => {
        await repo.setProfile(p);
        await refresh();
      },
      addMood: async (e) => {
        await repo.addMood(e);
        await refresh();
        stepDone(1);
      },
      updateMood: async (id, patch) => {
        await repo.updateMood(id, patch);
        await refresh();
      },
      addExercise: async (s) => {
        await repo.addExercise(s);
        await refresh();
      },
      updateExercise: async (id, patch) => {
        await repo.updateExercise(id, patch);
        await refresh();
        if (patch.completedAt) stepDone(2);
      },
      addJournal: async (e) => {
        await repo.addJournal(e);
        await refresh();
        stepDone(3);
      },
      addTest: async (r) => {
        await repo.addTest(r);
        await refresh();
        try {
          hooks.onTestDone?.();
        } catch {
          // тоолуурын алдаа тестийг зогсоохгүй
        }
      },
      loadSample: async (now) => {
        await repo.replaceAll(sampleData(now, get().data.profile));
        await refresh();
      },
      clearAll: async () => {
        await repo.clearAll();
        await refresh();
      },
    };
  });
}

// Ус (src/amar/rules.ts) утсан дээрх алхмаас тооцогдоно. Хуучин эрдэнийн claimStep-ийг дуудахгүй:
// хэрэглэгч алхам хийсэн өдрийг нэртэй нь үүл рүү илгээхгүй. Зөвхөн нэргүй нийт тоо явна (src/usage.ts).
export const useApp = createAppStore(defaultDb, {
  onStepDone: (step) => {
    if (step === 1) usage.count('moods');
    if (step === 2) usage.count('exercises');
  },
  onTestDone: () => usage.count('tests'),
});

/** Тоолж болох хүн: 16+ гэж баталсан, зөвшөөрөл өгсөн. */
export const countable = (p: Profile) => isOnboarded(p) && !p.underageAt;
usage.allow(() => countable(useApp.getState().data.profile));

/** Өдрийн 3 алхмын үйлдлүүд: мэдрэмж, дуусгасан дасгал, тэмдэглэл. */
export function activitiesOf(data: DbData): Activity[] {
  return [
    ...data.moods.map((m) => ({ kind: 'mood' as const, at: m.at })),
    ...data.exercises
      .filter((s): s is ExerciseSession & { completedAt: string } => s.completedAt !== null)
      .map((s) => ({ kind: 'exercise' as const, at: s.completedAt })),
    ...data.journal.map((j) => ({ kind: 'journal' as const, at: j.at })),
  ];
}

export function isOnboarded(p: Profile): boolean {
  return Boolean(p.ageConfirmedAt && p.consent?.terms && p.consent.privacy && p.consent.sensitive);
}
