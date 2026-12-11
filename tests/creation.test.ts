import { catalog } from '../src/avatar/catalog';
import { defaultAvatar, outfitEquipped, outfitSteps, randomLook } from '../src/avatar/creation';
import { parseAvatarConfig } from '../src/avatar/catalog';
import { accountRoute, requiredRoute } from '../src/screens/flows';

describe('avatar creation', () => {
  test('default avatar is valid and medium body', () => {
    const d = defaultAvatar();
    expect(parseAvatarConfig(d)).not.toBeNull();
    expect(d.body).toBe('medium');
  });
  test('random look keeps gender/age/body and stays valid', () => {
    const base = { ...defaultAvatar(), gender: 'male' as const, body: 'broad' as const, age: 'mature' as const };
    for (const r of [0, 0.5, 0.999]) {
      const l = randomLook(base, () => r);
      expect(l.gender).toBe('male');
      expect(l.body).toBe('broad');
      expect(l.age).toBe('mature');
      expect(parseAvatarConfig(l)).not.toBeNull();
    }
  });
  test('starter outfits only contain free items', () => {
    expect(catalog.starterOutfits).toHaveLength(3);
    for (const o of catalog.starterOutfits) {
      const eq = outfitEquipped(o);
      expect(outfitSteps(o).length).toBe(o.items.length);
      expect(Object.values(eq).some((v) => v !== null)).toBe(true);
    }
  });
});

describe('account gate', () => {
  const profile = {
    ageConfirmedAt: 'x',
    underageAt: null,
    introSeenAt: 'x',
    consent: { terms: true, privacy: true, sensitive: true, analytics: false, at: 'x' },
  };
  test('waits while account not ready', () => {
    expect(accountRoute({ ready: false, mode: 'none', hasAvatar: false, loaded: false }, '/today')).toBeNull();
  });
  test('no mode goes to signin', () => {
    expect(requiredRoute(profile, '/today', { ready: true, mode: 'none', hasAvatar: false, loaded: false })).toBe('/signin');
    expect(accountRoute({ ready: true, mode: 'none', hasAvatar: false, loaded: false }, '/cloud-consent')).toBeNull();
  });
  test('no avatar goes to create, emergency stays open', () => {
    const g = { ready: true, mode: 'local' as const, hasAvatar: false, loaded: true };
    expect(requiredRoute(profile, '/today', g)).toBe('/create');
    expect(requiredRoute(profile, '/create', g)).toBeNull();
    expect(requiredRoute(profile, '/emergency', g)).toBeNull();
  });
  test('with avatar nothing', () => {
    expect(requiredRoute(profile, '/today', { ready: true, mode: 'local', hasAvatar: true, loaded: true })).toBeNull();
  });
});

describe('withGender', () => {
  it('swaps the default hair when gender changes', () => {
    const { defaultAvatar, withGender, DEFAULT_HAIR } = jest.requireActual('../src/avatar/creation');
    const male = withGender(defaultAvatar(), 'male');
    expect(male.gender).toBe('male');
    expect(male.hairStyle).toBe(DEFAULT_HAIR.male);
    expect(withGender(male, 'female').hairStyle).toBe(DEFAULT_HAIR.female);
  });
  it('keeps hair the user picked', () => {
    const { defaultAvatar, withGender } = jest.requireActual('../src/avatar/creation');
    const picked = { ...defaultAvatar(), hairStyle: 'hair6' };
    expect(withGender(picked, 'male').hairStyle).toBe('hair6');
  });
});
