import { buildSeedSql } from '../scripts/gen-seed-catalog';
import { applyEquip, catalog, getItem, parseAvatarConfig, resolveLook } from '../src/avatar/catalog';
import type { AvatarConfig } from '../src/avatar/types';
import {
  AGE_PRESETS,
  BODY_SHAPES,
  CATEGORIES,
  EYE_COLORS,
  GENDERS,
  HAIR_COLORS,
  HAIR_STYLES,
  SKIN_TONES,
  emptyEquipped,
} from '../src/avatar/types';
import { clothingColors, eyeColors, hairColors, skinColors } from '../src/theme/avatar';
import { readText } from './readText';

const migration = readText('supabase/migrations/0001_avatar.sql');

const config: AvatarConfig = {
  version: 1, gender: 'female', age: 'adult', body: 'medium', skin: 'skin3',
  hairStyle: 'hair2', hairColor: 'black', eyes: 'dark',
};

describe('каталогийн бүрэн бүтэн байдал', () => {
  it('id давтагдахгүй, хэлбэр зөв', () => {
    const ids = catalog.items.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]{3,64}$/);
  });

  it('ангилал, үнэ, үнэгүй тэмдэг зөв', () => {
    for (const i of catalog.items) {
      expect(CATEGORIES).toContain(i.category);
      if (i.free) expect(i.price).toBe(0);
      else expect(catalog.prices).toContain(i.price);
      expect(i.mesh3d.length).toBeGreaterThan(0);
      expect(i.layers2d.length).toBeGreaterThan(0);
    }
    expect(catalog.prices).toEqual([30, 60, 100, 180]);
    for (const p of catalog.prices) expect(catalog.items.some((i) => i.price === p)).toBe(true);
  });

  it('өнгө бүр theme token-той, нэр бүр текстэй', () => {
    for (const i of catalog.items) {
      expect(clothingColors[i.colorId]).toMatch(/^#[0-9A-F]{6}$/i);
      expect(catalog.text[i.nameKey]?.trim()).toBeTruthy();
    }
  });

  it('ангилал бүрт бараа бий, дээл олон өнгөтэй, өнгө бүр тусдаа бараа', () => {
    for (const c of CATEGORIES) expect(catalog.items.some((i) => i.category === c)).toBe(true);
    const deelColors = new Set(catalog.items.filter((i) => i.category === 'deel').map((i) => i.colorId));
    expect(deelColors.size).toBeGreaterThanOrEqual(5);
    const styleColor = catalog.items.map((i) => `${i.mesh3d}|${i.colorId}`);
    expect(new Set(styleColor).size).toBe(styleColor.length);
  });

  it('анхны 3 хувцас зөвхөн үнэгүй бараанаас, өмсөж болохуйц', () => {
    expect(catalog.starterOutfits).toHaveLength(3);
    for (const o of catalog.starterOutfits) {
      expect(catalog.text[o.nameKey]).toBeTruthy();
      let eq = emptyEquipped();
      for (const id of o.items) {
        const item = getItem(id);
        expect(item?.free).toBe(true);
        if (!item) continue;
        const r = applyEquip(eq, item.category, id, []);
        expect(r.ok).toBe(true);
        if (r.ok) eq = r.equipped;
      }
      expect(eq.shoes).not.toBeNull();
      expect(eq.deel !== null || (eq.top !== null && eq.bottom !== null)).toBe(true);
    }
  });

  it('дүрийн өнгөний token бүрэн', () => {
    for (const s of SKIN_TONES) expect(skinColors[s]).toBeTruthy();
    for (const h of HAIR_COLORS) expect(hairColors[h]).toBeTruthy();
    for (const e of EYE_COLORS) expect(eyeColors[e]).toBeTruthy();
  });

  it('seed_catalog.sql catalog.json-той таарч байна (npm run catalog:sql)', () => {
    const seed = readText('supabase/seed_catalog.sql');
    expect(seed).toBe(buildSeedSql(catalog));
  });
});

describe('өмсөх дүрэм', () => {
  const paidDeel = catalog.items.find((i) => i.category === 'deel' && !i.free);
  const top = catalog.items.find((i) => i.category === 'top' && i.free);
  const freeDeel = catalog.items.find((i) => i.category === 'deel' && i.free);
  if (!paidDeel || !top || !freeDeel) throw new Error('catalog');

  it('аваагүй төлбөртэй бараа өмсөхгүй, авсан бол өмсөнө', () => {
    expect(applyEquip(emptyEquipped(), 'deel', paidDeel.id, [])).toEqual({ ok: false, error: 'not_owned' });
    expect(applyEquip(emptyEquipped(), 'deel', paidDeel.id, [paidDeel.id]).ok).toBe(true);
  });
  it('буруу байрлал, байхгүй бараа', () => {
    expect(applyEquip(emptyEquipped(), 'shoes', top.id, [])).toEqual({ ok: false, error: 'wrong_slot' });
    expect(applyEquip(emptyEquipped(), 'top', 'nope', [])).toEqual({ ok: false, error: 'not_found' });
  });
  it('дээл цамц/өмдийг солино, цамц дээлийг солино, null тайлна', () => {
    const a = applyEquip({ ...emptyEquipped(), top: top.id, bottom: 'x' }, 'deel', freeDeel.id, []);
    expect(a.ok && a.equipped).toMatchObject({ deel: freeDeel.id, top: null, bottom: null });
    const b = applyEquip({ ...emptyEquipped(), deel: freeDeel.id }, 'top', top.id, []);
    expect(b.ok && b.equipped).toMatchObject({ deel: null, top: top.id });
    const c = applyEquip({ ...emptyEquipped(), top: top.id }, 'top', null, []);
    expect(c.ok && c.equipped.top).toBeNull();
  });
  it('resolveLook 3D mesh, 2D давхарга гаргана', () => {
    const look = resolveLook(config, { ...emptyEquipped(), deel: freeDeel.id }, catalog);
    expect(look.meshes).toEqual([freeDeel.mesh3d]);
    expect(look.layers).toEqual(freeDeel.layers2d);
  });
});

describe('дүрийн тохиргоо', () => {
  it('зөв тохиргоог хүлээн авна', () => {
    expect(parseAvatarConfig(config)).toEqual(config);
  });
  it('жин, өндөр зэрэг илүү талбар, буруу утгыг татгалзана', () => {
    expect(parseAvatarConfig({ ...config, weight: 70 })).toBeNull();
    expect(parseAvatarConfig({ ...config, body: 'fat' })).toBeNull();
    expect(parseAvatarConfig({ ...config, version: 2 })).toBeNull();
    expect(parseAvatarConfig(null)).toBeNull();
    expect(parseAvatarConfig([])).toBeNull();
  });
  it('SQL-ийн шалгалт TS-ийн утгуудтай ижил', () => {
    for (const list of [GENDERS, AGE_PRESETS, BODY_SHAPES, SKIN_TONES, HAIR_STYLES, HAIR_COLORS, EYE_COLORS]) {
      for (const v of list) expect(migration).toContain(`'${v}'`);
    }
  });
});
