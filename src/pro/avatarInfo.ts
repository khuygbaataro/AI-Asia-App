// AI дүр (figure) үүсгэхэд утаснаас гарах мэдээлэл. Цэвэр модуль (сервер ч ашиглана).
// Утаснаас гарах ЗӨВХӨН: зураг(ууд) + доорх 3 enum утга (бүгд заавал биш).
// Жин, см-ийн тоо, нэр, имэйл, ID хэзээ ч илгээгдэхгүй. Өндрийг утсан дээр 3 бүлгийн нэг болгоно.

export const FIGURE_GENDERS = ['female', 'male'] as const;
export type FigureGender = (typeof FIGURE_GENDERS)[number];

/** Хэрэглэгч өөрөө сонгосон биеийн хэлбэр (аватарын 3 хэлбэртэй ижил). Жингээс тооцохгүй. */
export const FIGURE_BUILDS = ['slim', 'medium', 'broad'] as const;
export type FigureBuild = (typeof FIGURE_BUILDS)[number];

export const HEIGHT_BANDS = ['short', 'average', 'tall'] as const;
export type HeightBand = (typeof HEIGHT_BANDS)[number];

/** Сервер рүү илгээгдэх мэдээлэл яг энэ. */
export interface FigureInfo {
  gender?: FigureGender;
  build?: FigureBuild;
  heightBand?: HeightBand;
}

/** Өндрийг (см) утсан дээр бүлэг болгоно. Тоо өөрөө утаснаас гарахгүй. */
export function heightBandOf(heightCm: number | undefined, gender?: FigureGender): HeightBand | undefined {
  if (heightCm === undefined || !Number.isFinite(heightCm) || heightCm < 100 || heightCm > 230) return undefined;
  const [lo, hi] = gender === 'female' ? [155, 170] : gender === 'male' ? [165, 182] : [160, 178];
  if (heightCm < lo) return 'short';
  if (heightCm > hi) return 'tall';
  return 'average';
}

function pick<T extends string>(v: unknown, allowed: readonly T[]): T | undefined {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : undefined;
}

/** Мэдэгдэхгүй утгыг хаяна (сервер дээр чөлөөт текст prompt руу орохгүй). */
export function parseFigureInfo(input: unknown): FigureInfo {
  if (!input || typeof input !== 'object') return {};
  const o = input as Record<string, unknown>;
  const out: FigureInfo = {};
  const g = pick(o.gender, FIGURE_GENDERS);
  const b = pick(o.build, FIGURE_BUILDS);
  const h = pick(o.heightBand, HEIGHT_BANDS);
  if (g) out.gender = g;
  if (b) out.build = b;
  if (h) out.heightBand = h;
  return out;
}
