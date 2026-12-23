// Эхний ганц цонхны зөвшөөрөл, нэвтрэх үеийн үүлний зөвшөөрөл, нэвтрэх саналыг хэзээ харуулах.
import { clearCloudConsent, hasCloudConsent, readCloudConsent, saveCloudConsent } from '../src/account/consentStore';
import { createLocalAccountRepo } from '../src/account/localRepo';
import { canAskSignIn, markAsked, moodDays, SIGNIN_PROMPT_KEY, wasAsked } from '../src/account/signinPrompt';
import { avatarText, legal, ui } from '../src/content';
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

describe('one window for age and consent', () => {
  const screen = readText('app/welcome.tsx');
  const body = readText('src/components/WelcomeBody.tsx');

  it('has a single agree button and no checkboxes; nothing is agreed before the tap', () => {
    expect(body.match(/testID="consent-/g)).toEqual(['testID="consent-']);
    expect(body).not.toContain('checkbox');
    expect(body).toContain('testID="consent-all"');
    expect(screen).toContain('if (!age) {');
  });
  it('links the policy, says the chat goes to an AI, and leaves the server details to the policy', () => {
    for (const id of ['read-terms', 'read-privacy']) expect(body).toContain(`testID="${id}"`);
    const shown = JSON.stringify([ui.welcome, ui.consent]);
    expect(shown).toContain('Claude AI');
    expect(shown).toContain('1800-2000');
    expect(shown).not.toMatch(/Google|Солонгос|сервер/);
    const policy = JSON.stringify(legal.docs.privacy);
    for (const w of ['3.3 Google бүртгэлээр нэвтрэх', 'Supabase', 'Сөүл', 'өдрийн мэдрэмж, нойр, стресс']) expect(policy).toContain(w);
  });
  it('tells what signing in agrees to next to the Google button', () => {
    expect(avatarText.signin.consentLine).toMatch(/имэйл.*гадаад.*зөвшөөрнө/);
    for (const f of ['app/signin.tsx', 'src/components/SignInSheet.tsx']) expect(readText(f)).toContain('<SignInConsent />');
  });
});

describe('sign-in is offered later', () => {
  const guest = { ready: true, mode: 'local' as const, cloudConfigured: true, inAppBrowser: false };
  it('only to guests who can sign in here', () => {
    expect(canAskSignIn(guest)).toBe(true);
    for (const x of [{ ready: false }, { mode: 'cloud' as const }, { cloudConfigured: false }, { inAppBrowser: true }]) {
      expect(canAskSignIn({ ...guest, ...x })).toBe(false);
    }
  });
  it('once per place', () => {
    const kv = memoryStore();
    markAsked('chat', kv);
    markAsked('chat', kv);
    expect([wasAsked('chat', kv), wasAsked('mood', kv)]).toEqual([true, false]);
    markAsked('mood', kv);
    expect(kv.getItem(SIGNIN_PROMPT_KEY)).toBe('chat,mood');
  });
  it('counts days, not entries', () => {
    const d = (day: number, h: number) => ({ at: new Date(2026, 11, day, h).toISOString() });
    expect(moodDays([d(24, 9), d(24, 20)])).toBe(1);
    expect(moodDays([d(24, 9), d(25, 9)])).toBe(2);
  });
});
