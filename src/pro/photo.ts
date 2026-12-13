// Хэрэглэгчийн зураг ба AI дүр: санах ойд, эсвэл хэрэглэгч "энэ утсан дээр хадгалах"-ыг
// асаасан үед л localStorage-д. Supabase storage руу ХЭЗЭЭ Ч байршуулахгүй.
// Сервер рүү зөвхөн try-on/дүр үүсгэх хүсэлтийн үед (нэвтэрсэн, зөвшөөрсөн) явна, тэнд хадгалагдахгүй.

import { memoryStore } from '../db/localStorage';
import type { KeyValueStore } from '../db/localStorage';

export const PHOTO_KEYS = {
  saveOnDevice: 'amar.pro.saveOnDevice',
  body: 'amar.pro.photo.body',
  face: 'amar.pro.photo.face',
  figure: 'amar.pro.figure',
  pose: 'amar.pro.pose',
} as const;

export type PhotoSlot = 'body' | 'face' | 'figure';

export const MAX_SIDE_PX = 1024;
/** Нэг зургийн base64 урт (≈ 1.1 MB байт). Серверийн 3 MB хязгаараас хол бага. */
export const MAX_DATA_URI_CHARS = 1_500_000;

// ---------------------------------------------------------------------------
// Хадгалалт
// ---------------------------------------------------------------------------
function defaultKv(): KeyValueStore {
  const g = globalThis as { localStorage?: KeyValueStore };
  try {
    if (g.localStorage) return g.localStorage;
  } catch {
    // санах ой руу
  }
  return memoryStore();
}

export interface PhotoStore {
  get(slot: PhotoSlot): string | null;
  set(slot: PhotoSlot, dataUri: string | null): void;
  saveOnDevice(): boolean;
  /** Унтраавал утсан дээрх хуулбарыг шууд устгана (санах ойд үлдэнэ). */
  setSaveOnDevice(on: boolean): void;
  /** Бүх зураг, дүрийг (санах ой + утас) устгана. */
  clear(): void;
}

export function createPhotoStore(kv: KeyValueStore = defaultKv()): PhotoStore {
  const mem = new Map<PhotoSlot, string>();
  const slots: PhotoSlot[] = ['body', 'face', 'figure'];
  const persist = () => kv.getItem(PHOTO_KEYS.saveOnDevice) === '1';
  const wipeDevice = () => {
    slots.forEach((s) => kv.removeItem(PHOTO_KEYS[s]));
    // Дүрийн биеийн цэгүүд мөн дүрээс гарсан өгөгдөл тул хамт устна.
    kv.removeItem(PHOTO_KEYS.pose);
  };

  return {
    get(slot) {
      return mem.get(slot) ?? (persist() ? kv.getItem(PHOTO_KEYS[slot]) : null);
    },
    set(slot, dataUri) {
      if (dataUri === null) {
        mem.delete(slot);
        kv.removeItem(PHOTO_KEYS[slot]);
        return;
      }
      mem.set(slot, dataUri);
      if (persist()) {
        try {
          kv.setItem(PHOTO_KEYS[slot], dataUri);
        } catch {
          // localStorage дүүрсэн: санах ойд л үлдэнэ
        }
      }
    },
    saveOnDevice: persist,
    setSaveOnDevice(on) {
      if (on) {
        kv.setItem(PHOTO_KEYS.saveOnDevice, '1');
        for (const s of slots) {
          const v = mem.get(s);
          if (v) {
            try {
              kv.setItem(PHOTO_KEYS[s], v);
            } catch {
              // дүүрсэн
            }
          }
        }
      } else {
        kv.removeItem(PHOTO_KEYS.saveOnDevice);
        wipeDevice();
      }
    },
    clear() {
      mem.clear();
      wipeDevice();
      kv.removeItem(PHOTO_KEYS.saveOnDevice);
    },
  };
}

let shared: PhotoStore | null = null;
/** Аппын нэг зургийн сан. */
export function photoStore(): PhotoStore {
  shared ??= createPhotoStore();
  return shared;
}

// ---------------------------------------------------------------------------
// Багасгах, шахах (вэб хөтөч). ≤1024 px, JPEG.
// ---------------------------------------------------------------------------
export type PrepareResult = { ok: true; dataUri: string } | { ok: false; error: 'unsupported' | 'badImage' | 'tooLarge' };

/** Зургийн хэмжээг тооцох цэвэр функц (тест). */
export function fitWithin(w: number, h: number, max = MAX_SIDE_PX): { width: number; height: number } {
  if (w <= 0 || h <= 0) return { width: 0, height: 0 };
  const k = Math.min(1, max / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
}

interface CanvasLike {
  width: number;
  height: number;
  getContext(id: '2d'): { drawImage(img: unknown, x: number, y: number, w: number, h: number): void } | null;
  toDataURL(type: string, quality?: number): string;
}

interface DocLike {
  createElement(tag: 'canvas'): CanvasLike;
}

interface ImageLike {
  width: number;
  height: number;
  close?: () => void;
}

type CreateBitmap = (src: Blob) => Promise<ImageLike>;

/**
 * Вэб: File/Blob (input type=file) эсвэл data URI-г ≤1024 px JPEG болгоно.
 * EXIF эргэлтийг createImageBitmap-ийн imageOrientation: 'from-image' засна. EXIF (байршил г.м.) шинэ зурагт орохгүй.
 */
export async function preparePhoto(src: Blob | string): Promise<PrepareResult> {
  const g = globalThis as { document?: DocLike; createImageBitmap?: (b: Blob, o?: object) => Promise<ImageLike>; fetch?: typeof fetch };
  if (!g.document || !g.createImageBitmap) return { ok: false, error: 'unsupported' };
  const create: CreateBitmap = (b) => g.createImageBitmap!(b, { imageOrientation: 'from-image' });
  let blob: Blob;
  try {
    blob = typeof src === 'string' ? await (await fetch(src)).blob() : src;
  } catch {
    return { ok: false, error: 'badImage' };
  }
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(blob.type) && blob.type !== '') return { ok: false, error: 'badImage' };
  if (blob.size > 25 * 1024 * 1024) return { ok: false, error: 'tooLarge' };
  let img: ImageLike;
  try {
    img = await create(blob);
  } catch {
    return { ok: false, error: 'badImage' };
  }
  const { width, height } = fitWithin(img.width, img.height);
  if (width < 64 || height < 64) return { ok: false, error: 'badImage' };
  const canvas = g.document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { ok: false, error: 'unsupported' };
  ctx.drawImage(img, 0, 0, width, height);
  img.close?.();
  for (const q of [0.85, 0.75, 0.6, 0.5]) {
    const uri = canvas.toDataURL('image/jpeg', q);
    if (uri.startsWith('data:image/jpeg') && uri.length <= MAX_DATA_URI_CHARS) return { ok: true, dataUri: uri };
  }
  return { ok: false, error: 'tooLarge' };
}
