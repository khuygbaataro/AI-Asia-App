// Үүлний зөвшөөрлийг эхний дэлгэцэд нэг удаа асууна; хоёуланг нь өгсөн үед л дахин асуухгүй.
import { clearCloudConsent, hasCloudConsent, readCloudConsent, saveCloudConsent } from '../src/account/consentStore';
import { createLocalAccountRepo } from '../src/account/localRepo';
import { ui } from '../src/content';
import { memoryStore } from '../src/db';
import type { AccountDeps } from '../src/state/account';
import { createAccountStore } from '../src/state/account';
import { readText } from './readText';

const at = new Date('2026-12-19T04:00:00Z');

describe('cloud consent is asked once', () => {
  it.each([
    [true, true, true],
    [true, false, false],
    [false, true, false],
    [false, false, false],
  ])('cloud=%s abroad=%s -> skip the second screen: %s', (cloud, abroad, skip) => {
    const kv = memoryStore();
    saveCloudConsent(cloud, abroad, at, kv);
    expect(hasCloudConsent(readCloudConsent(kv))).toBe(skip);
  });

  it('nothing saved or cleared means the user is asked', () => {
    const kv = memoryStore();
    expect(hasCloudConsent(readCloudConsent(kv))).toBe(false);
    saveCloudConsent(true, true, at, kv);
    clearCloudConsent(kv);
    expect(hasCloudConsent(readCloudConsent(kv))).toBe(false);
  });

  it.each(['signOut', 'withdrawCloud'] as const)('%s clears the consent', async (action) => {
    const clearConsent = jest.fn();
    const store = memoryStore();
    const deps: AccountDeps = {
      kv: store,
      local: createLocalAccountRepo({ store, now: () => at, testMode: false }),
      cloud: () => null,
      cloudConfigured: () => true,
      signInWithGoogle: async () => ({ ok: true }),
      completeSignIn: async () => ({ ok: true }),
      hasSession: async () => false,
      signOut: async () => undefined,
      clearConsent,
      testMode: false,
      now: () => at.getTime(),
    };
    await createAccountStore(deps).getState()[action]();
    expect(clearConsent).toHaveBeenCalledTimes(1);
  });
});

describe('consent screen', () => {
  const screen = readText('app/consent.tsx');

  it('starts with every box empty and keeps each consent separate', () => {
    expect(screen).toContain('{ terms: false, privacy: false, sensitive: false, cloud: false, abroad: false }');
    for (const id of ['terms', 'privacy', 'sensitive', 'cloud', 'abroad']) expect(screen).toContain(`testID="consent-${id}"`);
  });

  it('does not require the cloud part and says where the data goes', () => {
    expect(screen).toContain('const ok = c.terms && c.privacy && c.sensitive;');
    expect(ui.consent.cloudTitle).toContain('заавал биш');
    expect(ui.consent.allWithCloud).toContain('Google');
    expect(ui.consent.cloudText).toContain('Солонгос');
  });
});
