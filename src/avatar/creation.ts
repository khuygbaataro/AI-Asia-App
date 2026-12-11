// Дүр үүсгэх урсгалын цэвэр логик: алхмууд, анхны төрх, санамсаргүй сонголт, сонгосон хувцсыг өмсгөх.
import { catalog, getItem } from './catalog';
import type { AvatarConfig, Catalog, Equipped, Slot, StarterOutfit } from './types';
import {
  AVATAR_CONFIG_VERSION,
  EYE_COLORS,
  HAIR_COLORS,
  HAIR_STYLES,
  SKIN_TONES,
} from './types';

export const CREATE_STEPS = ['style', 'age', 'body', 'look', 'outfit', 'name', 'welcome'] as const;
export type CreateStep = (typeof CREATE_STEPS)[number];

/** Засах горимд хувцас, баяр хүргэлт байхгүй. */
export const EDIT_STEPS = ['style', 'age', 'body', 'look', 'name'] as const;

export function defaultAvatar(): AvatarConfig {
  return {
    version: AVATAR_CONFIG_VERSION,
    gender: 'female',
    age: 'adult',
    body: 'medium',
    skin: 'skin2',
    hairStyle: 'hair4',
    hairColor: 'black',
    eyes: 'dark',
  };
}

/** Хүйс бүрийн анхны үс. Хэрэглэгч үсээ өөрөө сонгоогүй бол хүйс солиход дагаж солигдоно. */
export const DEFAULT_HAIR: Record<AvatarConfig['gender'], AvatarConfig['hairStyle']> = {
  female: 'hair4',
  male: 'hair1',
};

export function withGender(cfg: AvatarConfig, gender: AvatarConfig['gender']): AvatarConfig {
  const hairIsDefault = cfg.hairStyle === DEFAULT_HAIR[cfg.gender];
  return { ...cfg, gender, hairStyle: hairIsDefault ? DEFAULT_HAIR[gender] : cfg.hairStyle };
}

function pick<T>(list: readonly T[], r: number): T {
  return list[Math.min(list.length - 1, Math.floor(r * list.length))] as T;
}

/** Төрхийг санамсаргүй сонгоно (хүйс, нас, биеийн хэлбэрт хүрэхгүй). rand: 0..1. */
export function randomLook(cfg: AvatarConfig, rand: () => number = Math.random): AvatarConfig {
  return {
    ...cfg,
    skin: pick(SKIN_TONES, rand()),
    hairStyle: pick(HAIR_STYLES, rand()),
    hairColor: pick(HAIR_COLORS, rand()),
    eyes: pick(EYE_COLORS, rand()),
  };
}

/** Гурван анхны хувцасны нэгийг Equipped болгоно (дээл бол цамц, өмд тайлагдана). */
export function outfitEquipped(outfit: StarterOutfit, c: Catalog = catalog): Equipped {
  const eq: Equipped = { deel: null, top: null, bottom: null, shoes: null };
  for (const id of outfit.items) {
    const item = getItem(id, c);
    if (item && item.free) eq[item.category] = item.id;
  }
  return eq;
}

/** Equipped-ийг дарааллаар өмсөх (slot, id) жагсаалт: дээл цамц, өмдийг тайлдаг тул түрүүлж. */
export function outfitSteps(outfit: StarterOutfit, c: Catalog = catalog): [Slot, string][] {
  const out: [Slot, string][] = [];
  for (const id of outfit.items) {
    const item = getItem(id, c);
    if (item && item.free) out.push([item.category, item.id]);
  }
  return out;
}
