// Pro горим (өөрийн зургаар хувцас өмсөж үзэх) түр хаалттай. Нээхдээ EXPO_PUBLIC_PRO_ENABLED=true.
// Сервер талын api/avatar.ts, api/tryon.ts мөн PRO_ENABLED=true үед л ажиллана.
// Expo зөвхөн `process.env.EXPO_PUBLIC_*` гэсэн шууд хандалтыг bundle-д орлуулдаг.
export const PRO_ENABLED = process.env.EXPO_PUBLIC_PRO_ENABLED === 'true';

/** Зам нь Pro-гийн дэлгэц мөн эсэх. */
export function isProRoute(pathname: string): boolean {
  return pathname === '/pro' || pathname.startsWith('/pro/');
}
