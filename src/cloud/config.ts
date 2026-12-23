// Supabase тохиргоо. Зөвхөн нийтэд ил байхаар бүтээгдсэн 2 утга (Project URL, publishable/anon key).
// Нууц (service_role, secret) түлхүүр апп дотор хэзээ ч байхгүй. Өгөгдлийг RLS хамгаална.
// Expo нь `process.env.EXPO_PUBLIC_*`-ийг build үед шууд орлуулдаг тул нэрийг яг бичгээр нь уншина.

export interface CloudConfig {
  url: string;
  key: string;
}

export interface CloudEnv {
  url?: string;
  key?: string;
  testMode?: string;
}

export function readEnv(): CloudEnv {
  return {
    url: process.env.EXPO_PUBLIC_SUPABASE_URL,
    key: process.env.EXPO_PUBLIC_SUPABASE_KEY,
    testMode: process.env.EXPO_PUBLIC_TEST_MODE,
  };
}

/** Утга дутуу эсвэл буруу бол null → локал горим (апп унахгүй). */
export function cloudConfig(env: CloudEnv = readEnv()): CloudConfig | null {
  const url = env.url?.trim();
  const key = env.key?.trim();
  if (!url || !key) return null;
  if (!/^https:\/\/[^\s/]+/.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(url)) return null;
  return { url: url.replace(/\/+$/, ''), key };
}

/** Messenger ботын хаяг: админ панелын «Туршиж үзэх». Байхгүй бол null, бусад нь хэвийн ажиллана. */
export function chatbotUrl(value: string | undefined = process.env.EXPO_PUBLIC_CHATBOT_URL): string | null {
  const url = value?.trim().replace(/\/+$/, '');
  return url && /^https:\/\/[^\s/]+$/.test(url) ? url : null;
}

/** Туршилтын горим (+200 эрдэнэ товч г.м.). EXPO_PUBLIC_TEST_MODE=1. Сервер талд app_config.test_mode давхар шалгана. */
export function isTestMode(env: CloudEnv = readEnv()): boolean {
  return env.testMode === '1' || env.testMode === 'true';
}
