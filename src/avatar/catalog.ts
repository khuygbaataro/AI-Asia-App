// Дэлгүүрийн каталог (content/draft/catalog.json), өмсөх дүрэм, дүрийн тохиргоо шалгах.
// Өмсөх дүрэм SQL-ийн `equip` функцтэй ижил.

import catalogJson from '../../content/draft/catalog.json';

import type {
  AvatarConfig,
  AvatarLook,
  Catalog,
  CatalogItem,
  Equipped,
  Slot,
} from './types';
import {
  AGE_PRESETS,
  AVATAR_CONFIG_VERSION,
  BODY_SHAPES,
  CATEGORIES,
  EYE_COLORS,
  GENDERS,
  HAIR_COLORS,
  HAIR_STYLES,
  SKIN_TONES,
} from './types';

export const catalog: Catalog = catalogJson as Catalog;

export function getItem(id: string, c: Catalog = catalog): CatalogItem | undefined {
  return c.items.find((i) => i.id === id);
}

export function itemName(item: CatalogItem, c: Catalog = catalog): string {
  return c.text[item.nameKey] ?? item.id;
}

export function isSlot(s: unknown): s is Slot {
  return typeof s === 'string' && (CATEGORIES as readonly string[]).includes(s);
}

export type EquipError = 'not_found' | 'wrong_slot' | 'not_owned';

export type EquipResult = { ok: true; equipped: Equipped } | { ok: false; error: EquipError };

/**
 * Өмсөх. itemId = null бол тухайн байрлалыг тайлна.
 * Дээл өмсвөл цамц, өмд тайлагдана. Цамц эсвэл өмд өмсвөл дээл тайлагдана.
 * Үнэгүй бараа худалдан авалтгүйгээр өмсөгдөнө.
 */
export function applyEquip(
  equipped: Equipped,
  slot: Slot,
  itemId: string | null,
  owned: readonly string[],
  c: Catalog = catalog,
): EquipResult {
  if (itemId === null) return { ok: true, equipped: { ...equipped, [slot]: null } };
  const item = getItem(itemId, c);
  if (!item) return { ok: false, error: 'not_found' };
  if (item.category !== slot) return { ok: false, error: 'wrong_slot' };
  if (!item.free && !owned.includes(item.id)) return { ok: false, error: 'not_owned' };
  const next: Equipped = { ...equipped, [slot]: item.id };
  if (slot === 'deel') {
    next.top = null;
    next.bottom = null;
  } else if (slot === 'top' || slot === 'bottom') {
    next.deel = null;
  }
  return { ok: true, equipped: next };
}

const RENDER_ORDER: readonly Slot[] = ['bottom', 'top', 'deel', 'shoes'];

export function resolveLook(config: AvatarConfig, equipped: Equipped, c: Catalog = catalog): AvatarLook {
  const items = RENDER_ORDER.map((slot) => equipped[slot])
    .filter((id): id is string => id !== null)
    .map((id) => getItem(id, c))
    .filter((i): i is CatalogItem => i !== undefined);
  return {
    config,
    items,
    meshes: items.map((i) => i.mesh3d),
    layers: items.flatMap((i) => i.layers2d),
  };
}

function oneOf<T extends string>(list: readonly T[], v: unknown): v is T {
  return typeof v === 'string' && (list as readonly string[]).includes(v);
}

const CONFIG_KEYS = ['version', 'gender', 'age', 'body', 'skin', 'hairStyle', 'hairColor', 'eyes'] as const;

/** Үл мэдэгдэх өгөгдлийг AvatarConfig болгож шалгана. Илүү талбар (жин, өндөр г.м.) байвал татгалзана. */
export function parseAvatarConfig(v: unknown): AvatarConfig | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const keys = Object.keys(o);
  if (keys.length !== CONFIG_KEYS.length || !CONFIG_KEYS.every((k) => keys.includes(k))) return null;
  if (o.version !== AVATAR_CONFIG_VERSION) return null;
  if (
    oneOf(GENDERS, o.gender) &&
    oneOf(AGE_PRESETS, o.age) &&
    oneOf(BODY_SHAPES, o.body) &&
    oneOf(SKIN_TONES, o.skin) &&
    oneOf(HAIR_STYLES, o.hairStyle) &&
    oneOf(HAIR_COLORS, o.hairColor) &&
    oneOf(EYE_COLORS, o.eyes)
  ) {
    return {
      version: AVATAR_CONFIG_VERSION,
      gender: o.gender,
      age: o.age,
      body: o.body,
      skin: o.skin,
      hairStyle: o.hairStyle,
      hairColor: o.hairColor,
      eyes: o.eyes,
    };
  }
  return null;
}
