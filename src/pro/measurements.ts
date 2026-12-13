// Биеийн хэмжээ: ЗӨВХӨН энэ утсан дээр. Сервер рүү хэзээ ч илгээхгүй, BMI/оноо болгож харуулахгүй.
// Ганц зорилго: каталогийн бараанд размер санал болгох (suggestSize).
// Биеийн жинг хэзээ ч асуухгүй, хадгалахгүй (өмнөх хувилбарын weightKg-г уншихад хаяна).

import { memoryStore } from '../db/localStorage';
import type { KeyValueStore } from '../db/localStorage';
import type { ProCategory, ProItem, ProSize } from './catalog';

export const MEASUREMENTS_KEY = 'amar.pro.measurements';

export const FIT_PREFERENCES = ['slim', 'regular', 'loose'] as const;
export type FitPreference = (typeof FIT_PREFERENCES)[number];

export interface Measurements {
  version: 1;
  heightCm?: number;
  chestCm?: number;
  waistCm?: number;
  hipCm?: number;
  /** Ихэвчлэн өмсдөг размер ("M", "30" г.м.). */
  usualSize?: string;
  fit: FitPreference;
}

export function emptyMeasurements(): Measurements {
  return { version: 1, fit: 'regular' };
}

const RANGES: Record<'heightCm' | 'chestCm' | 'waistCm' | 'hipCm', [number, number]> = {
  heightCm: [100, 230],
  chestCm: [50, 200],
  waistCm: [40, 200],
  hipCm: [50, 200],
};

function num(v: unknown, key: keyof typeof RANGES): number | undefined {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v;
  if (typeof n !== 'number' || !Number.isFinite(n)) return undefined;
  const [lo, hi] = RANGES[key];
  return n >= lo && n <= hi ? Math.round(n * 10) / 10 : undefined;
}

/**
 * Ямар ч хэлбэрийн өгөгдлийг (хуучин хувилбар, гараар оруулсан) цэвэр Measurements болгоно.
 * Migration: version байхгүй (v0, тоонууд string) хуучин өгөгдлийг ч хөрвүүлнэ. Мэдэгдэхгүй түлхүүрийг хаяна.
 */
export function parseMeasurements(input: unknown): Measurements {
  const out = emptyMeasurements();
  if (!input || typeof input !== 'object') return out;
  const o = input as Record<string, unknown>;
  if (o.version !== undefined && o.version !== 1) return out;
  for (const k of Object.keys(RANGES) as (keyof typeof RANGES)[]) {
    const v = num(o[k], k);
    if (v !== undefined) out[k] = v;
  }
  if (typeof o.usualSize === 'string' && o.usualSize.trim() !== '') out.usualSize = o.usualSize.trim().slice(0, 12);
  if (typeof o.fit === 'string' && (FIT_PREFERENCES as readonly string[]).includes(o.fit)) out.fit = o.fit as FitPreference;
  return out;
}

function defaultKv(): KeyValueStore {
  const g = globalThis as { localStorage?: KeyValueStore };
  try {
    if (g.localStorage) return g.localStorage;
  } catch {
    // санах ой руу
  }
  return memoryStore();
}

const fallback = defaultKv();

export function loadMeasurements(kv: KeyValueStore = fallback): Measurements {
  try {
    const raw = kv.getItem(MEASUREMENTS_KEY);
    if (!raw) return emptyMeasurements();
    const parsed = parseMeasurements(JSON.parse(raw));
    // Хуучин хувилбарт хадгалагдсан жинг утаснаас бүрмөсөн арилгана.
    if (raw.includes('weightKg')) kv.setItem(MEASUREMENTS_KEY, JSON.stringify(parsed));
    return parsed;
  } catch {
    return emptyMeasurements();
  }
}

export function saveMeasurements(m: Partial<Measurements>, kv: KeyValueStore = fallback): Measurements {
  const clean = parseMeasurements({ ...m, version: 1 });
  kv.setItem(MEASUREMENTS_KEY, JSON.stringify(clean));
  return clean;
}

export function clearMeasurements(kv: KeyValueStore = fallback): void {
  kv.removeItem(MEASUREMENTS_KEY);
}

// ---------------------------------------------------------------------------
// Размер санал болгох (цэвэр функц). Биеийн тухай дүгнэлт хэзээ ч гаргахгүй:
// зөвхөн "энэ барааны аль размер ойр вэ" гэдгийг л буцаана.
// ---------------------------------------------------------------------------

type Dim = 'chestCm' | 'waistCm' | 'hipCm';

/** Ангилал бүрт харьцуулах хэмжээ. */
const DIMS: Record<ProCategory, Dim[]> = {
  tops: ['chestCm', 'waistCm'],
  bottoms: ['waistCm', 'hipCm'],
  'one-pieces': ['chestCm', 'waistCm', 'hipCm'],
};

/** Хувцас биеэс хэдэн см том байх нь тав тухтай вэ (сул зай, ease). */
const EASE: Record<FitPreference, Record<Dim, number>> = {
  slim: { chestCm: 4, waistCm: 0, hipCm: 3 },
  regular: { chestCm: 8, waistCm: 2, hipCm: 6 },
  loose: { chestCm: 14, waistCm: 4, hipCm: 10 },
};

/** Хувцас биеэс жижиг байвал торгууль илүү (давчуу нь сул байхаас муу). */
const TIGHT_PENALTY = 2;

export interface SizeSuggestion {
  label: string;
  basis: 'measurements' | 'usualSize';
}

function scoreSize(size: ProSize, m: Measurements, dims: Dim[]): number | null {
  let total = 0;
  let used = 0;
  for (const d of dims) {
    const body = m[d];
    const garment = size[d];
    if (body === undefined || garment === undefined) continue;
    const target = body + EASE[m.fit][d];
    const diff = garment - target;
    total += garment < body ? Math.abs(diff) * TIGHT_PENALTY + 100 : diff < 0 ? -diff * TIGHT_PENALTY : diff;
    used++;
  }
  return used === 0 ? null : total / used;
}

function norm(label: string): string {
  return label.trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Хамгийн ойр размер. Харьцуулах хэмжээ байхгүй бол ихэвчлэн өмсдөг размер (бараанд байвал).
 * Мэдэхгүй бол null (UI "размерын хүснэгтийг хар" гэж харуулна).
 */
export function suggestSize(m: Measurements, item: ProItem): SizeSuggestion | null {
  const dims = DIMS[item.category];
  let best: { label: string; score: number } | null = null;
  for (const s of item.sizes) {
    const score = scoreSize(s, m, dims);
    if (score === null) continue;
    if (!best || score < best.score) best = { label: s.label, score };
  }
  if (best) return { label: best.label, basis: 'measurements' };
  if (m.usualSize) {
    const want = norm(m.usualSize);
    const hit = item.sizes.find((s) => norm(s.label) === want);
    if (hit) return { label: hit.label, basis: 'usualSize' };
  }
  return null;
}
