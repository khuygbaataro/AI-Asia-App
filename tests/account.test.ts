import { createLocalAccountRepo, ACCOUNT_STORAGE_KEY, parseAccount } from '../src/account/localRepo';
import { createSupabaseAccountRepo, parseRpcResult } from '../src/account/supabaseRepo';
import type { RpcClient } from '../src/account/supabaseRepo';
import { catalog } from '../src/avatar/catalog';
import type { AvatarConfig } from '../src/avatar/types';
import type { AuthDeps } from '../src/cloud/auth';
import { callbackUrl, completeSignIn, parseCallback, signInWithGoogle } from '../src/cloud/auth';
import { cloudConfig, isTestMode } from '../src/cloud/config';
import { detectInAppBrowser } from '../src/cloud/inAppBrowser';
import { createLocalStorageRepository, memoryStore } from '../src/db';
import type { KeyValueStore } from '../src/db/localStorage';
import { requiredRoute, ROUTES } from '../src/screens/flows';
import type { AccountDeps } from '../src/state/account';
import { MODE_STORAGE_KEY, QUIET_AFTER_CRISIS_MS, canCelebrate, createAccountStore } from '../src/state/account';
import { deleteAllMyDataWith } from '../src/state/deleteAll';
import { createAppStore } from '../src/state/store';

const avatar: AvatarConfig = {
  version: 1, gender: 'male', age: 'young', body: 'broad', skin: 'skin2',
  hairStyle: 'hair1', hairColor: 'black', eyes: 'brown',
};

// 2026-12-10 12:00 УБ
let nowMs = Date.parse('2026-12-10T04:00:00Z');
const now = () => new Date(nowMs);
const nextDay = () => {
  nowMs += 86_400_000;
};

function localRepo(store: KeyValueStore = memoryStore(), testMode = true) {
  return createLocalAccountRepo({ store, now, testMode });
}

describe('LocalRepo (нэвтрэхгүйгээр турших)', () => {
  beforeEach(() => {
    nowMs = Date.parse('2026-12-10T04:00:00Z');
  });

  it('дүр хадгалж, эхлэл, алхам, худалдан авалт, өмсөх бүтэн урсгал', async () => {
    const store = memoryStore();
    const repo = localRepo(store);
    expect((await repo.load())?.avatar).toBeNull();

    const saved = await repo.saveProfile('Саран', avatar);
    expect(saved.ok && saved.snapshot.displayName).toBe('Саран');

    const w = await repo.claimWelcome();
    expect(w.ok && w.snapshot.balance).toBe(120);
    expect((await repo.claimWelcome()).ok && (await repo.load())?.balance).toBe(120);

    for (const s of [1, 2, 3] as const) await repo.claimStep(s);
    expect((await repo.load())?.balance).toBe(160);

    const item = catalog.items.find((i) => i.price === 100 && i.category === 'deel');
    if (!item) throw new Error('catalog');
    const b = await repo.buyItem(item.id);
    expect(b.ok && b.snapshot.balance).toBe(60);
    expect(b.ok && b.snapshot.owned).toContain(item.id);
    expect(await repo.buyItem(item.id)).toEqual({ ok: false, error: 'owned' });

    const e = await repo.equip('deel', item.id);
    expect(e.ok && e.snapshot.equipped.deel).toBe(item.id);

    // Дахин ачаалахад (шинэ repo, ижил хадгалалт) хэвээр.
    const again = await localRepo(store).load();
    expect(again).toMatchObject({ balance: 60, displayName: 'Саран', welcomeClaimed: true, totalDays: 1 });
  });

  it('эрдэнэ хүрэхгүй бол хасахгүй', async () => {
    const repo = localRepo();
    const item = catalog.items.find((i) => i.price === 180);
    if (!item) throw new Error('catalog');
    expect(await repo.buyItem(item.id)).toEqual({ ok: false, error: 'insufficient' });
    expect((await repo.load())?.balance).toBe(0);
  });

  it('нийт өдрийн шат, алгассан өдөр хасалтгүй', async () => {
    const repo = localRepo();
    await repo.claimStep(1);
    nextDay();
    nextDay(); // алгассан өдөр
    await repo.claimStep(2);
    nextDay();
    const r = await repo.claimStep(3);
    expect(r.ok && r.gained.map((g) => g.ref)).toEqual(['step_3', 'total_3']);
    expect((await repo.load())?.balance).toBe(30 + 30);
  });

  it('туршилтын +200 зөвхөн туршилтын горимд', async () => {
    expect(await localRepo(memoryStore(), false).testGrant()).toEqual({ ok: false, error: 'disabled' });
    const r = await localRepo().testGrant();
    expect(r.ok && r.snapshot.balance).toBe(200);
  });

  it('буруу дүрийн тохиргоо хадгалахгүй', async () => {
    const bad = { ...avatar, height: 180 } as unknown as AvatarConfig;
    expect(await localRepo().saveProfile('Саран', bad)).toEqual({ ok: false, error: 'invalid' });
  });

  it('бүгдийг устгана, эвдэрсэн өгөгдөл → хоосон', async () => {
    const store = memoryStore();
    const repo = localRepo(store);
    await repo.claimWelcome();
    await repo.deleteAll();
    expect(store.getItem(ACCOUNT_STORAGE_KEY)).toBeNull();
    expect(parseAccount('{bad').ledger).toEqual([]);
    expect(parseAccount(JSON.stringify({ version: 9 })).ledger).toEqual([]);
  });
});

describe('SupabaseRepo: зөвхөн хамгийн бага мэдээлэл илгээнэ', () => {
  const state = { display_name: 'Саран', avatar_config: avatar, balance: 130, owned: [], equipped: {}, welcome_claimed: true, total_days: 1 };
  function fake() {
    const calls: { fn: string; args?: Record<string, unknown> }[] = [];
    const client: RpcClient = {
      rpc: (fn, args) => {
        calls.push({ fn, args });
        return Promise.resolve({
          data: { ok: true, gained: [{ kind: 'step', ref: 'step_2', amount: 10 }], state },
          error: null,
        });
      },
    };
    return { calls, client };
  }

  it('claim_step зөвхөн алхмын дугаар авна', async () => {
    const { calls, client } = fake();
    const r = await createSupabaseAccountRepo(client).claimStep(2);
    expect(calls).toEqual([{ fn: 'claim_step', args: { step: 2 } }]);
    expect(r.ok && r.gained).toEqual([{ kind: 'step', ref: 'step_2', amount: 10 }]);
    expect(r.ok && r.snapshot).toMatchObject({ mode: 'cloud', balance: 130, displayName: 'Саран' });
  });

  it('RPC-ийн нэр, аргумент', async () => {
    const { calls, client } = fake();
    const repo = createSupabaseAccountRepo(client);
    await repo.buyItem('top-tshirt-red');
    await repo.equip('top', null);
    await repo.saveProfile('Саран', avatar);
    await repo.testGrant();
    await repo.claimWelcome();
    expect(calls.map((c) => [c.fn, c.args])).toEqual([
      ['buy_item', { item_id: 'top-tshirt-red' }],
      ['equip', { slot: 'top', item_id: null }],
      ['save_profile', { name: 'Саран', avatar_config: avatar }],
      ['dev_grant', undefined],
      ['claim_welcome', undefined],
    ]);
  });

  it('алдааг зураглана', async () => {
    expect(parseRpcResult({ ok: false, error: 'insufficient' })).toEqual({ ok: false, error: 'insufficient' });
    expect(parseRpcResult({ ok: false, error: 'weird' })).toEqual({ ok: false, error: 'unknown' });
    expect(parseRpcResult(null)).toEqual({ ok: false, error: 'unknown' });
    const offline: RpcClient = { rpc: () => Promise.reject(new Error('offline')) };
    expect(await createSupabaseAccountRepo(offline).claimStep(1)).toEqual({ ok: false, error: 'network' });
    const noAuth: RpcClient = {
      rpc: () => Promise.resolve({ data: null, error: { code: '28000', message: 'not_authenticated' } }),
    };
    expect(await createSupabaseAccountRepo(noAuth).buyItem('x')).toEqual({ ok: false, error: 'auth' });
  });
});

function deps(over: Partial<AccountDeps> = {}): AccountDeps & { kv: KeyValueStore } {
  return {
    kv: memoryStore(),
    local: localRepo(),
    cloud: () => null,
    cloudConfigured: () => false,
    signInWithGoogle: async () => ({ ok: false, error: 'notConfigured' }),
    completeSignIn: async () => ({ ok: false, error: 'notConfigured' }),
    hasSession: async () => false,
    signOut: async () => undefined,
    testMode: true,
    now: () => nowMs,
    ...over,
  };
}

describe('бүртгэлийн төлөв (useAccount)', () => {
  it('Supabase тохируулаагүй бол локал горим өгөгдмөл', async () => {
    const d = deps();
    const s = createAccountStore(d);
    await s.getState().init();
    expect(s.getState()).toMatchObject({ mode: 'local', ready: true, cloudConfigured: false });
    expect(d.kv.getItem(MODE_STORAGE_KEY)).toBe('local');
  });

  it('тохируулсан, session-гүй бол нэвтрэхгүйгээр эхэлнэ; session-тэй бол үүл', async () => {
    const a = createAccountStore(deps({ cloudConfigured: () => true }));
    await a.getState().init();
    expect(a.getState().mode).toBe('local');
    expect((await a.getState().claimStep(1)).ok).toBe(true);
    const b = createAccountStore(deps({ cloudConfigured: () => true, hasSession: async () => true }));
    await b.getState().init();
    expect(b.getState().mode).toBe('cloud');
  });

  it('нэвтрэхэд хоёр зөвшөөрөл заавал; тохиргоогүй бол notConfigured', async () => {
    const s = createAccountStore(deps());
    expect(await s.getState().signInWithGoogle({ cloud: true, abroad: false })).toEqual({ ok: false, error: 'consentRequired' });
    expect(await s.getState().signInWithGoogle({ cloud: true, abroad: true })).toEqual({ ok: false, error: 'notConfigured' });
  });

  it('дүр хадгалахад эхлэлийн 120 автоматаар', async () => {
    const s = createAccountStore(deps());
    await s.getState().init();
    const r = await s.getState().saveProfile('  Саран  ', avatar);
    expect(r.ok && r.gained).toEqual([{ kind: 'welcome', ref: 'welcome', amount: 120 }]);
    expect(s.getState().snapshot).toMatchObject({ displayName: 'Саран', balance: 120 });
    expect(s.getState().celebrate).toBe(true);
    // дахин хадгалахад дахин олгохгүй
    const r2 = await s.getState().saveProfile('Саран', avatar);
    expect(r2.ok && r2.gained).toEqual([]);
  });

  it('crisis нэр: хадгалахгүй, repo руу юу ч дамжихгүй', async () => {
    const local = localRepo();
    const spy = jest.spyOn(local, 'saveProfile');
    const s = createAccountStore(deps({ local }));
    await s.getState().init();
    const r = await s.getState().saveProfile('амиа хорлох', avatar);
    expect(r).toMatchObject({ ok: false, error: 'name', name: { error: 'crisis' } });
    expect(spy).not.toHaveBeenCalled();
    expect(s.getState().snapshot?.displayName).toBeNull();
  });

  it('crisis дэлгэцийн дараа гялбаа харуулахгүй, эрдэнэ бүртгэгдсэн хэвээр', async () => {
    const s = createAccountStore(deps());
    await s.getState().init();
    s.getState().markCrisis();
    const r = await s.getState().claimStep(1);
    expect(r.ok).toBe(true);
    expect(s.getState().celebrate).toBe(false);
    expect(s.getState().snapshot?.balance).toBe(10);
    expect(canCelebrate(nowMs, nowMs + QUIET_AFTER_CRISIS_MS)).toBe(true);
    expect(canCelebrate(nowMs, nowMs + 1000)).toBe(false);
  });

  it('туршилтын горим унтраалттай бол +200 хаалттай', async () => {
    const s = createAccountStore(deps({ testMode: false }));
    await s.getState().init();
    expect(await s.getState().testGrant()).toEqual({ ok: false, error: 'disabled' });
  });

  it('үүлэн устгалт амжилтгүй бол юуг ч устгахгүй', async () => {
    const failing = {
      ...localRepo(),
      mode: 'cloud' as const,
      deleteAll: async () => ({ ok: false as const, error: 'network' as const }),
    };
    const signOut = jest.fn(async () => undefined);
    const s = createAccountStore(deps({ cloudConfigured: () => true, hasSession: async () => true, cloud: () => failing, signOut }));
    await s.getState().init();
    const clearLocal = jest.fn(async () => undefined);
    const res = await deleteAllMyDataWith({ deleteAccount: () => s.getState().deleteAccount(), clearLocal });
    expect(res).toBe('failed');
    expect(clearLocal).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
    expect(s.getState().mode).toBe('cloud');
  });

  it('устгалт: үүл + локал бүгд, гарна', async () => {
    const cloudDelete = jest.fn(async () => ({ ok: true as const }));
    const cloudRepo = { ...localRepo(), mode: 'cloud' as const, deleteAll: cloudDelete };
    const local = localRepo();
    await local.claimWelcome();
    const signOut = jest.fn(async () => undefined);
    const d = deps({ local, cloudConfigured: () => true, hasSession: async () => true, cloud: () => cloudRepo, signOut });
    const s = createAccountStore(d);
    await s.getState().init();
    const clearLocal = jest.fn(async () => undefined);
    expect(await deleteAllMyDataWith({ deleteAccount: () => s.getState().deleteAccount(), clearLocal })).toBe('deleted');
    expect(cloudDelete).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(clearLocal).toHaveBeenCalledTimes(1);
    expect((await local.load())?.balance).toBe(0);
    expect(d.kv.getItem(MODE_STORAGE_KEY)).toBeNull();
  });
});

describe('гарах, зөвшөөрөл цуцлах: Pro-гийн өгөгдөл арилна', () => {
  it('signOut clearPro дуудна', async () => {
    const clearPro = jest.fn();
    const s = createAccountStore(deps({ clearPro }));
    await s.getState().init();
    await s.getState().signOut();
    expect(clearPro).toHaveBeenCalledTimes(1);
  });

  it('withdrawCloud амжилттай бол clearPro, амжилтгүй бол үгүй', async () => {
    const clearPro = jest.fn();
    const ok = { ...localRepo(), mode: 'cloud' as const, deleteAll: async () => ({ ok: true as const }) };
    const bad = { ...localRepo(), mode: 'cloud' as const, deleteAll: async () => ({ ok: false as const, error: 'network' as const }) };
    const a = createAccountStore(deps({ cloudConfigured: () => true, hasSession: async () => true, cloud: () => ok, clearPro }));
    await a.getState().init();
    expect(await a.getState().withdrawCloud()).toBe('deleted');
    expect(clearPro).toHaveBeenCalledTimes(1);
    const b = createAccountStore(deps({ cloudConfigured: () => true, hasSession: async () => true, cloud: () => bad, clearPro }));
    await b.getState().init();
    expect(await b.getState().withdrawCloud()).toBe('failed');
    expect(clearPro).toHaveBeenCalledTimes(1);
  });

  it('үнэхээр Pro төлвийг цэвэрлэнэ (useProState + useProFlow)', () => {
    const { useProState } = require('../src/state/pro');
    const { useProFlow } = require('../src/state/proFlow');
    useProState.getState().updateMeasurements({ heightCm: 170 });
    useProFlow.getState().setConsented(true);
    useProState.getState().clear();
    useProFlow.getState().reset();
    expect(useProState.getState().measurements.heightCm).toBeUndefined();
    expect(useProFlow.getState().consented).toBe(false);
  });
});

describe('өдрийн алхам → эрдэнэ hook', () => {
  it('зөвхөн алхмын дугаар дамжина, mood/тэмдэглэлийн агуулга биш', async () => {
    const seen: unknown[][] = [];
    const app = createAppStore(createLocalStorageRepository(memoryStore()), {
      onStepDone: (...args: unknown[]) => {
        seen.push(args);
      },
    });
    await app.getState().addMood({ id: 'm', at: '2026-12-10T04:00:00Z', moodId: 'medehgui', sleep: null, stress: null, note: 'нууц' });
    await app.getState().addExercise({
      id: 's', at: '2026-12-10T04:00:00Z', moodId: 'uur', moodEntryId: null, exerciseId: 'e',
      before: null, after: null, helped: null, completedAt: null,
    });
    await app.getState().updateExercise('s', { before: 3 }); // алхам биш
    await app.getState().updateExercise('s', { completedAt: '2026-12-10T04:02:00Z' });
    await app.getState().addJournal({ id: 'j', at: '2026-12-10T04:05:00Z', topic: null, text: 'a' });
    await app.getState().addTest({
      id: 't', at: '2026-12-10T04:06:00Z', testId: 'gad7', answers: [], risk: false,
      result: {} as never,
    });
    expect(seen).toEqual([[1], [2], [3]]);
  });

  it('hook алдаа гаргавал алхам хадгалагдсан хэвээр', async () => {
    const app = createAppStore(createLocalStorageRepository(memoryStore()), {
      onStepDone: () => {
        throw new Error('boom');
      },
    });
    await app.getState().addJournal({ id: 'j', at: '2026-12-10T04:05:00Z', topic: null, text: 'a' });
    expect(app.getState().data.journal).toHaveLength(1);
  });
});

describe('cloud туслахууд', () => {
  it('env дутуу бол локал горим', () => {
    expect(cloudConfig({})).toBeNull();
    expect(cloudConfig({ url: 'https://x.supabase.co', key: '' })).toBeNull();
    expect(cloudConfig({ url: 'not a url', key: 'k' })).toBeNull();
    expect(cloudConfig({ url: 'https://x.supabase.co/', key: 'k' })).toEqual({ url: 'https://x.supabase.co', key: 'k' });
    expect(isTestMode({ testMode: '1' })).toBe(true);
    expect(isTestMode({})).toBe(false);
  });

  it('апп доторх хөтчийг танина', () => {
    const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
    expect(detectInAppBrowser(`${ios} [FBAN/MessengerForiOS;FBAV/400.0]`)).toBe('messenger');
    expect(detectInAppBrowser(`${ios} Instagram 300.0.0`)).toBe('instagram');
    expect(detectInAppBrowser(`${ios} [FBAN/FBIOS;FBAV/400.0]`)).toBe('facebook');
    expect(detectInAppBrowser(`${ios} musical_ly_33.0 BytedanceWebview`)).toBe('tiktok');
    expect(detectInAppBrowser(`${ios} Safari Line/13.0.0`)).toBe('line');
    expect(detectInAppBrowser('Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 Chrome/120 Mobile')).toBe('webview');
    expect(detectInAppBrowser(`${ios} Version/18.0 Safari/604.1`)).toBeNull();
    expect(detectInAppBrowser('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36')).toBeNull();
    expect(detectInAppBrowser(null)).toBeNull();
  });

  it('Google нэвтрэлт: тохиргоогүй, апп доторх хөтөч, redirect хаяг', async () => {
    expect(await signInWithGoogle({ client: null, platform: 'web', origin: 'https://a.app', userAgent: null })).toEqual({
      ok: false,
      error: 'notConfigured',
    });
    const oauth = jest.fn(async () => ({ data: {}, error: null }));
    const client = { auth: { signInWithOAuth: oauth } } as unknown as AuthDeps['client'];
    expect(
      await signInWithGoogle({ client, platform: 'web', origin: 'https://a.app', userAgent: 'x Instagram 1' }),
    ).toEqual({ ok: false, error: 'inAppBrowser', inAppBrowser: 'instagram' });
    expect(oauth).not.toHaveBeenCalled();
    expect(await signInWithGoogle({ client, platform: 'web', origin: 'https://a.app', userAgent: 'Safari' })).toEqual({ ok: true });
    expect(oauth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: 'https://a.app/auth/callback' } });
    expect(await signInWithGoogle({ client, platform: 'ios', origin: null, userAgent: null })).toEqual({
      ok: false,
      error: 'unsupportedPlatform',
    });
    expect(callbackUrl('https://a.app/')).toBe('https://a.app/auth/callback');
  });

  it('callback: код солих, цуцалсан', async () => {
    expect(parseCallback('https://a.app/auth/callback?code=abc')).toEqual({ code: 'abc', error: null });
    const exchange = jest.fn(async () => ({ data: {}, error: null }));
    const client = { auth: { exchangeCodeForSession: exchange } } as unknown as Parameters<typeof completeSignIn>[1];
    expect(await completeSignIn('https://a.app/auth/callback?code=abc', client)).toEqual({ ok: true });
    expect(exchange).toHaveBeenCalledWith('abc');
    expect(await completeSignIn('https://a.app/auth/callback?error=access_denied', client)).toEqual({
      ok: false,
      error: 'cancelled',
    });
    expect(await completeSignIn('https://a.app/auth/callback', client)).toEqual({ ok: false, error: 'noCode' });
  });

  it('callback хуудсыг onboarding хаалга эргүүлэхгүй', () => {
    const fresh = { ageConfirmedAt: null, introSeenAt: null, consent: null };
    expect(requiredRoute(fresh, '/auth/callback')).toBeNull();
    expect(requiredRoute(fresh, ROUTES.today)).toBe(ROUTES.intro);
  });
});
