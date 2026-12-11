// Supabase client (lazy). Тохиргоо байхгүй бол null → апп локал горимоор ажиллана.
// Үүл рүү зөвхөн: нэвтрэлт, дүрийн нэр, дүрийн тохиргоо, эрдэнийн бүртгэл, хувцас. Сэтгэлзүйн өгөгдөл хэзээ ч биш.

import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@supabase/supabase-js';

import { memoryStore } from '../db/localStorage';
import type { KeyValueStore } from '../db/localStorage';
import { cloudConfig } from './config';
import type { CloudConfig } from './config';

let cached: SupabaseClient | null | undefined;

function sessionStore(): KeyValueStore {
  const g = globalThis as { localStorage?: KeyValueStore };
  try {
    if (g.localStorage) return g.localStorage;
  } catch {
    // хандах эрхгүй үед санах ой руу
  }
  // Native: одоохондоо санах ойд (апп хаахад гарна). Native нэвтрэлт дараагийн шатанд.
  return memoryStore();
}

export function createCloudClient(config: CloudConfig, storage: KeyValueStore = sessionStore()): SupabaseClient {
  return createClient(config.url, config.key, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      // Код солилтыг app/auth/callback.tsx өөрөө хийнэ (давхар солилт хийхгүй).
      detectSessionInUrl: false,
      storage,
      storageKey: 'amar.auth',
    },
  });
}

/** Аппын нэг client. Тохиргоо дутуу бол null. */
export function getCloud(): SupabaseClient | null {
  if (cached === undefined) {
    const config = cloudConfig();
    cached = config ? createCloudClient(config) : null;
  }
  return cached;
}

export function isCloudConfigured(): boolean {
  return getCloud() !== null;
}
