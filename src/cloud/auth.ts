// Google нэвтрэлт (Supabase). Вэб: signInWithOAuth redirect + PKCE → /auth/callback.
// Native нэвтрэлт (google-signin → signInWithIdToken) дараагийн шатанд.
// Нэвтрэлтийн токен, имэйлийг лог руу бичихгүй.

import type { SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import { getCloud } from './client';
import { currentUserAgent, detectInAppBrowser } from './inAppBrowser';
import type { InAppBrowser } from './inAppBrowser';

export const AUTH_CALLBACK_PATH = '/auth/callback';

export type AuthError =
  | 'notConfigured'
  | 'unsupportedPlatform'
  | 'inAppBrowser'
  | 'cancelled'
  | 'noCode'
  | 'network'
  | 'unknown';

export type AuthResult = { ok: true } | { ok: false; error: AuthError; inAppBrowser?: InAppBrowser };

export interface AuthDeps {
  client: SupabaseClient | null;
  platform: string;
  origin: string | null;
  userAgent: string | null;
}

function webOrigin(): string | null {
  const loc = (globalThis as { location?: { origin?: string } }).location;
  return typeof loc?.origin === 'string' ? loc.origin : null;
}

function defaultDeps(): AuthDeps {
  return { client: getCloud(), platform: Platform.OS, origin: webOrigin(), userAgent: currentUserAgent() };
}

export function callbackUrl(origin: string): string {
  return `${origin.replace(/\/+$/, '')}${AUTH_CALLBACK_PATH}`;
}

/** Google руу шилжүүлнэ (амжилттай бол хуудас өөрөө солигдоно). */
export async function signInWithGoogle(deps: AuthDeps = defaultDeps()): Promise<AuthResult> {
  if (!deps.client) return { ok: false, error: 'notConfigured' };
  if (deps.platform !== 'web' || !deps.origin) return { ok: false, error: 'unsupportedPlatform' };
  const iab = detectInAppBrowser(deps.userAgent);
  if (iab) return { ok: false, error: 'inAppBrowser', inAppBrowser: iab };
  try {
    const { error } = await deps.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callbackUrl(deps.origin) },
    });
    return error ? { ok: false, error: 'network' } : { ok: true };
  } catch {
    return { ok: false, error: 'network' };
  }
}

/** Callback URL-аас код эсвэл алдааг уншина. */
export function parseCallback(url: string): { code: string | null; error: string | null } {
  try {
    const u = new URL(url);
    const hash = new URLSearchParams(u.hash.startsWith('#') ? u.hash.slice(1) : u.hash);
    return {
      code: u.searchParams.get('code'),
      error: u.searchParams.get('error') ?? hash.get('error'),
    };
  } catch {
    return { code: null, error: null };
  }
}

export async function completeSignIn(url: string, client: SupabaseClient | null = getCloud()): Promise<AuthResult> {
  if (!client) return { ok: false, error: 'notConfigured' };
  const { code, error } = parseCallback(url);
  if (error) return { ok: false, error: error === 'access_denied' ? 'cancelled' : 'unknown' };
  if (!code) return { ok: false, error: 'noCode' };
  try {
    const res = await client.auth.exchangeCodeForSession(code);
    return res.error ? { ok: false, error: 'network' } : { ok: true };
  } catch {
    return { ok: false, error: 'network' };
  }
}

export async function hasSession(client: SupabaseClient | null = getCloud()): Promise<boolean> {
  if (!client) return false;
  try {
    const { data } = await client.auth.getSession();
    return data.session !== null;
  } catch {
    return false;
  }
}

/** Зөвхөн энэ төхөөрөмжөөс гарна (бүртгэл устсан үед сервер рүү хандахгүй). */
export async function signOut(client: SupabaseClient | null = getCloud()): Promise<void> {
  if (!client) return;
  try {
    await client.auth.signOut({ scope: 'local' });
  } catch {
    // сүлжээгүй байсан ч локал session-ийг цэвэрлэнэ
  }
}
