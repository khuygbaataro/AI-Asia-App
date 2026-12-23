// Бүртгэл, дүр, эрдэнэ, хувцасны төлөв (Zustand). Сэтгэлзүйн өгөгдөл энд байхгүй (тэр нь src/state/store.ts, утсан дээр).
// Горим: 'none' (сонгоогүй) | 'local' (нэвтрэхгүйгээр турших) | 'cloud' (Google + Supabase).
// Зочин → бүртгэл шилжүүлэлт прототипт байхгүй (PM 12/11): нэвтэрвэл үүлэн бүртгэл шинээр (120 эрдэнэ) эхэлнэ.

import { create } from 'zustand';

import { clearCloudConsent } from '../account/consentStore';
import type { AccountError, AccountRepo, AccountSnapshot, Gain, RepoResult } from '../account/types';
import { createLocalAccountRepo } from '../account/localRepo';
import { createSupabaseAccountRepo } from '../account/supabaseRepo';
import type { NameCheck } from '../avatar/name';
import { validateAvatarName } from '../avatar/name';
import type { AvatarConfig, Slot } from '../avatar/types';
import * as auth from '../cloud/auth';
import type { AuthResult } from '../cloud/auth';
import { getCloud } from '../cloud/client';
import { isTestMode } from '../cloud/config';
import { memoryStore } from '../db/localStorage';
import type { KeyValueStore } from '../db/localStorage';
import type { StepNumber } from '../economy/rules';
import { useProFlow } from './proFlow';
import { useProState } from './pro';

export type Mode = 'none' | 'local' | 'cloud';

export const MODE_STORAGE_KEY = 'amar.account.mode';

/** Crisis дэлгэцийн дараа энэ хугацаанд эрдэнэ, гялбаа харуулахгүй. Эрдэнэ өөрөө бүртгэгдсэн хэвээр. */
export const QUIET_AFTER_CRISIS_MS = 30 * 60 * 1000;

export function canCelebrate(crisisAt: number | null, now: number): boolean {
  return crisisAt === null || now - crisisAt >= QUIET_AFTER_CRISIS_MS;
}

export interface CloudConsent {
  cloud: boolean;
  abroad: boolean;
}

export type ActionResult = { ok: true; gained: Gain[] } | { ok: false; error: AccountError | 'noAccount' };

export type SaveProfileResult = ActionResult | { ok: false; error: 'name'; name: Exclude<NameCheck, { ok: true }> };

export type SignInResult = AuthResult | { ok: false; error: 'consentRequired' };

export type DeleteResult = 'deleted' | 'failed';

export interface AccountDeps {
  kv: KeyValueStore;
  local: AccountRepo;
  /** Нэвтэрсэн үед үүлэн repo. Тохиргоогүй бол null. */
  cloud: () => AccountRepo | null;
  cloudConfigured: () => boolean;
  signInWithGoogle: () => Promise<AuthResult>;
  completeSignIn: (url: string) => Promise<AuthResult>;
  hasSession: () => Promise<boolean>;
  signOut: () => Promise<void>;
  /** Гарах, зөвшөөрөл цуцлахад Pro-гийн утсан дээрх өгөгдлийг (зураг, хэмжээ, AI дүр) цэвэрлэнэ. */
  clearPro?: () => void;
  /** Гарсны дараа (эсвэл цуцалсны дараа) нэвтрэх хүнээс үүлний зөвшөөрлийг дахин асууна. */
  clearConsent?: () => void;
  testMode: boolean;
  now: () => number;
}

export interface AccountState {
  mode: Mode;
  ready: boolean;
  cloudConfigured: boolean;
  testMode: boolean;
  snapshot: AccountSnapshot | null;
  /** Сүүлд авсан эрдэнэ (toast-д). Crisis-ийн дараа celebrate=false. */
  lastGains: Gain[];
  celebrate: boolean;
  crisisAt: number | null;

  init(): Promise<void>;
  refresh(): Promise<void>;
  startGuest(): Promise<void>;
  signInWithGoogle(consent: CloudConsent): Promise<SignInResult>;
  finishSignIn(url: string): Promise<AuthResult>;
  saveProfile(rawName: string, avatar: AvatarConfig): Promise<SaveProfileResult>;
  claimStep(step: StepNumber): Promise<ActionResult>;
  buy(itemId: string): Promise<ActionResult>;
  equip(slot: Slot, itemId: string | null): Promise<ActionResult>;
  testGrant(): Promise<ActionResult>;
  clearGains(): void;
  markCrisis(): void;
  /** Энэ төхөөрөмжөөс гарна. Үүлэн өгөгдөл хэвээр. */
  signOut(): Promise<void>;
  /** Гадаад руу дамжуулах зөвшөөрлөө цуцлах: үүлэн өгөгдөл устна, утсан дээрх сэтгэлзүйн өгөгдөл хэвээр. */
  withdrawCloud(): Promise<DeleteResult>;
  /** Бүртгэл (үүл бол delete_my_account) + локал дүр, эрдэнэ устгана. */
  deleteAccount(): Promise<DeleteResult>;
}

function readMode(kv: KeyValueStore): Mode {
  const v = kv.getItem(MODE_STORAGE_KEY);
  return v === 'local' || v === 'cloud' ? v : 'none';
}

export function createAccountStore(deps: AccountDeps) {
  return create<AccountState>((set, get) => {
    const repo = (): AccountRepo | null => {
      const m = get().mode;
      if (m === 'local') return deps.local;
      if (m === 'cloud') return deps.cloud();
      return null;
    };

    const setMode = (mode: Mode) => {
      if (mode === 'none') deps.kv.removeItem(MODE_STORAGE_KEY);
      else deps.kv.setItem(MODE_STORAGE_KEY, mode);
      set({ mode });
    };

    const apply = (r: RepoResult): ActionResult => {
      if (!r.ok) return r;
      const celebrate = r.gained.length > 0 && canCelebrate(get().crisisAt, deps.now());
      set({ snapshot: r.snapshot, lastGains: r.gained, celebrate });
      return { ok: true, gained: r.gained };
    };

    const run = async (fn: (r: AccountRepo) => Promise<RepoResult>): Promise<ActionResult> => {
      const r = repo();
      if (!r) return { ok: false, error: 'noAccount' };
      return apply(await fn(r));
    };

    return {
      mode: 'none',
      ready: false,
      cloudConfigured: deps.cloudConfigured(),
      testMode: deps.testMode,
      snapshot: null,
      lastGains: [],
      celebrate: false,
      crisisAt: null,

      init: async () => {
        let mode = readMode(deps.kv);
        if (deps.cloudConfigured() && (await deps.hasSession())) mode = 'cloud';
        else if (mode === 'cloud') mode = 'local';
        // Нэвтрэлтийг эхэнд асуухгүй (12/24): өгөгдмөл нь локал горим, нэвтрэхийг дараа санал болгоно.
        if (mode === 'none') mode = 'local';
        setMode(mode);
        await get().refresh();
        set({ ready: true });
      },

      refresh: async () => {
        const r = repo();
        set({ snapshot: r ? await r.load() : null });
      },

      startGuest: async () => {
        setMode('local');
        await get().refresh();
      },

      signInWithGoogle: async (consent) => {
        if (!consent.cloud || !consent.abroad) return { ok: false, error: 'consentRequired' };
        return deps.signInWithGoogle();
      },

      finishSignIn: async (url) => {
        const res = await deps.completeSignIn(url);
        if (res.ok) {
          setMode('cloud');
          await get().refresh();
        }
        return res;
      },

      saveProfile: async (rawName, avatar) => {
        // Нэрийг утсан дээр шалгана. Crisis / хориотой бол сүлжээ рүү юу ч илгээхгүй, хадгалахгүй.
        const check = validateAvatarName(rawName);
        if (!check.ok) return { ok: false, error: 'name', name: check };
        const r = repo();
        if (!r) return { ok: false, error: 'noAccount' };
        const saved = apply(await r.saveProfile(check.name, avatar));
        if (!saved.ok || get().snapshot?.welcomeClaimed) return saved;
        const welcome = apply(await r.claimWelcome());
        return welcome.ok ? { ok: true, gained: [...saved.gained, ...welcome.gained] } : saved;
      },

      claimStep: (step) => run((r) => r.claimStep(step)),
      buy: (itemId) => run((r) => r.buyItem(itemId)),
      equip: (slot, itemId) => run((r) => r.equip(slot, itemId)),
      testGrant: async () => {
        if (!deps.testMode) return { ok: false, error: 'disabled' };
        return run((r) => r.testGrant());
      },

      clearGains: () => set({ lastGains: [], celebrate: false }),

      markCrisis: () => set({ crisisAt: deps.now(), celebrate: false, lastGains: [] }),

      signOut: async () => {
        if (get().mode === 'cloud') await deps.signOut();
        deps.clearPro?.();
        deps.clearConsent?.();
        // Нэвтрэхгүйгээр үргэлжилнэ.
        setMode('local');
        set({ lastGains: [], celebrate: false });
        await get().refresh();
      },

      withdrawCloud: async () => {
        const cloud = get().mode === 'cloud' ? deps.cloud() : null;
        if (cloud) {
          const res = await cloud.deleteAll();
          if (!res.ok) return 'failed';
          await deps.signOut();
        }
        deps.clearPro?.();
        deps.clearConsent?.();
        // Нэвтрэхгүйгээр үргэлжилнэ.
        setMode('local');
        set({ lastGains: [], celebrate: false });
        await get().refresh();
        return 'deleted';
      },

      deleteAccount: async () => {
        if (get().mode === 'cloud') {
          const cloud = deps.cloud();
          if (cloud) {
            const res = await cloud.deleteAll();
            if (!res.ok) return 'failed';
          }
          await deps.signOut();
        }
        await deps.local.deleteAll();
        setMode('none');
        set({ snapshot: null, lastGains: [], celebrate: false });
        return 'deleted';
      },
    };
  });
}

function defaultKv(): KeyValueStore {
  const g = globalThis as { localStorage?: KeyValueStore };
  try {
    if (g.localStorage) return g.localStorage;
  } catch {
    // санах ой руу
  }
  return memoryStore();
}

const testMode = isTestMode();

export const useAccount = createAccountStore({
  kv: defaultKv(),
  local: createLocalAccountRepo({ testMode }),
  cloud: () => {
    const c = getCloud();
    return c ? createSupabaseAccountRepo(c) : null;
  },
  cloudConfigured: () => getCloud() !== null,
  signInWithGoogle: () => auth.signInWithGoogle(),
  completeSignIn: (url) => auth.completeSignIn(url),
  hasSession: () => auth.hasSession(),
  signOut: () => auth.signOut(),
  clearPro: () => {
    useProState.getState().clear();
    useProFlow.getState().reset();
  },
  clearConsent: () => clearCloudConsent(),
  testMode,
  now: () => Date.now(),
});
