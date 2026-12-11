// "Нэвтрэхгүйгээр турших": дүр, эрдэнэ, хувцас зөвхөн энэ төхөөрөмж дээр (localStorage / санах ой).
// Эдийн засгийн дүрэм src/economy-ээс (үүлтэй яг ижил).
// Нэвтэрсний дараа энэ өгөгдлийг үүл рүү шилжүүлэхгүй (PM 12/11: хууран мэхлэх эрсдэл).

import { applyEquip, catalog as defaultCatalog, getItem, parseAvatarConfig } from '../avatar/catalog';
import type { AvatarConfig, Catalog, Equipped, Slot } from '../avatar/types';
import { CATEGORIES, emptyEquipped } from '../avatar/types';
import { memoryStore } from '../db/localStorage';
import type { KeyValueStore } from '../db/localStorage';
import type { LedgerEntry, StepNumber } from '../economy/rules';
import {
  activeDays,
  balance,
  planPurchase,
  planStepClaim,
  planTestGrant,
  planWelcome,
  ubDayKey,
} from '../economy/rules';
import type { AccountRepo, AccountSnapshot, Gain, RepoResult } from './types';

export const ACCOUNT_STORAGE_KEY = 'amar.account.v1';

export interface LocalAccountData {
  version: 1;
  profile: { name: string; avatar: AvatarConfig } | null;
  ledger: LedgerEntry[];
  owned: string[];
  equipped: Equipped;
}

export function emptyAccount(): LocalAccountData {
  return { version: 1, profile: null, ledger: [], owned: [], equipped: emptyEquipped() };
}

const KINDS = new Set(['welcome', 'step', 'all_steps', 'total_days', 'purchase', 'test_grant']);

function isEntry(v: unknown): v is LedgerEntry {
  if (typeof v !== 'object' || v === null) return false;
  const e = v as Record<string, unknown>;
  return (
    typeof e.kind === 'string' &&
    KINDS.has(e.kind) &&
    typeof e.ref === 'string' &&
    typeof e.day === 'string' &&
    typeof e.amount === 'number' &&
    Number.isInteger(e.amount)
  );
}

/** Хадгалсан өгөгдлийг уншина. Хувилбар өөр эсвэл эвдэрсэн бол хоосон (ирээдүйн хувилбарт migrate энд нэмнэ). */
export function parseAccount(raw: string | null): LocalAccountData {
  if (!raw) return emptyAccount();
  try {
    const d = JSON.parse(raw) as Record<string, unknown>;
    if (d.version !== 1) return emptyAccount();
    const p = d.profile as Record<string, unknown> | null | undefined;
    const avatar = p ? parseAvatarConfig(p.avatar) : null;
    const profile = p && typeof p.name === 'string' && avatar ? { name: p.name, avatar } : null;
    const eq = (d.equipped ?? {}) as Record<string, unknown>;
    const equipped = emptyEquipped();
    for (const slot of CATEGORIES) {
      const v = eq[slot];
      equipped[slot] = typeof v === 'string' ? v : null;
    }
    return {
      version: 1,
      profile,
      ledger: Array.isArray(d.ledger) ? d.ledger.filter(isEntry) : [],
      owned: Array.isArray(d.owned) ? d.owned.filter((x): x is string => typeof x === 'string') : [],
      equipped,
    };
  } catch {
    return emptyAccount();
  }
}

function defaultStore(): KeyValueStore {
  const g = globalThis as { localStorage?: KeyValueStore };
  try {
    if (g.localStorage) return g.localStorage;
  } catch {
    // санах ой руу
  }
  return memoryStore();
}

export function snapshotOf(d: LocalAccountData): AccountSnapshot {
  return {
    mode: 'local',
    displayName: d.profile?.name ?? null,
    avatar: d.profile?.avatar ?? null,
    balance: balance(d.ledger),
    owned: [...d.owned],
    equipped: { ...d.equipped },
    welcomeClaimed: d.ledger.some((e) => e.kind === 'welcome'),
    totalDays: activeDays(d.ledger),
  };
}

export interface LocalRepoOptions {
  store?: KeyValueStore;
  now?: () => Date;
  catalog?: Catalog;
  testMode?: boolean;
}

export function createLocalAccountRepo(opts: LocalRepoOptions = {}): AccountRepo {
  const store = opts.store ?? defaultStore();
  const now = opts.now ?? (() => new Date());
  const cat = opts.catalog ?? defaultCatalog;
  const read = () => parseAccount(store.getItem(ACCOUNT_STORAGE_KEY));
  const write = (d: LocalAccountData) => store.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(d));

  const commit = (d: LocalAccountData, entries: LedgerEntry[]): RepoResult => {
    const next = { ...d, ledger: [...d.ledger, ...entries] };
    write(next);
    const gained: Gain[] = entries.map(({ kind, ref, amount }) => ({ kind, ref, amount }));
    return { ok: true, gained, snapshot: snapshotOf(next) };
  };

  return {
    mode: 'local',
    load: async () => snapshotOf(read()),
    saveProfile: async (name, avatar) => {
      const valid = parseAvatarConfig(avatar);
      if (!valid || !name) return { ok: false, error: 'invalid' };
      return commit({ ...read(), profile: { name, avatar: valid } }, []);
    },
    claimWelcome: async () => {
      const d = read();
      return commit(d, planWelcome(d.ledger));
    },
    claimStep: async (step: StepNumber) => {
      const d = read();
      return commit(d, planStepClaim(d.ledger, step, ubDayKey(now())));
    },
    buyItem: async (itemId) => {
      const d = read();
      const plan = planPurchase(d.ledger, d.owned, getItem(itemId, cat), ubDayKey(now()));
      if (!plan.ok) return { ok: false, error: plan.error };
      return commit({ ...d, owned: [...d.owned, plan.itemId] }, plan.entries);
    },
    equip: async (slot: Slot, itemId) => {
      const d = read();
      const res = applyEquip(d.equipped, slot, itemId, d.owned, cat);
      if (!res.ok) return { ok: false, error: res.error };
      return commit({ ...d, equipped: res.equipped }, []);
    },
    testGrant: async () => {
      if (!opts.testMode) return { ok: false, error: 'disabled' };
      const d = read();
      return commit(d, planTestGrant(d.ledger, ubDayKey(now())));
    },
    deleteAll: async () => {
      store.removeItem(ACCOUNT_STORAGE_KEY);
      return { ok: true };
    },
  };
}
