import { NAME_ERROR_TEXT_KEY, validateAvatarName } from '../src/avatar/name';
import { isBlockedName, looksLikeContact } from '../src/avatar/nameFilter';
import { avatarText } from '../src/content';

describe('дүрийн нэр', () => {
  it('зөв нэр', () => {
    expect(validateAvatarName('Саран')).toEqual({ ok: true, name: 'Саран' });
    expect(validateAvatarName('  Өлзий   Түмэн ')).toEqual({ ok: true, name: 'Өлзий Түмэн' });
    expect(validateAvatarName('Bat_01')).toEqual({ ok: true, name: 'Bat_01' });
  });
  it('урт, тэмдэгт', () => {
    expect(validateAvatarName('')).toEqual({ ok: false, error: 'empty' });
    expect(validateAvatarName(null)).toEqual({ ok: false, error: 'empty' });
    expect(validateAvatarName('А')).toEqual({ ok: false, error: 'tooShort' });
    expect(validateAvatarName('А'.repeat(17))).toEqual({ ok: false, error: 'tooLong' });
    expect(validateAvatarName('Саран!')).toEqual({ ok: false, error: 'charset' });
    expect(validateAvatarName('Сар😀')).toEqual({ ok: false, error: 'charset' });
  });
  it('утас, имэйл шиг нэр', () => {
    expect(validateAvatarName('99112233')).toEqual({ ok: false, error: 'contact' });
    expect(validateAvatarName('a@b.mn')).toEqual({ ok: false, error: 'contact' });
    expect(looksLikeContact('Bat2026')).toBe(false);
  });
  it('хараал, доромжлол (кирилл, латин)', () => {
    expect(validateAvatarName('тэнэг')).toEqual({ ok: false, error: 'notAllowed' });
    expect(validateAvatarName('Teneg')).toEqual({ ok: false, error: 'notAllowed' });
    expect(isBlockedName('fuck you')).toBe(true);
    expect(isBlockedName('Bassa')).toBe(false);
    expect(isBlockedName('Саран')).toBe(false);
  });
  it('crisis үг бусдаас түрүүлж (латинаар ч)', () => {
    expect(validateAvatarName('амиа хорлох')).toMatchObject({ ok: false, error: 'crisis' });
    expect(validateAvatarName('amia horloh')).toMatchObject({ ok: false, error: 'crisis' });
  });
  it('алдааны текстийн түлхүүр avatar.json-д бий', () => {
    const v = avatarText.onboarding.nameValidation as Record<string, string>;
    for (const key of Object.values(NAME_ERROR_TEXT_KEY)) expect(v[key]).toBeTruthy();
    expect(avatarText.onboarding.nameSupport.call).toBeTruthy();
  });
});
