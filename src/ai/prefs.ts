// "AI санал" тохиргоо: зөвхөн энэ утсан дээр.
// Өгөгдмөл = 'unset': хэрэглэгч зөвшөөрөх хүртэл AI руу юу ч илгээхгүй (дүрмийн сонголт).
// Crisis дэлгэцийн дараа QUIET_AFTER_CRISIS_MS хугацаанд AI унтарна (src/state/account.ts).
import { create } from 'zustand';

import type { KeyValueStore } from '../db/localStorage';
import { memoryStore } from '../db/localStorage';
import { QUIET_AFTER_CRISIS_MS } from '../state/account';

export const AI_PREF_KEY = 'amar.ai.enabled';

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

const fallback = defaultKv();

/** Хадгалсан утга 'on' / 'off'. Байхгүй эсвэл танихгүй утга → 'unset' (зөвшөөрөөгүй гэж үзнэ). */
export function readAiPref(kv: KeyValueStore = fallback): AiPref {
  try {
    const v = kv.getItem(AI_PREF_KEY);
    return v === 'on' || v === 'off' ? v : 'unset';
  } catch {
    return 'unset';
  }
}

export function writeAiPref(pref: AiPref, kv: KeyValueStore = fallback): void {
  try {
    if (pref === 'unset') kv.removeItem(AI_PREF_KEY);
    else kv.setItem(AI_PREF_KEY, pref);
  } catch {
    // хадгалж чадахгүй бол санах ойд л үлдэнэ
  }
}

/** AI руу хүсэлт илгээж, AI карт харуулж болох эсэх: зөвшөөрсөн бөгөөд crisis-ийн дараах нам гүм үе биш. */
export function aiAllowed(pref: AiPref, crisisAt: number | null, now: number): boolean {
  if (pref !== 'on') return false;
  return crisisAt === null || now - crisisAt >= QUIET_AFTER_CRISIS_MS;
}

/** Нэг удаагийн зөвшөөрлийн карт харуулах эсэх (асуугаагүй, crisis-ийн дараах үе биш). */
export function shouldAskAiConsent(pref: AiPref, crisisAt: number | null, now: number): boolean {
  if (pref !== 'unset') return false;
  return crisisAt === null || now - crisisAt >= QUIET_AFTER_CRISIS_MS;
}

interface AiPrefState {
  pref: AiPref;
  setPref(p: AiPref): void;
  reset(): void;
}

export function createAiPrefStore(kv: KeyValueStore = fallback) {
  return create<AiPrefState>((set) => ({
    pref: readAiPref(kv),
    setPref: (p) => {
      writeAiPref(p, kv);
      set({ pref: p });
    },
    reset: () => {
      writeAiPref('unset', kv);
      set({ pref: 'unset' });
    },
  }));
}

export const useAiPref = createAiPrefStore();
