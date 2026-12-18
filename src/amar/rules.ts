// Amar дүрийн дүрэм (цэвэр функц, тесттэй). Тоонууд: «Amar avatar brand book v1» 3, 6, 9-р хэсэг.
// - Ус өдрийн алхмаас ирнэ: мэдрэмж +3, дасгал +5, тэмдэглэл +5. Алхам бүр өдөрт нэг удаа.
//   Агуулга (ямар мэдрэмж, юу бичсэн) нөлөөлөхгүй. Тест хэзээ ч ус өгөхгүй.
// - Услах −1. Нэг шатанд 3 удаа услахад дараагийн шат руу. Шат хэзээ ч буурахгүй, дүр хатахгүй.
// - Нийт цугласан усыг утсан дээрх алхмын түүхээс тооцно (тусад нь хадгалахгүй): давхардах, алдагдах боломжгүй.

import amarJson from '../../content/draft/amar.json';
import type { Activity, StepKind } from '../psych/habit';
import { stepsByDay } from '../psych/habit';

export const MAX_LEVEL = 10;
export const WATERINGS_PER_LEVEL = 3;
export const WATERING_COST = 1;
export const WATER_FOR_STEP: Record<StepKind, number> = { mood: 3, exercise: 5, journal: 5 };

export const SLOTS = ['hat', 'neck', 'eyes', 'fx'] as const;
export type AmarSlot = (typeof SLOTS)[number];
export type ItemId = 'straw' | 'leafcap' | 'beanie' | 'crown' | 'scarf' | 'bow' | 'round' | 'sun' | 'sparkle' | 'hearts';
export type Worn = Record<AmarSlot, ItemId | null>;

export interface AmarItem {
  id: ItemId;
  slot: AmarSlot;
  name: string;
  price: number;
}

export const ITEMS = amarJson.items as AmarItem[];

export function findItem(id: string): AmarItem | undefined {
  return ITEMS.find((i) => i.id === id);
}

export interface AmarState {
  version: 1;
  /** 1..10 */
  level: number;
  /** Энэ шатанд усалсан тоо, 0..2 */
  waterings: number;
  /** Нийт зарцуулсан дусал (услах, хэрэгсэл авах). */
  spent: number;
  owned: ItemId[];
  worn: Worn;
}

export function nothingWorn(): Worn {
  return { hat: null, neck: null, eyes: null, fx: null };
}

export function newAmar(): AmarState {
  return { version: 1, level: 1, waterings: 0, spent: 0, owned: [], worn: nothingWorn() };
}

/** Бүх алхмаас цугласан ус. */
export function earnedWater(activities: readonly Activity[]): number {
  let sum = 0;
  for (const steps of stepsByDay(activities).values()) for (const k of steps) sum += WATER_FOR_STEP[k];
  return sum;
}

export function waterLeft(state: AmarState, earned: number): number {
  return Math.max(0, earned - state.spent);
}

/** Тухайн шатанд энэ байрлалын хэрэгсэл харагдах эсэх: үр өмсөхгүй, модны хүзүү харагдахгүй. */
export function slotVisible(slot: AmarSlot, level: number): boolean {
  if (level < 2) return false;
  return slot !== 'neck' || level <= 8;
}

export type Outcome =
  | { ok: true; state: AmarState; leveledUp: boolean }
  | { ok: false; error: 'noWater' | 'full' | 'unknown' | 'owned' | 'notOwned' | 'hidden' };

export function waterOnce(state: AmarState, earned: number): Outcome {
  if (state.level >= MAX_LEVEL) return { ok: false, error: 'full' };
  if (waterLeft(state, earned) < WATERING_COST) return { ok: false, error: 'noWater' };
  const leveledUp = state.waterings + 1 >= WATERINGS_PER_LEVEL;
  return {
    ok: true,
    leveledUp,
    state: {
      ...state,
      spent: state.spent + WATERING_COST,
      level: leveledUp ? state.level + 1 : state.level,
      waterings: leveledUp ? 0 : state.waterings + 1,
    },
  };
}

/** Хэрэгсэл авч, шууд өмсүүлнэ. Одоогийн шатанд харагдахгүй зүйлийг зарахгүй. */
export function buyItem(state: AmarState, earned: number, id: string): Outcome {
  const item = findItem(id);
  if (!item) return { ok: false, error: 'unknown' };
  if (state.owned.includes(item.id)) return { ok: false, error: 'owned' };
  if (!slotVisible(item.slot, state.level)) return { ok: false, error: 'hidden' };
  if (waterLeft(state, earned) < item.price) return { ok: false, error: 'noWater' };
  return {
    ok: true,
    leveledUp: false,
    state: {
      ...state,
      spent: state.spent + item.price,
      owned: [...state.owned, item.id],
      worn: { ...state.worn, [item.slot]: item.id },
    },
  };
}

export function wearItem(state: AmarState, id: string): Outcome {
  const item = findItem(id);
  if (!item) return { ok: false, error: 'unknown' };
  if (!state.owned.includes(item.id)) return { ok: false, error: 'notOwned' };
  return { ok: true, leveledUp: false, state: { ...state, worn: { ...state.worn, [item.slot]: item.id } } };
}

export function takeOff(state: AmarState, slot: AmarSlot): AmarState {
  return { ...state, worn: { ...state.worn, [slot]: null } };
}

function int(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : fallback;
}

/** Хадгалсан төлөвийг уншина. Эвдэрсэн талбарыг аюулгүй утгаар орлуулна. */
export function parseAmar(raw: string | null): AmarState {
  const base = newAmar();
  if (!raw) return base;
  try {
    const d = JSON.parse(raw) as Partial<Record<keyof AmarState, unknown>> | null;
    if (!d || d.version !== 1) return base;
    const owned = ITEMS.filter((i) => Array.isArray(d.owned) && d.owned.includes(i.id)).map((i) => i.id);
    const w = (typeof d.worn === 'object' && d.worn !== null ? d.worn : {}) as Record<string, unknown>;
    const worn = nothingWorn();
    for (const slot of SLOTS) {
      const item = ITEMS.find((i) => i.id === w[slot] && i.slot === slot);
      if (item && owned.includes(item.id)) worn[slot] = item.id;
    }
    return {
      version: 1,
      level: int(d.level, 1, MAX_LEVEL, 1),
      waterings: int(d.waterings, 0, WATERINGS_PER_LEVEL - 1, 0),
      spent: int(d.spent, 0, Number.MAX_SAFE_INTEGER, 0),
      owned,
      worn,
    };
  } catch {
    return base;
  }
}
