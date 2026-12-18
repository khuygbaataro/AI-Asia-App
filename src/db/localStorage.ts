// localStorage хэрэгжүүлэлт (вэб). localStorage байхгүй орчинд (jest, native) санах ойд.

import type { DbData, Repository } from './types';
import { emptyData } from './types';

export const STORAGE_KEY = 'amar.v1';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function memoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

export function defaultStore(): KeyValueStore {
  const g = globalThis as { localStorage?: KeyValueStore };
  try {
    if (g.localStorage) return g.localStorage;
  } catch {
    // хандах эрхгүй үед санах ой руу
  }
  return memoryStore();
}

function parse(raw: string | null): DbData {
  if (!raw) return emptyData();
  try {
    const data = JSON.parse(raw) as Partial<DbData>;
    if (data.version !== 1) return emptyData();
    const base = emptyData();
    return {
      version: 1,
      profile: { ...base.profile, ...(data.profile ?? {}) },
      moods: data.moods ?? [],
      exercises: data.exercises ?? [],
      journal: data.journal ?? [],
      tests: data.tests ?? [],
    };
  } catch {
    return emptyData();
  }
}

export function createLocalStorageRepository(store: KeyValueStore = defaultStore()): Repository {
  const read = () => parse(store.getItem(STORAGE_KEY));
  const write = (data: DbData) => store.setItem(STORAGE_KEY, JSON.stringify(data));
  const mutate = async (fn: (d: DbData) => DbData) => {
    write(fn(read()));
  };

  return {
    load: async () => read(),
    setProfile: (profile) => mutate((d) => ({ ...d, profile })),
    addMood: (entry) => mutate((d) => ({ ...d, moods: [...d.moods, entry] })),
    updateMood: (id, patch) =>
      mutate((d) => ({ ...d, moods: d.moods.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
    addExercise: (s) => mutate((d) => ({ ...d, exercises: [...d.exercises, s] })),
    updateExercise: (id, patch) =>
      mutate((d) => ({
        ...d,
        exercises: d.exercises.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      })),
    addJournal: (entry) => mutate((d) => ({ ...d, journal: [...d.journal, entry] })),
    addTest: (record) => mutate((d) => ({ ...d, tests: [...d.tests, record] })),
    replaceAll: async (data) => write(data),
    clearAll: async () => store.removeItem(STORAGE_KEY),
  };
}
