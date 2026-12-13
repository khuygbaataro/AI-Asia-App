// Pro горимын клиент API: /api/avatar (AI дүр үүсгэх), /api/tryon (хувцас өмсгөх).
// Зочин (local) горимд ажиллахгүй: notSignedIn. Session token-оор л дуудна.
// Утаснаас гарах мэдээлэл (зөвшөөрлийн текст үүнтэй таарах ёстой):
//   /api/avatar: бүтэн биеийн зураг, (заавал биш) нүүрний зураг, FigureInfo {gender?, build?, heightBand?}
//   /api/tryon:  AI дүр (эсвэл зураг) + барааны id
// Хэзээ ч: жин, см-ийн тоо, нэр, имэйл, mood, тестийн өгөгдөл.

import { getCloud } from '../cloud/client';
import { useAccount } from '../state/account';
import type { FigureInfo } from './avatarInfo';
import { parseFigureInfo } from './avatarInfo';

export type ProError =
  | 'notSignedIn'
  | 'limit'
  | 'offline'
  | 'badImage'
  | 'tooLarge'
  /** Зурагнаас бие (поз) олдсонгүй: бүтэн биеийн зураг хэрэгтэй. */
  | 'pose'
  /** Бараа try-on-д бэлэн биш (жишээ бараа, зураггүй). */
  | 'itemUnavailable'
  | 'timeout'
  | 'failed';

export interface ProImage {
  /** data:image/jpeg;base64,... */
  image: string;
  /** Мок горимд: зургийн дээр тавих хувцасны зураг (байвал). */
  overlayUrl: string | null;
  /** true бол сервер дээр FASHN түлхүүр байхгүй, жинхэнэ AI биш. UI "туршилтын мок" гэж харуулна. */
  mock: boolean;
  /** Өнөөдөр үлдсэн оролдлого. */
  remaining: number;
}

export type ProResult = { ok: true; value: ProImage } | { ok: false; error: ProError };

export interface ProDeps {
  isSignedIn: () => boolean;
  getToken: () => Promise<string | null>;
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  baseUrl: string;
}

function defaultDeps(): ProDeps {
  return {
    isSignedIn: () => useAccount.getState().mode === 'cloud',
    getToken: async () => {
      const c = getCloud();
      if (!c) return null;
      try {
        const { data } = await c.auth.getSession();
        return data.session?.access_token ?? null;
      } catch {
        return null;
      }
    },
    fetch: (u, i) => fetch(u, i),
    baseUrl: '',
  };
}

const KNOWN: readonly ProError[] = ['notSignedIn', 'limit', 'badImage', 'tooLarge', 'pose', 'itemUnavailable', 'timeout', 'failed'];

function mapServerError(status: number, code: unknown): ProError {
  if (typeof code === 'string' && (KNOWN as readonly string[]).includes(code)) return code as ProError;
  if (status === 401) return 'notSignedIn';
  if (status === 429) return 'limit';
  if (status === 413) return 'tooLarge';
  return 'failed';
}

async function post(path: string, body: unknown, deps: ProDeps): Promise<ProResult> {
  if (!deps.isSignedIn()) return { ok: false, error: 'notSignedIn' };
  const token = await deps.getToken();
  if (!token) return { ok: false, error: 'notSignedIn' };
  let res: Response;
  try {
    res = await deps.fetch(`${deps.baseUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      credentials: 'same-origin',
    });
  } catch {
    return { ok: false, error: 'offline' };
  }
  let data: Record<string, unknown> | null = null;
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }
  if (!res.ok || !data || data.ok !== true) return { ok: false, error: mapServerError(res.status, data?.error) };
  const image = data.image;
  if (typeof image !== 'string' || !image.startsWith('data:image/')) return { ok: false, error: 'failed' };
  return {
    ok: true,
    value: {
      image,
      overlayUrl: typeof data.overlayUrl === 'string' ? data.overlayUrl : null,
      mock: data.mock === true,
      remaining: typeof data.remaining === 'number' ? data.remaining : 0,
    },
  };
}

export interface FigurePhotos {
  /** preparePhoto()-оор бэлдсэн бүтэн биеийн зураг. */
  body: string;
  /** Нүүрний ойрын зураг (заавал биш, царай илүү төстэй гарна). */
  face?: string;
}

/** Хэрэглэгчийн бодит AI дүрийг үүсгэнэ. Үр дүнг photoStore().set('figure', ...)-оор хадгална. */
export function generateAvatar(photos: FigurePhotos, info: FigureInfo, deps: ProDeps = defaultDeps()): Promise<ProResult> {
  const body: Record<string, unknown> = { bodyPhoto: photos.body, info: parseFigureInfo(info) };
  if (photos.face) body.facePhoto = photos.face;
  return post('/api/avatar', body, deps);
}

/** AI дүр (эсвэл зураг) дээр каталогийн барааг өмсгөнө. */
export function tryOn(modelImage: string, itemId: string, deps: ProDeps = defaultDeps()): Promise<ProResult> {
  return post('/api/tryon', { modelImage, itemId }, deps);
}
