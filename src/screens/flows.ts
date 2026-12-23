// Дэлгэц хоорондын шилжилтийн дүрэм (UI-аас тусдаа, тесттэй).

import { detectCrisis } from '../../_review/src/safety/crisis';
import { newId } from '../db';
import type { MoodEntry, Profile } from '../db/types';
import type { StepKind } from '../psych/habit';

export const ROUTES = {
  intro: '/intro',
  welcome: '/welcome',
  today: '/today',
  emergency: '/emergency',
  authCallback: '/auth/callback',
  legal: '/legal',
  admin: '/admin',
  avatar: '/avatar',
} as const;

/** Хаалга: интро → нас, зөвшөөрөл (нэг дэлгэц) → апп. Нэвтрэхийг энд шаардахгүй. Яаралтай дэлгэц, нөхцөл ба бодлого үргэлж нээлттэй. */
export function requiredRoute(profile: Profile, currentPath: string): string | null {
  if (currentPath.startsWith(ROUTES.emergency)) return null;
  // Зөвшөөрөхөөсөө өмнө уншиж чаддаг байна.
  if (currentPath.startsWith(ROUTES.legal)) return null;
  // Админ панел: өөрийн нэвтрэлт, эрхийн шалгалттай. Аппын хэрэглэгчийн алхмаар дамжихгүй.
  if (currentPath === ROUTES.admin) return null;
  // Google-ээс буцах хуудас: кодыг солих хүртэл хаалгаар бүү эргүүл (код URL-д л байна).
  if (currentPath.startsWith(ROUTES.authCallback)) return null;
  if (profile.underageAt) return currentPath === ROUTES.welcome ? null : ROUTES.welcome;
  // Интро зөвхөн анхны нээлтэд (introSeenAt === null). undefined = хуучин өгөгдөл, харуулахгүй.
  if (profile.introSeenAt === null && !profile.ageConfirmedAt) {
    return currentPath === ROUTES.intro ? null : ROUTES.intro;
  }
  const c = profile.consent;
  if (!profile.ageConfirmedAt || !c || !c.terms || !c.privacy || !c.sensitive) {
    return currentPath === ROUTES.welcome ? null : ROUTES.welcome;
  }
  return null;
}

/** Бичвэр хадгалсны дараа: crisis үг илэрвэл шууд 11 (яаралтай), үгүй бол ердийн зам. */
export function routeAfterText(text: string | null | undefined, normalRoute: string | null): string | null {
  return detectCrisis(text).crisis ? ROUTES.emergency : normalRoute;
}

/** Интро дууссаны дараах зам: шинэ хэрэглэгч → /welcome, бүгдийг дүүргэсэн бол /today. */
export function introNextRoute(profile: Profile): string {
  return requiredRoute(profile, ROUTES.today) ?? ROUTES.today;
}

/**
 * Интро өөрөө дуусах эсэх. Хэрэглэгч яаралтай дэлгэц рүү явсан (интро фокусгүй) бол
 * таймер дуусахад дэлгэцийг орлуулж хаахгүй.
 */
export function canFinishIntro(state: { focused: boolean; done: boolean }): boolean {
  return state.focused && !state.done;
}

/** Мэдрэмж сонгомогц хадгалах бичлэг. Нойр, стрессийг дасгалын дараа нэмнэ (/reflect). */
export function newMoodEntry(moodId: string, now: Date = new Date()): MoodEntry {
  return { id: newId(), at: now.toISOString(), moodId, sleep: null, stress: null, note: '' };
}

export function exerciseRoute(moodId: string, entryId: string): string {
  return `/exercise?moodId=${moodId}&entryId=${entryId}`;
}

export function celebrateRoute(step: StepKind, low = false): string {
  return `/celebrate?step=${step}${low ? '&low=1' : ''}`;
}

/** Дасгалын үнэлгээний дараа: энэ мэдрэмжид нойр, стресс асуугаагүй бол асууна. Үгүй бол төгсгөл. */
export function afterExerciseRoute(entry: MoodEntry | undefined, low: boolean): string {
  const asked = !entry || entry.sleep !== null || entry.stress !== null || entry.note.trim() !== '';
  return asked ? celebrateRoute('exercise', low) : `/reflect?entryId=${entry.id}${low ? '&low=1' : ''}`;
}
