import { organizations } from '../src/content';
import { filterOrganizations, orgTypes, telHref } from '../src/screens/organizations';

describe('organizations data', () => {
  it('has entries', () => expect(organizations.length).toBeGreaterThan(0));

  it.each(organizations.map((o) => [o.id, o] as const))('%s has required shape', (_id, o) => {
    expect(o.id).toBeTruthy();
    expect(o.name).toBeTruthy();
    expect(o.description).toBeTruthy();
    expect(o.city).toBeTruthy();
    expect(['төрийн', 'ТББ', 'их сургууль', 'хувийн', 'утас']).toContain(o.type);
    expect(o.sourceUrl).toMatch(/^https?:\/\//);
    expect(o.verified).toBe(false);
    expect(o.free === null || typeof o.free === 'boolean').toBe(true);
  });

  it('has unique ids', () => {
    expect(new Set(organizations.map((o) => o.id)).size).toBe(organizations.length);
  });

  it('never lists 103 or 108 (only 1800-2000 hotline)', () => {
    for (const o of organizations) {
      const digits = (o.phone ?? '').replace(/\D/g, '');
      expect(['103', '108']).not.toContain(digits);
      expect(JSON.stringify(o)).not.toMatch(/(^|\D)(103|108)(\D|$)/);
    }
  });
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
