// Дэлгэц хоорондын шилжилтийн дүрэм (UI-аас тусдаа, тесттэй).

import { detectCrisis } from '../../_review/src/safety/crisis';
import type { Profile } from '../db/types';

export const ROUTES = {
  intro: '/intro',
  welcome: '/welcome',
  consent: '/consent',
  today: '/today',
  emergency: '/emergency',
  authCallback: '/auth/callback',
  signin: '/signin',
  cloudConsent: '/cloud-consent',
  legal: '/legal',
  avatar: '/avatar',
} as const;

/** Бүртгэлийн төлөв. Ачаалаагүй (ready=false) үед хаалга юу ч хийхгүй. */
export interface AccountGate {
  ready: boolean;
  mode: 'none' | 'local' | 'cloud';
}

/** Хаалга: интро → 16+ баталгаа → зөвшөөрөл → нэвтрэх сонголт → апп. Яаралтай дэлгэц, нөхцөл ба бодлого үргэлж нээлттэй. */
export function requiredRoute(profile: Profile, currentPath: string, account?: AccountGate): string | null {
  if (currentPath.startsWith(ROUTES.emergency)) return null;
  // Зөвшөөрөхөөсөө өмнө уншиж чаддаг байна.
  if (currentPath.startsWith(ROUTES.legal)) return null;
  // Google-ээс буцах хуудас: кодыг солих хүртэл хаалгаар бүү эргүүл (код URL-д л байна).
  if (currentPath.startsWith(ROUTES.authCallback)) return null;
  if (profile.underageAt) return currentPath === ROUTES.welcome ? null : ROUTES.welcome;
  // Интро зөвхөн анхны нээлтэд (introSeenAt === null). undefined = хуучин өгөгдөл, харуулахгүй.
  if (profile.introSeenAt === null && !profile.ageConfirmedAt) {
    return currentPath === ROUTES.intro ? null : ROUTES.intro;
  }
  if (!profile.ageConfirmedAt) return currentPath === ROUTES.welcome ? null : ROUTES.welcome;
  const c = profile.consent;
  if (!c || !c.terms || !c.privacy || !c.sensitive) {
    return currentPath === ROUTES.consent ? null : ROUTES.consent;
  }
  return accountRoute(account, currentPath);
}

/** Зөвшөөрлийн дараа: Google эсвэл нэвтрэхгүйгээр турших сонголт. Дүр үүсгэх алхам байхгүй: Amar дүр бүгдэд 1-р шатнаас эхэлнэ. */
export function accountRoute(account: AccountGate | undefined, currentPath: string): string | null {
  if (!account || !account.ready || account.mode !== 'none') return null;
  return currentPath === ROUTES.signin || currentPath === ROUTES.cloudConsent ? null : ROUTES.signin;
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
