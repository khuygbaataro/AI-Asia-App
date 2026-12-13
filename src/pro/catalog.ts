// Pro горимын каталог (Taobao/Tmall бараа). Цэвэр модуль: React Native import хийхгүй,
// учир нь сервер (api/_lib) ч бас үүнийг уншиж, бараагаа id-аар нь олдог.
// Апп төлбөр авахгүй: "Захиалах" нь sourceUrl эсвэл agentUrl руу гадагш холбоно.

import raw from '../../content/draft/pro-catalog.json';

export const PRO_CATEGORIES = ['tops', 'bottoms', 'one-pieces'] as const;
export type ProCategory = (typeof PRO_CATEGORIES)[number];

export const PRO_GENDERS = ['female', 'male', 'unisex'] as const;
export type ProGender = (typeof PRO_GENDERS)[number];

/** Хувцасны хэмжээ (см). Бүтэн тойрог (胸围/腰围/臀围). Taobao "平铺" (хавтгай) өгсөн бол 2-оор үржүүлнэ. */
export interface ProSize {
  label: string;
  chestCm?: number;
  waistCm?: number;
  hipCm?: number;
  lengthCm?: number;
}

/** Цэг: зураг дээрх 0–1 харьцаа (зүүн дээд = 0,0). */
export interface ProPoint {
  x: number;
  y: number;
}

/**
 * Хувцасны тунгалаг PNG зүсэлт (cutout) ба холбох цэгүүд.
 * `left`/`right` = зургийн зүүн/баруун талын цэг. tops, one-pieces: мөрний цэгүүд. bottoms: ташааны шугамын хоёр цэг.
 */
export interface ProCutout {
  /** Тунгалаг PNG (https). Жишээ барааны зургийг src/pro/garmentAssets.ts-ээс авна. */
  url?: string;
  /** Өргөн / өндөр. */
  aspect: number;
  anchors: { left: ProPoint; right: ProPoint };
  /** Дээд хувцас (куртка г.м.): цамцны дээгүүр давхарлана. */
  outerwear?: boolean;
}

export interface ProVariant {
  id: string;
  label: string;
  /** Өнгөний цэг (#RRGGBB). */
  hex: string;
  /** Энэ өнгийн тунгалаг PNG (өөр бол). Үгүй бол үндсэн cutout.url. */
  url?: string;
}

export interface ProItem {
  id: string;
  /** true бол жишээ бараа: try-on, захиалгад орохгүй. */
  placeholder?: boolean;
  title: string;
  category: ProCategory;
  gender?: ProGender;
  priceCny: number;
  /** Try-on-д ашиглах цэвэр бүтээгдэхүүний зураг (https). */
  imageUrl: string;
  /** Taobao/Tmall барааны хуудас. */
  sourceUrl: string;
  /** Монгол карго агентын хуудас (заавал биш). */
  agentUrl?: string;
  sizes: ProSize[];
  /** Дүр дээр кодоор өмсгөх зүсэлт. Байхгүй бол зөвхөн каталогт харагдана. */
  cutout?: ProCutout;
  variants?: ProVariant[];
}

export interface ProCatalog {
  version: 1;
  note?: string;
  items: ProItem[];
}

const SOURCE_HOSTS = /^https:\/\/([a-z0-9-]+\.)*(taobao\.com|tmall\.com|tb\.cn)(\/|$)/i;
const ID_RE = /^[a-z0-9-]{3,64}$/;

function isPositive(n: unknown): boolean {
  return n === undefined || (typeof n === 'number' && Number.isFinite(n) && n > 0 && n < 300);
}

/** Барааны алдааны жагсаалт (хоосон бол зөв). Тест болон сервер хоёулаа ашиглана. */
export function validateProItem(item: ProItem): string[] {
  const e: string[] = [];
  if (!ID_RE.test(item.id)) e.push('id');
  if (typeof item.title !== 'string' || item.title.trim().length === 0) e.push('title');
  if (!(PRO_CATEGORIES as readonly string[]).includes(item.category)) e.push('category');
  if (item.gender !== undefined && !(PRO_GENDERS as readonly string[]).includes(item.gender)) e.push('gender');
  if (typeof item.priceCny !== 'number' || !Number.isFinite(item.priceCny) || item.priceCny < 0) e.push('priceCny');
  if (!Array.isArray(item.sizes) || item.sizes.length === 0) e.push('sizes');
  else {
    const labels = new Set<string>();
    for (const s of item.sizes) {
      if (typeof s.label !== 'string' || s.label.trim() === '' || labels.has(s.label)) e.push('sizes.label');
      labels.add(s.label);
      if (![s.chestCm, s.waistCm, s.hipCm, s.lengthCm].every(isPositive)) e.push('sizes.cm');
    }
  }
  if (item.cutout) {
    const c = item.cutout;
    const unit = (p: ProPoint | undefined) => !!p && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;
    if (!(c.aspect > 0 && c.aspect < 10)) e.push('cutout.aspect');
    if (!unit(c.anchors?.left) || !unit(c.anchors?.right) || c.anchors.left.x >= c.anchors.right.x) e.push('cutout.anchors');
    if (c.url !== undefined && !/^https:\/\/\S+\.png(\?\S*)?$/i.test(c.url)) e.push('cutout.url');
    if (!item.placeholder && !c.url) e.push('cutout.url');
    for (const v of item.variants ?? []) {
      if (!/^#[0-9a-f]{6}$/i.test(v.hex) || v.label.trim() === '' || v.id.trim() === '') e.push('variants');
    }
  }
  if (item.placeholder) {
    // Жишээ бараанд бодит мэт холбоос тавихгүй.
    if (item.sourceUrl !== '') e.push('placeholder.sourceUrl');
    if (item.agentUrl) e.push('placeholder.agentUrl');
  } else {
    if (!/^https:\/\/\S+$/.test(item.imageUrl)) e.push('imageUrl');
    if (!SOURCE_HOSTS.test(item.sourceUrl)) e.push('sourceUrl');
    if (item.priceCny <= 0) e.push('priceCny');
    if (item.agentUrl !== undefined && !/^https:\/\/\S+$/.test(item.agentUrl)) e.push('agentUrl');
  }
  return e;
}

export const proCatalog = raw as ProCatalog;

export function getProItem(id: string): ProItem | undefined {
  return proCatalog.items.find((i) => i.id === id);
}

/** Try-on хийж болох эсэх (жишээ биш, зурагтай). */
export function isTryOnReady(item: ProItem): boolean {
  return !item.placeholder && /^https:\/\/\S+$/.test(item.imageUrl);
}

/** "Захиалах" холбоос: агент байвал түүнийг, үгүй бол Taobao. Жишээ бараанд null. */
export function orderUrl(item: ProItem): string | null {
  if (item.placeholder) return null;
  return item.agentUrl ?? (item.sourceUrl || null);
}

/** Дүр дээр өмсгөх боломжтой эсэх (cutout-тай). */
export function isDressable(item: ProItem): boolean {
  return item.cutout !== undefined;
}
