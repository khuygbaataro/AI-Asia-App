// Amar дүрийн төлөв. Зөвхөн утсан дээр: шат, услалт, хэрэгсэл. Сэтгэлзүйн өгөгдөл энд хадгалагдахгүй.
import { create } from 'zustand';

import type { AmarSlot, AmarState, Outcome } from '../amar/rules';
import { buyItem, earnedWater, newAmar, parseAmar, takeOff, waterLeft, waterOnce, wearItem } from '../amar/rules';
import type { KeyValueStore } from '../db/localStorage';
import { defaultStore } from '../db/localStorage';
import { activitiesOf, useApp } from './store';

export const AMAR_STORAGE_KEY = 'amar.character.v1';

export interface AmarStore {
  amar: AmarState;
  water(earned: number): Outcome;
  buy(earned: number, id: string): Outcome;
  wear(id: string): Outcome;
  takeOff(slot: AmarSlot): void;
  reset(): void;
}

export function createAmarStore(kv: KeyValueStore) {
  return create<AmarStore>((set, get) => {
    const save = (amar: AmarState) => {
      kv.setItem(AMAR_STORAGE_KEY, JSON.stringify(amar));
      set({ amar });
    };
    const apply = (r: Outcome): Outcome => {
      if (r.ok) save(r.state);
      return r;
    };
    return {
      amar: parseAmar(kv.getItem(AMAR_STORAGE_KEY)),
      water: (earned) => apply(waterOnce(get().amar, earned)),
      buy: (earned, id) => apply(buyItem(get().amar, earned, id)),
      wear: (id) => apply(wearItem(get().amar, id)),
      takeOff: (slot) => save(takeOff(get().amar, slot)),
      reset: () => {
        kv.removeItem(AMAR_STORAGE_KEY);
        set({ amar: newAmar() });
      },
    };
  });
}

export const useAmar = createAmarStore(defaultStore());

/** Цугласан нийт ус ба одоогийн үлдэгдэл. */
export function useWater(): { earned: number; left: number } {
  const data = useApp((s) => s.data);
  const amar = useAmar((s) => s.amar);
  const earned = earnedWater(activitiesOf(data));
  return { earned, left: waterLeft(amar, earned) };
}
