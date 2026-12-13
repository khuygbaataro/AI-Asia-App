// «Амартай ярилцах» тусдаа зөвшөөрөл: зөвхөн энэ утсан дээр. AI санал (prefs.ts)-аас тусдаа.
// Өгөгдмөл 'unset': зөвшөөрөх хүртэл чат руу юу ч илгээхгүй.
// Crisis-ийн дараа QUIET_AFTER_CRISIS_MS хугацаанд чат унтарна.
import { create } from 'zustand';

import type { KeyValueStore } from '../db/localStorage';
import { memoryStore } from '../db/localStorage';
import { QUIET_AFTER_CRISIS_MS } from '../state/account';
import type { AiPref } from './prefs';

export const CHAT_PREF_KEY = 'amar.chat.enabled';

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

export function readChatPref(kv: KeyValueStore = fallback): AiPref {
  try {
    const v = kv.getItem(CHAT_PREF_KEY);
    return v === 'on' || v === 'off' ? v : 'unset';
  } catch {
    return 'unset';
  }
}

export function writeChatPref(pref: AiPref, kv: KeyValueStore = fallback): void {
  try {
    if (pref === 'unset') kv.removeItem(CHAT_PREF_KEY);
    else kv.setItem(CHAT_PREF_KEY, pref);
  } catch {
    // хадгалж чадахгүй бол санах ойд л үлдэнэ
  }
}

/** Crisis-ийн дараах нам гүм үе эсэх. */
export function inQuietPeriod(crisisAt: number | null, now: number): boolean {
  return crisisAt !== null && now - crisisAt < QUIET_AFTER_CRISIS_MS;
}

/** Чат руу мессеж илгээж болох эсэх: зөвшөөрсөн, нам гүм үе биш. */
export function chatAllowed(pref: AiPref, crisisAt: number | null, now: number): boolean {
  return pref === 'on' && !inQuietPeriod(crisisAt, now);
}

interface ChatPrefState {
  pref: AiPref;
  setPref(p: AiPref): void;
  reset(): void;
}

export function createChatPrefStore(kv: KeyValueStore = fallback) {
  return create<ChatPrefState>((set) => ({
    pref: readChatPref(kv),
    setPref: (p) => {
      writeChatPref(p, kv);
      set({ pref: p });
    },
    reset: () => {
      writeChatPref('unset', kv);
      set({ pref: 'unset' });
    },
  }));
}

export const useChatPref = createChatPrefStore();
