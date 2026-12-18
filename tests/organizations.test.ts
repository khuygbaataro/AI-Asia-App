import { organizations } from '../src/content';
import { filterOrganizations, orgTypes, telHref } from '../src/screens/organizations';

describe('organizations data', () => {
  it('has entries', () => expect(organizations.length).toBeGreaterThan(0));

  it.each(organizations.map((o) => [o.id, o] as const))('%s has required shape', (_id, o) => {
    expect(o.id).toBeTruthy();
    expect(o.name).toBeTruthy();
    expect(o.description).toBeTruthy();
    expect(o.city).toBeTruthy();
    expect(['төрийн', 'ТББ', 'их сургууль', 'хувийн', 'утас', 'сэтгэл зүйн төв']).toContain(o.type);
    expect(o.sourceUrl).toMatch(/^https?:\/\//);
    expect(o.verified).toBe(false);
    expect(o.free === null || typeof o.free === 'boolean').toBe(true);
  });

  it('has unique ids', () => {
    expect(new Set(organizations.map((o) => o.id)).size).toBe(organizations.length);
  });

  it('never lists 103 or 108 (only 1800-2000 hotline)', () => {
    for (const o of organizations) {
      for (const p of o.phones ?? []) expect(['103', '108']).not.toContain(p.replace(/\D/g, ''));
      // Хаягийн тоот (ж: «103 тоот») утасны дугаар биш тул хаягаас бусад талбарыг шалгана.
      expect(JSON.stringify({ ...o, address: undefined })).not.toMatch(/(^|\D)(103|108)(\D|$)/);
    }
  });
});

describe('team list (Word, 2026-12-18)', () => {
  const team = organizations.filter((o) => o.teamList);
  it('has the 13 organizations, each with a dialable phone and a Facebook page', () => {
    expect(team).toHaveLength(13);
    for (const o of team) {
      expect(o.phones?.length).toBeGreaterThan(0);
      for (const p of o.phones ?? []) expect(telHref(p)).toMatch(/^tel:\d{8}$/);
      expect(o.facebook).toMatch(/^https:\/\/www\.facebook\.com\/.+/);
    }
  });
  it('the 1800-2000 hotline stays first', () => expect(organizations[0]?.phones).toEqual(['1800-2000']));
});

describe('organizations filter', () => {
  it('filters by type, free and query', () => {
    expect(filterOrganizations(organizations, { query: '', type: 'утас', freeOnly: false }).every((o) => o.type === 'утас')).toBe(true);
    expect(filterOrganizations(organizations, { query: '', type: null, freeOnly: true }).every((o) => o.free === true)).toBe(true);
    expect(filterOrganizations(organizations, { query: 'zzzzzz', type: null, freeOnly: false })).toHaveLength(0);
    expect(orgTypes(organizations).length).toBeGreaterThan(0);
  });
  it('builds tel links', () => expect(telHref('1800-2000')).toBe('tel:18002000'));
});
