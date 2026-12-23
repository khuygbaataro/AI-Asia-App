// «Гарах»: нэвтрэлт арилна, нэвтрэхгүйгээр үргэлжилнэ, төхөөрөмж дээрх сэтгэлзүйн өгөгдөл хэвээр.
import { createLocalAccountRepo } from '../src/account/localRepo';
import { ui } from '../src/content';
import { memoryStore, STORAGE_KEY } from '../src/db';
import { createAccountStore, MODE_STORAGE_KEY } from '../src/state/account';
import { AMAR_STORAGE_KEY } from '../src/state/amar';
import { readText } from './readText';

describe('sign out', () => {
  it('ends the session, continues as a guest and keeps the data on the device', async () => {
    const kv = memoryStore();
    kv.setItem(STORAGE_KEY, 'journal');
    kv.setItem(AMAR_STORAGE_KEY, 'character');
    let session = true;
    const store = createAccountStore({
      kv,
      local: createLocalAccountRepo({ store: kv, testMode: false }),
      cloud: () => null,
      cloudConfigured: () => true,
      signInWithGoogle: async () => ({ ok: true }),
      completeSignIn: async () => ({ ok: true }),
      hasSession: async () => session,
      signOut: async () => {
        session = false;
      },
      testMode: false,
      now: () => 0,
    });
    await store.getState().init();
    expect(store.getState().mode).toBe('cloud');

    await store.getState().signOut();
    expect(store.getState().mode).toBe('local');
    expect(kv.getItem(MODE_STORAGE_KEY)).toBe('local');
    expect(kv.getItem(STORAGE_KEY)).toBe('journal');
    expect(kv.getItem(AMAR_STORAGE_KEY)).toBe('character');

    // Аппыг дахин нээхэд нэвтэрсэн төлөв буцаж ирэхгүй.
    await store.getState().init();
    expect(store.getState().mode).toBe('local');
  });

  it('settings asks before signing out and tells what stays on the device', () => {
    const screen = readText('app/(tabs)/settings.tsx');
    for (const id of ['settings-signout', 'settings-signout-yes', 'settings-signout-no', 'settings-signin']) {
      expect(screen).toContain(`testID="${id}"`);
    }
    expect(ui.settings.account.confirmText).toContain('хэвээр үлдэнэ');
  });
});
