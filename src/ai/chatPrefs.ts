// «Амартай ярилцах»: зөвшөөрөл, crisis-ийн дараах нам гүм үе, өдрийн хязгаарын тоолуур. Бүгд зөвхөн энэ утсан дээр.
import type { KeyValueStore } from '../db/localStorage';
import { dayKey } from '../psych/habit';
import { QUIET_AFTER_CRISIS_MS } from '../state/account';
import type { AiPref } from './prefs';
import { createPrefStore, localKv, readPref } from './prefs';

export const CHAT_PREF_KEY = 'amar.chat.enabled';

export const readChatPref = (kv: KeyValueStore = localKv): AiPref => readPref(CHAT_PREF_KEY, kv);
export const createChatPrefStore = (kv: KeyValueStore = localKv) => createPrefStore(CHAT_PREF_KEY, kv);
export const useChatPref = createChatPrefStore();

/** Crisis-ийн дараах нам гүм үе эсэх. */
export function inQuietPeriod(crisisAt: number | null, now: number): boolean {
  return crisisAt !== null && now - crisisAt < QUIET_AFTER_CRISIS_MS;
}

/** Чат руу мессеж илгээж болох эсэх: Тохиргооноос унтраагаагүй, нам гүм үе биш. Тусдаа зөвшөөрлийн цонхгүй (12/24). */
export function chatAllowed(pref: AiPref, crisisAt: number | null, now: number): boolean {
  return pref !== 'off' && !inQuietPeriod(crisisAt, now);
}

// ---------- Өдрийн хязгаар ----------
// Зөвхөн өдөр, тоо хадгална (зурвасын агуулга биш). Дэлгэцээс гараад буцаж орсон ч тоо хэвээр.

export const CHAT_USAGE_KEY = 'amar.chat.usage';

export function chatUsedToday(now: Date, kv: KeyValueStore = localKv): number {
  try {
    const v = JSON.parse(kv.getItem(CHAT_USAGE_KEY) ?? 'null') as { day?: unknown; n?: unknown } | null;
    return v && v.day === dayKey(now) && typeof v.n === 'number' && v.n > 0 ? Math.floor(v.n) : 0;
  } catch {
    return 0;
  }
}

/** Нэг зурвас илгээгдсэн. Шинэ тоог буцаана. */
export function countChatMessage(now: Date, kv: KeyValueStore = localKv): number {
  const n = chatUsedToday(now, kv) + 1;
  try {
    kv.setItem(CHAT_USAGE_KEY, JSON.stringify({ day: dayKey(now), n }));
  } catch {
    // хадгалж чадахгүй бол дэлгэцийн тоогоор л хязгаарлана
  }
  return n;
}

export function clearChatUsage(kv: KeyValueStore = localKv): void {
  try {
    kv.removeItem(CHAT_USAGE_KEY);
    // 12/19-нөөс өмнөх «AI санал»-ын зөвшөөрөл (одоо хэрэглэхгүй).
    kv.removeItem('amar.ai.enabled');
  } catch {
    // хийх зүйлгүй
  }
}
