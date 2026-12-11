// Үүлэн бүртгэл: бүх бичилт SECURITY DEFINER RPC-ээр (supabase/migrations/0001_avatar.sql).
// Клиент эрдэнэ, хувцсыг шууд бичиж чадахгүй (RLS). Энд зөвхөн алхмын дугаар, барааны id, дүрийн тохиргоо илгээнэ.

import { parseAvatarConfig } from '../avatar/catalog';
import type { AvatarConfig, Slot } from '../avatar/types';
import { CATEGORIES, emptyEquipped } from '../avatar/types';
import type { LedgerKind, StepNumber } from '../economy/rules';
import { isStepNumber } from '../economy/rules';
import type { AccountError, AccountRepo, AccountSnapshot, Gain, RepoResult } from './types';

/** supabase-js-ийн бидэнд хэрэгтэй хэсэг (тестэд хуурамчаар солино). */
export interface RpcClient {
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>;
}

const ERRORS: readonly AccountError[] = [
  'not_found',
  'owned',
  'insufficient',
  'not_owned',
  'wrong_slot',
  'invalid',
  'disabled',
  'auth',
];

const KINDS: readonly LedgerKind[] = ['welcome', 'step', 'all_steps', 'total_days', 'purchase', 'test_grant'];

function obj(v: unknown): Record<string, unknown> | null {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

/** RPC-ийн `state` jsonb → AccountSnapshot. Профайлгүй бол avatar = null. */
export function parseState(v: unknown): AccountSnapshot | null {
  const s = obj(v);
  if (!s) return null;
  const eq = obj(s.equipped) ?? {};
  const equipped = emptyEquipped();
  for (const slot of CATEGORIES) {
    const x = eq[slot];
    equipped[slot] = typeof x === 'string' ? x : null;
  }
  return {
    mode: 'cloud',
    displayName: typeof s.display_name === 'string' ? s.display_name : null,
    avatar: parseAvatarConfig(s.avatar_config),
    balance: typeof s.balance === 'number' ? s.balance : 0,
    owned: Array.isArray(s.owned) ? s.owned.filter((x): x is string => typeof x === 'string') : [],
    equipped,
    welcomeClaimed: s.welcome_claimed === true,
    totalDays: typeof s.total_days === 'number' ? s.total_days : 0,
  };
}

function parseGains(v: unknown): Gain[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((g): Gain[] => {
    const o = obj(g);
    if (!o || typeof o.ref !== 'string' || typeof o.amount !== 'number') return [];
    const kind = KINDS.find((k) => k === o.kind);
    return kind ? [{ kind, ref: o.ref, amount: o.amount }] : [];
  });
}

export function parseRpcResult(data: unknown): RepoResult {
  const o = obj(data);
  if (!o) return { ok: false, error: 'unknown' };
  if (o.ok !== true) {
    const err = ERRORS.find((e) => e === o.error);
    return { ok: false, error: err ?? 'unknown' };
  }
  const snapshot = parseState(o.state);
  if (!snapshot) return { ok: false, error: 'unknown' };
  return { ok: true, gained: parseGains(o.gained), snapshot };
}

function mapError(e: { code?: string; message?: string }): AccountError {
  if (e.code === '28000' || e.code === 'PGRST301' || /not_authenticated|JWT/i.test(e.message ?? '')) return 'auth';
  if (!e.code) return 'network';
  return 'unknown';
}

export function createSupabaseAccountRepo(client: RpcClient): AccountRepo {
  const call = async (fn: string, args?: Record<string, unknown>): Promise<RepoResult> => {
    try {
      const { data, error } = await client.rpc(fn, args);
      if (error) return { ok: false, error: mapError(error) };
      return parseRpcResult(data);
    } catch {
      return { ok: false, error: 'network' };
    }
  };

  return {
    mode: 'cloud',
    load: async () => {
      const r = await call('my_state');
      return r.ok ? r.snapshot : null;
    },
    saveProfile: (name: string, avatar: AvatarConfig) =>
      call('save_profile', { name, avatar_config: avatar }),
    claimWelcome: () => call('claim_welcome'),
    claimStep: async (step: StepNumber) => {
      if (!isStepNumber(step)) return { ok: false, error: 'invalid' };
      return call('claim_step', { step });
    },
    buyItem: (itemId: string) => call('buy_item', { item_id: itemId }),
    equip: (slot: Slot, itemId: string | null) => call('equip', { slot, item_id: itemId }),
    testGrant: () => call('dev_grant'),
    deleteAll: async () => {
      try {
        const { data, error } = await client.rpc('delete_my_account');
        if (error) return { ok: false, error: mapError(error) };
        return obj(data)?.ok === true ? { ok: true } : { ok: false, error: 'unknown' };
      } catch {
        return { ok: false, error: 'network' };
      }
    },
  };
}
