// Кодоор өмсгөх: хувцасны холбох цэгүүдийг биеийн цэгүүдтэй давхцуулах (төстэй хувиргалт: масштаб + эргэлт + шилжилт).
// Цэвэр функцүүд (React Native import хийхгүй): тест хийхэд амархан.

import type { ProCategory, ProItem, ProPoint } from './catalog';
import type { FigurePose } from './pose';

export type Slot = 'bottom' | 'top' | 'dress' | 'outer';

/** Давхаргын дараалал: доороос дээш. */
export const SLOT_ORDER: Slot[] = ['bottom', 'dress', 'top', 'outer'];

export interface Equip {
  id: string;
  variant: string | null;
}

export type Equipped = Partial<Record<Slot, Equip>>;

export function slotOf(item: ProItem): Slot {
  if (item.cutout?.outerwear) return 'outer';
  const c: ProCategory = item.category;
  return c === 'bottoms' ? 'bottom' : c === 'one-pieces' ? 'dress' : 'top';
}

/**
 * Хувцас өмсөх/тайлах. Өмссөн хувцас дээр дахин дарвал тайлна.
 * Даашинз өмсөхөд дээд, доод хувцас тайлагдана; дээд/доод өмсөхөд даашинз тайлагдана.
 */
export function toggleEquip(cur: Equipped, item: ProItem, variant: string | null): Equipped {
  const slot = slotOf(item);
  const have = cur[slot];
  if (have && have.id === item.id && have.variant === variant) {
    const next = { ...cur };
    delete next[slot];
    return next;
  }
  const next: Equipped = { ...cur, [slot]: { id: item.id, variant } };
  if (slot === 'dress') {
    delete next.top;
    delete next.bottom;
  }
  if (slot === 'top' || slot === 'bottom') delete next.dress;
  return next;
}

export interface Transform {
  /** Хувцасны зургийн зүүн дээд булангийн шилжилт (px). */
  tx: number;
  ty: number;
  /** Радиан. */
  rotation: number;
  scale: number;
}

function bodyPair(slot: Slot, pose: FigurePose): [ProPoint, ProPoint] {
  const b = pose.points;
  return slot === 'bottom' ? [b.leftHip, b.rightHip] : [b.leftShoulder, b.rightShoulder];
}

/**
 * Хувцасны (left,right) цэгийг биеийн (зүүн,баруун) цэгт давхцуулах төстэй хувиргалт.
 * Гаралт: garmentW × (garmentW/aspect) px хэмжээтэй зургийг transformOrigin "0 0"-той
 * `translate(tx,ty) rotate(rotation) scale(scale)` гэж хэрэглэнэ.
 */
export function garmentTransform(item: ProItem, pose: FigurePose, stageW: number, stageH: number, garmentW: number): Transform | null {
  const c = item.cutout;
  if (!c) return null;
  const garmentH = garmentW / c.aspect;
  const [bl, br] = bodyPair(slotOf(item), pose);
  const gl = { x: c.anchors.left.x * garmentW, y: c.anchors.left.y * garmentH };
  const gr = { x: c.anchors.right.x * garmentW, y: c.anchors.right.y * garmentH };
  const tl = { x: bl.x * stageW, y: bl.y * stageH };
  const tr = { x: br.x * stageW, y: br.y * stageH };
  const gLen = Math.hypot(gr.x - gl.x, gr.y - gl.y);
  const tLen = Math.hypot(tr.x - tl.x, tr.y - tl.y);
  if (gLen < 1e-6 || tLen < 1e-6) return null;
  const scale = tLen / gLen;
  const rotation = Math.atan2(tr.y - tl.y, tr.x - tl.x) - Math.atan2(gr.y - gl.y, gr.x - gl.x);
  const cos = Math.cos(rotation) * scale;
  const sin = Math.sin(rotation) * scale;
  // p' = s·R·p + t ба gl → tl
  return { tx: tl.x - (cos * gl.x - sin * gl.y), ty: tl.y - (sin * gl.x + cos * gl.y), rotation, scale };
}
