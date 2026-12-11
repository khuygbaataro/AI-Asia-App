import { createLocalStorageRepository, memoryStore, STORAGE_KEY } from '../src/db/localStorage';
import type { Profile } from '../src/db/types';
import { emptyData } from '../src/db/types';
import { canFinishIntro, introNextRoute, requiredRoute, ROUTES } from '../src/screens/flows';

const fresh: Profile = emptyData().profile;
const legacy: Profile = { ageConfirmedAt: null, consent: null };

describe('интро: анхны нээлт', () => {
  it('шинэ профайл интро руу, яаралтай дэлгэц үргэлж нээлттэй', () => {
    expect(fresh.introSeenAt).toBeNull();
    expect(requiredRoute(fresh, '/today')).toBe(ROUTES.intro);
    expect(requiredRoute(fresh, '/intro')).toBeNull();
    expect(requiredRoute(fresh, '/emergency')).toBeNull();
  });

  it('интро үзсэний дараа 18+ хаалга хэвээр', () => {
    const seen: Profile = { ...fresh, introSeenAt: '2026-12-11T10:00:00Z' };
    expect(requiredRoute(seen, '/today')).toBe(ROUTES.welcome);
    expect(requiredRoute(seen, '/welcome')).toBeNull();
  });

  it('18 хүрээгүй бол интро биш, хаалт хэвээр', () => {
    const p: Profile = { ...fresh, underageAt: '2026-12-11T10:00:00Z' };
    expect(requiredRoute(p, '/today')).toBe(ROUTES.welcome);
  });

  it('хуучин өгөгдөл (introSeenAt байхгүй) интро харуулахгүй', () => {
    expect(requiredRoute(legacy, '/today')).toBe(ROUTES.welcome);
  });

  it('introSeenAt хадгалагдаж, хуучин хадгалалттай нийцнэ', async () => {
    const store = memoryStore();
    const repo = createLocalStorageRepository(store);
    const p = (await repo.load()).profile;
    await repo.setProfile({ ...p, introSeenAt: '2026-12-11T10:00:00Z' });
    expect((await repo.load()).profile.introSeenAt).toBe('2026-12-11T10:00:00Z');

    store.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, profile: { ageConfirmedAt: '2026-12-10T10:00:00Z', consent: null }, moods: [] }),
    );
    const old = (await repo.load()).profile;
    expect(old.ageConfirmedAt).toBe('2026-12-10T10:00:00Z');
    expect(requiredRoute(old, '/today')).toBe(ROUTES.consent);
  });

  it('интро дууссаны дараах зам: шинэ хэрэглэгч → /welcome, бүгдийг дүүргэсэн → /today', () => {
    expect(introNextRoute({ ...fresh, introSeenAt: '2026-12-11T10:00:00Z' })).toBe(ROUTES.welcome);
    const full: Profile = {
      ageConfirmedAt: '2026-12-10T10:00:00Z',
      introSeenAt: '2026-12-11T10:00:00Z',
      consent: { terms: true, privacy: true, sensitive: true, analytics: false, at: '2026-12-10T10:00:00Z' },
    };
    expect(introNextRoute(full)).toBe(ROUTES.today);
  });

  it('яаралтай дэлгэц рүү явсан (фокусгүй) бол интро таймер дуусахад хаахгүй', () => {
    jest.useFakeTimers();
    let navigated = 0;
    const state = { focused: true, done: false };
    const timer = setTimeout(() => {
      if (canFinishIntro(state)) navigated += 1;
    }, 4500);
    state.focused = false; // /emergency нээгдлээ
    jest.advanceTimersByTime(5000);
    clearTimeout(timer);
    expect(navigated).toBe(0);
    expect(canFinishIntro({ focused: true, done: false })).toBe(true);
    expect(canFinishIntro({ focused: true, done: true })).toBe(false);
    jest.useRealTimers();
  });
});
