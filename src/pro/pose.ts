// Дүрийн биеийн гол цэгүүд (мөр, ташаа, өвдөг, шагай). Хөтөч дотор (MediaPipe PoseLandmarker), утсан дээр.
// Зураг сервер рүү энэ зорилгоор илгээгдэхгүй. Загвар файлыг (зураггүй) хөтөч CDN-ээс татна.
// Илрүүлж чадахгүй бол стандарт харьцааны таамаглал (estimated: true) ашиглана.

import type * as MediaPipe from '@mediapipe/tasks-vision';

import { memoryStore } from '../db/localStorage';
import type { KeyValueStore } from '../db/localStorage';
import type { ProPoint } from './catalog';
import { PHOTO_KEYS, photoStore } from './photo';

export interface BodyPose {
  leftShoulder: ProPoint;
  rightShoulder: ProPoint;
  leftHip: ProPoint;
  rightHip: ProPoint;
  leftKnee: ProPoint;
  rightKnee: ProPoint;
  leftAnkle: ProPoint;
  rightAnkle: ProPoint;
}

export interface FigurePose {
  /** Дүрийн зургийн өргөн / өндөр. */
  aspect: number;
  /** 0–1 харьцаа (зургийн зүүн дээд = 0,0). left = зургийн зүүн тал. */
  points: BodyPose;
  /** true бол илрүүлээгүй, стандарт харьцаагаар таамагласан. */
  estimated: boolean;
  /** Аль дүрийн зурагт хамаарах вэ (figureKey). Зураг солигдсон бол хуучин цэгийг ашиглахгүй. */
  key?: string;
}

export const POSE_KEY = PHOTO_KEYS.pose;

/** Дүрийн зургийн хөнгөн "хурууны хээ": урт + дээж авсан тэмдэгтүүдийн hash. */
export function figureKey(uri: string): string {
  let h = 5381;
  const step = Math.max(1, Math.floor(uri.length / 512));
  for (let i = 0; i < uri.length; i += step) h = ((h << 5) + h + uri.charCodeAt(i)) | 0;
  return `${uri.length}:${(h >>> 0).toString(36)}`;
}

/** Стандарт зогсолт (урдаас, гараа хажуудаа) гэж үзсэн таамаглал. */
export function defaultPose(aspect: number): FigurePose {
  const p = (x: number, y: number): ProPoint => ({ x, y });
  return {
    aspect,
    estimated: true,
    points: {
      leftShoulder: p(0.38, 0.22),
      rightShoulder: p(0.62, 0.22),
      leftHip: p(0.44, 0.52),
      rightHip: p(0.56, 0.52),
      leftKnee: p(0.44, 0.73),
      rightKnee: p(0.56, 0.73),
      leftAnkle: p(0.44, 0.93),
      rightAnkle: p(0.56, 0.93),
    },
  };
}

function inUnit(p: ProPoint): boolean {
  return Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= -0.05 && p.x <= 1.05 && p.y >= -0.05 && p.y <= 1.05;
}

/** Илрүүлсэн цэгүүд бодитой эсэх (мөр ташаанаас дээгүүр, дарааллаа). */
export function isPlausible(b: BodyPose): boolean {
  if (!Object.values(b).every(inUnit)) return false;
  const shoulderY = (b.leftShoulder.y + b.rightShoulder.y) / 2;
  const hipY = (b.leftHip.y + b.rightHip.y) / 2;
  const kneeY = (b.leftKnee.y + b.rightKnee.y) / 2;
  const ankleY = (b.leftAnkle.y + b.rightAnkle.y) / 2;
  const sw = Math.abs(b.leftShoulder.x - b.rightShoulder.x);
  return shoulderY < hipY && hipY < kneeY && kneeY < ankleY && sw > 0.08 && hipY - shoulderY > 0.12;
}

/** Зүүн/баруун цэгийг зургийн x-ээр эрэмбэлнэ (зургийн зүүн = left). */
export function orderPose(b: BodyPose): BodyPose {
  const pair = (l: ProPoint, r: ProPoint): [ProPoint, ProPoint] => (l.x <= r.x ? [l, r] : [r, l]);
  const [lS, rS] = pair(b.leftShoulder, b.rightShoulder);
  const [lH, rH] = pair(b.leftHip, b.rightHip);
  const [lK, rK] = pair(b.leftKnee, b.rightKnee);
  const [lA, rA] = pair(b.leftAnkle, b.rightAnkle);
  return { leftShoulder: lS, rightShoulder: rS, leftHip: lH, rightHip: rH, leftKnee: lK, rightKnee: rK, leftAnkle: lA, rightAnkle: rA };
}

/** MediaPipe landmark (33 цэг) → BodyPose. 11,12 мөр · 23,24 ташаа · 25,26 өвдөг · 27,28 шагай. */
export function poseFromLandmarks(lm: readonly { x: number; y: number }[]): BodyPose | null {
  const at = (i: number): ProPoint | null => {
    const q = lm[i];
    return q ? { x: q.x, y: q.y } : null;
  };
  const [a, b, c, d, e, f, g, h] = [11, 12, 23, 24, 25, 26, 27, 28].map(at);
  if (!a || !b || !c || !d || !e || !f || !g || !h) return null;
  const body = orderPose({ leftShoulder: a, rightShoulder: b, leftHip: c, rightHip: d, leftKnee: e, rightKnee: f, leftAnkle: g, rightAnkle: h });
  return isPlausible(body) ? body : null;
}

// ---------------------------------------------------------------------------
// Илрүүлэлт (вэб). Сан lazy ачаалагдана.
// ---------------------------------------------------------------------------
// Хувилбарыг яг тогтоосон (pinned). Production-оос өмнө өөрийн серверт (self-host) шилжүүлнэ: docs/progress.md.
const MP_VERSION = '1.3.0';
const MP_BUNDLE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/vision_bundle.mjs`;
const WASM_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

interface ImgEl {
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  decode(): Promise<void>;
}

async function loadImage(uri: string): Promise<ImgEl | null> {
  const Ctor = (globalThis as { Image?: new () => ImgEl }).Image;
  if (!Ctor || typeof document === 'undefined') return null;
  const img = new Ctor();
  img.src = uri;
  try {
    await img.decode();
  } catch {
    return null;
  }
  return img.naturalWidth > 0 ? img : null;
}

/** Дүрийн цэгүүдийг илрүүлнэ. Чадахгүй бол стандарт таамаглал. Алдаа шиднэ гэж үгүй. */
export async function detectPose(uri: string): Promise<FigurePose> {
  const img = await loadImage(uri);
  const aspect = img ? img.naturalWidth / img.naturalHeight : 3 / 4;
  if (!img) return defaultPose(aspect);
  try {
    // Metro-ийн багцад оруулахгүй: хөтөч CDN-ээс шууд (lazy) ачаална. Сан зөвхөн төрлийн мэдээлэлд.
    const dynImport = new Function('u', 'return import(u)') as (u: string) => Promise<typeof MediaPipe>;
    const mp = await dynImport(MP_BUNDLE);
    const fileset = await mp.FilesetResolver.forVisionTasks(WASM_BASE);
    const landmarker = await mp.PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_URL },
      runningMode: 'IMAGE',
      numPoses: 1,
    });
    const res = landmarker.detect(img as unknown as HTMLImageElement);
    landmarker.close();
    const lm = res.landmarks[0];
    const body = lm ? poseFromLandmarks(lm) : null;
    if (body) return { aspect, points: body, estimated: false };
  } catch {
    // сүлжээ, wasm, загвар ачаалагдсангүй: таамаглал руу
  }
  return defaultPose(aspect);
}

// ---------------------------------------------------------------------------
// Хадгалалт: санах ойд, "энэ утсан дээр хадгалах" асаалттай бол localStorage-д.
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

export interface PoseStore {
  /** key өгвөл зөвхөн тэр зурагт хамаарах цэгийг буцаана. */
  get(key?: string): FigurePose | null;
  set(p: FigurePose | null, key?: string): void;
  clear(): void;
}

export function createPoseStore(kv: KeyValueStore = defaultKv(), persist: () => boolean = () => photoStore().saveOnDevice()): PoseStore {
  let mem: FigurePose | null = null;
  return {
    get(key) {
      const ok = (o: FigurePose | null): FigurePose | null => (o && (key === undefined || o.key === key) ? o : null);
      if (mem) return ok(mem);
      if (!persist()) return null;
      try {
        const raw = kv.getItem(POSE_KEY);
        const o = raw ? (JSON.parse(raw) as FigurePose) : null;
        return ok(o && typeof o.aspect === 'number' && isPlausible(o.points) ? o : null);
      } catch {
        return null;
      }
    },
    set(p, key) {
      mem = p && key !== undefined ? { ...p, key } : p;
      p = mem;
      if (p === null) {
        kv.removeItem(POSE_KEY);
        return;
      }
      if (persist()) {
        try {
          kv.setItem(POSE_KEY, JSON.stringify(p));
        } catch {
          // дүүрсэн
        }
      }
    },
    clear() {
      mem = null;
      kv.removeItem(POSE_KEY);
    },
  };
}

let shared: PoseStore | null = null;
export function poseStore(): PoseStore {
  shared ??= createPoseStore();
  return shared;
}
