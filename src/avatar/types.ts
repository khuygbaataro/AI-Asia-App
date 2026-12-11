// Дүрийн загвар: 3D болон 2D хоёулаа яг ижил өгөгдлөөс зурна (engine-agnostic).
// Биеийн хэлбэрийг зөвхөн 3 силуэтээр (slim/medium/broad) илэрхийлнэ.
// Жин, өндөр, BMI зэрэг тоо хэзээ ч хадгалахгүй, асуухгүй.
// Энэ өгөгдөл үүлэнд (Supabase) хадгалагдана. Сэтгэлзүйн өгөгдөл энд хэзээ ч орохгүй.

export const AVATAR_CONFIG_VERSION = 1;

export const GENDERS = ['male', 'female'] as const;
export type Gender = (typeof GENDERS)[number];

/** Насны preset. Тоо харуулахгүй, зөвхөн дүрийн төрх (18–45 насны хэрэглэгч). */
export const AGE_PRESETS = ['young', 'adult', 'mature'] as const;
export type AgePreset = (typeof AGE_PRESETS)[number];

export const BODY_SHAPES = ['slim', 'medium', 'broad'] as const;
export type BodyShape = (typeof BODY_SHAPES)[number];

/** Өнгө, хэлбэрийн id. Бодит өнгө `src/theme/avatar.ts`-д. */
export const SKIN_TONES = ['skin1', 'skin2', 'skin3', 'skin4', 'skin5', 'skin6'] as const;
export type SkinTone = (typeof SKIN_TONES)[number];

export const HAIR_STYLES = ['hair1', 'hair2', 'hair3', 'hair4', 'hair5', 'hair6', 'hair7', 'hair8'] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];

export const HAIR_COLORS = ['black', 'darkBrown', 'brown', 'auburn', 'gray'] as const;
export type HairColor = (typeof HAIR_COLORS)[number];

export const EYE_COLORS = ['dark', 'brown', 'hazel'] as const;
export type EyeColor = (typeof EYE_COLORS)[number];

export interface AvatarConfig {
  version: typeof AVATAR_CONFIG_VERSION;
  gender: Gender;
  age: AgePreset;
  body: BodyShape;
  skin: SkinTone;
  hairStyle: HairStyle;
  hairColor: HairColor;
  eyes: EyeColor;
}

export const CATEGORIES = ['deel', 'top', 'bottom', 'shoes'] as const;
export type Category = (typeof CATEGORIES)[number];

/** Өмсөх байрлал. Дээл бүтэн бие эзэлдэг тул top/bottom-той зэрэг өмсөхгүй. */
export type Slot = Category;

export interface CatalogItem {
  id: string;
  category: Category;
  /** `src/theme/avatar.ts`-ийн clothingColors түлхүүр. */
  colorId: string;
  /** Эрдэнээр үнэ. free=true бол 0. */
  price: number;
  free: boolean;
  /** 3D: wardrobe.glb доторх mesh-ийн нэр. */
  mesh3d: string;
  /** 2D: доороос дээш зурах давхаргын id-ууд. */
  layers2d: string[];
  /** catalog.json-ийн `text`-ийн түлхүүр (харагдах нэр). */
  nameKey: string;
}

export interface StarterOutfit {
  id: string;
  nameKey: string;
  /** Зөвхөн free=true бараа. */
  items: string[];
}

export interface Catalog {
  draft: boolean;
  prices: number[];
  items: CatalogItem[];
  starterOutfits: StarterOutfit[];
  text: Record<string, string>;
}

/** Байрлал бүрт өмссөн барааны id. Хоосон байрлал = null. */
export type Equipped = Record<Slot, string | null>;

export function emptyEquipped(): Equipped {
  return { deel: null, top: null, bottom: null, shoes: null };
}

// ---- Рендер ----

/** Рендерт бэлэн болгосон дүр: тохиргоо + өмссөн барааны бүрэн мэдээлэл. */
export interface AvatarLook {
  config: AvatarConfig;
  items: CatalogItem[];
  /** 3D: харагдах mesh-үүд. */
  meshes: string[];
  /** 2D: зурах дарааллаар давхаргууд. */
  layers: string[];
}

export type AvatarAnimation = 'idle' | 'wave';

export interface AvatarViewProps {
  look: AvatarLook;
  size: number;
  animation?: AvatarAnimation;
}

/**
 * 3D (three/R3F) эсвэл 2D (svg давхарга) рендерийн нийтлэг гэрээ.
 * Frontend нь хоёуланг хэрэгжүүлж, 3D ачаалж чадахгүй бол 2D руу шилжинэ.
 */
export interface AvatarRenderer {
  readonly kind: '3d' | '2d';
  /** Энэ төхөөрөмж, хөтөч дээр ажиллах эсэх (WebGL гэх мэт). */
  isSupported(): Promise<boolean>;
  /** Шаардлагатай asset-ийг урьдчилан ачаална. */
  preload(look: AvatarLook): Promise<void>;
}
