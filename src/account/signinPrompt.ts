// Нэвтрэх саналыг хэзээ харуулах вэ (12/24): эхэнд биш, апп-ыг ашиглаж эхэлсний дараа.
// Хоёр газарт тус бүр нэг л удаа: чатад 3 мессеж бичсэний дараа, 2 дахь өдрийн мэдрэмжийн дараа.
// Зөвхөн «асуусан» гэсэн тэмдэг хадгална (мессеж, мэдрэмж биш).
import type { KeyValueStore } from '../db/localStorage';
import type { MoodEntry } from '../db/types';
import { dayKey } from '../psych/habit';

export type PromptPlace = 'chat' | 'mood';

export const SIGNIN_PROMPT_KEY = 'amar.signin.asked';
export const SIGNIN_AFTER_MESSAGES = 3;
export const SIGNIN_AFTER_MOOD_DAYS = 2;

/** Мэдрэмж тэмдэглэсэн өдрийн тоо. */
export function moodDays(moods: readonly Pick<MoodEntry, 'at'>[]): number {
  return new Set(moods.map((m) => dayKey(new Date(m.at)))).size;
}

function readAsked(kv: KeyValueStore): string[] {
  return (kv.getItem(SIGNIN_PROMPT_KEY) ?? '').split(',').filter(Boolean);
}

export function wasAsked(place: PromptPlace, kv: KeyValueStore): boolean {
  try {
    return readAsked(kv).includes(place);
  } catch {
    return false;
  }
}

export function markAsked(place: PromptPlace, kv: KeyValueStore): void {
  try {
    kv.setItem(SIGNIN_PROMPT_KEY, [...new Set([...readAsked(kv), place])].join(','));
  } catch {
    // хадгалж чадахгүй бол энэ дэлгэц дээр л хаагдана
  }
}

/** Нэвтрээгүй, нэвтрэх боломжтой хүнд л. Messenger зэрэг апп доторх хөтөч дээр Google ажиллахгүй тул асуухгүй. */
export function canAskSignIn(s: { ready: boolean; mode: 'none' | 'local' | 'cloud'; cloudConfigured: boolean; inAppBrowser: boolean }): boolean {
  return s.ready && s.mode === 'local' && s.cloudConfigured && !s.inAppBrowser;
}
