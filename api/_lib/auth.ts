// Supabase access token шалгах + өдрийн хязгаар (consume_tryon RPC, 0002_tryon.sql).
// Service role түлхүүр ХЭРЭГГҮЙ: хэрэглэгчийн өөрийн JWT-ээр RPC дуудна, auth.uid() ажиллана.
// Токен, имэйлийг лог руу бичихгүй.

import { createClient } from '@supabase/supabase-js';

export type UsageKind = 'tryon' | 'avatar';

export type ConsumeResult = { ok: true; remaining: number } | { ok: false; reason: 'limit' | 'error' };

export interface Session {
  consume(kind: UsageKind): Promise<ConsumeResult>;
}

/** null = нэвтрээгүй / токен хүчингүй. */
export type Authorizer = (token: string | null) => Promise<Session | null>;

export interface SupabaseEnv {
  url: string;
  key: string;
}

export function supabaseEnv(env: Record<string, string | undefined>): SupabaseEnv | null {
  const url = (env.SUPABASE_URL ?? env.EXPO_PUBLIC_SUPABASE_URL)?.trim();
  const key = (env.SUPABASE_PUBLISHABLE_KEY ?? env.SUPABASE_ANON_KEY ?? env.EXPO_PUBLIC_SUPABASE_KEY)?.trim();
  if (!url || !key || !/^https:\/\//.test(url)) return null;
  return { url: url.replace(/\/+$/, ''), key };
}

export function supabaseAuthorizer(cfg: SupabaseEnv): Authorizer {
  return async (token) => {
    if (!token) return null;
    const client = createClient(cfg.url, cfg.key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    try {
      const { data, error } = await client.auth.getUser(token);
      if (error || !data.user) return null;
    } catch {
      return null;
    }
    return {
      async consume(kind) {
        try {
          const { data, error } = await client.rpc('consume_tryon', { p_kind: kind });
          if (error) return { ok: false, reason: 'error' };
          const r = data as { ok?: boolean; remaining?: number } | null;
          if (r?.ok === true) return { ok: true, remaining: typeof r.remaining === 'number' ? r.remaining : 0 };
          return { ok: false, reason: 'limit' };
        } catch {
          return { ok: false, reason: 'error' };
        }
      },
    };
  };
}

/** Зөвхөн мок + Supabase тохируулаагүй хөгжүүлэлтийн орчинд: хязгааргүй, нэвтрэлтгүй. */
export const devAuthorizer: Authorizer = async () => ({
  async consume() {
    return { ok: true, remaining: 999 };
  },
});
