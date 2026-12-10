// Дэлгэц хоорондын шилжилтийн дүрэм (UI-аас тусдаа, тесттэй).

import { detectCrisis } from '../../_review/src/safety/crisis';
import type { Profile } from '../db/types';

export const ROUTES = {
  welcome: '/welcome',
  consent: '/consent',
  today: '/today',
  emergency: '/emergency',
} as const;

/** Нэвтрэлтгүй үеийн хаалга: 18+ баталгаа → зөвшөөрөл → апп. Яаралтай дэлгэц үргэлж нээлттэй. */
export function requiredRoute(profile: Profile, currentPath: string): string | null {
  if (currentPath.startsWith(ROUTES.emergency)) return null;
  if (profile.underageAt || !profile.ageConfirmedAt) return currentPath === ROUTES.welcome ? null : ROUTES.welcome;
  const c = profile.consent;
  if (!c || !c.terms || !c.privacy || !c.sensitive) {
    return currentPath === ROUTES.consent ? null : ROUTES.consent;
  }
  return null;
}

/** Бичвэр хадгалсны дараа: crisis үг илэрвэл шууд 11 (яаралтай), үгүй бол ердийн зам. */
export function routeAfterText(text: string | null | undefined, normalRoute: string | null): string | null {
  return detectCrisis(text).crisis ? ROUTES.emergency : normalRoute;
}
