// AI-тай холбоотой зөвшөөрөл (чат, дуугаар бичих): зөвхөн энэ утсан дээр.
// Өгөгдмөл 'unset': хэрэглэгч зөвшөөрөх хүртэл юу ч илгээхгүй.
import { create } from 'zustand';

import type { KeyValueStore } from '../db/localStorage';
import { memoryStore } from '../db/localStorage';

export type AiPref = 'unset' | 'on' | 'off';

function defaultKv(): KeyValueStore {
  const g = globalThis as { localStorage?: KeyValueStore };
  try {
    if (g.localStorage) return g.localStorage;
  } catch {
    // санах ой руу
  }
  return memoryStore();
}

export const localKv = defaultKv();

/** Танихгүй утга → 'unset' (зөвшөөрөөгүй гэж үзнэ). */
export function readPref(key: string, kv: KeyValueStore): AiPref {
  try {
    const v = kv.getItem(key);
    return v === 'on' || v === 'off' ? v : 'unset';
  } catch {
    return 'unset';
  }
}

function writePref(key: string, pref: AiPref, kv: KeyValueStore): void {
  try {
    if (pref === 'unset') kv.removeItem(key);
    else kv.setItem(key, pref);
  } catch {
    // хадгалж чадахгүй бол санах ойд л үлдэнэ
  }
}

interface PrefState {
  pref: AiPref;
  setPref(p: AiPref): void;
  reset(): void;
}

export function createPrefStore(key: string, kv: KeyValueStore = localKv) {
  return create<PrefState>((set) => ({
    pref: readPref(key, kv),
    setPref: (p) => {
      writePref(key, p, kv);
      set({ pref: p });
    },
    reset: () => {
      writePref(key, 'unset', kv);
      set({ pref: 'unset' });
    },
  }));
}
