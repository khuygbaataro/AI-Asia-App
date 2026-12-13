// Pro горимын төлөв (Zustand). Бүх зүйл зөвхөн энэ утсан дээр.
// Хэмжээ → src/pro/measurements.ts, зураг/дүр → src/pro/photo.ts.

import { create } from 'zustand';

import type { ProItem } from '../pro/catalog';
import type { Measurements, SizeSuggestion } from '../pro/measurements';
import { clearMeasurements, emptyMeasurements, loadMeasurements, saveMeasurements, suggestSize } from '../pro/measurements';
import type { PhotoSlot } from '../pro/photo';
import { photoStore } from '../pro/photo';
import { poseStore } from '../pro/pose';

export interface ProState {
  measurements: Measurements;
  saveOnDevice: boolean;
  body: string | null;
  face: string | null;
  figure: string | null;

  /** Апп нээгдэхэд (эсвэл Pro дэлгэц рүү ороход) нэг удаа. */
  hydrate(): void;
  updateMeasurements(patch: Partial<Measurements>): void;
  setPhoto(slot: PhotoSlot, dataUri: string | null): void;
  setSaveOnDevice(on: boolean): void;
  sizeFor(item: ProItem): SizeSuggestion | null;
  /** Pro-гийн бүх өгөгдлийг устгана (хэмжээ, зураг, дүр). */
  clear(): void;
}

export const useProState = create<ProState>((set, get) => ({
  measurements: emptyMeasurements(),
  saveOnDevice: false,
  body: null,
  face: null,
  figure: null,

  hydrate() {
    const ps = photoStore();
    set({
      measurements: loadMeasurements(),
      saveOnDevice: ps.saveOnDevice(),
      body: ps.get('body'),
      face: ps.get('face'),
      figure: ps.get('figure'),
    });
  },
  updateMeasurements(patch) {
    set({ measurements: saveMeasurements({ ...get().measurements, ...patch }) });
  },
  setPhoto(slot, dataUri) {
    photoStore().set(slot, dataUri);
    if (slot === 'figure') poseStore().clear();
    set({ [slot]: dataUri } as Pick<ProState, PhotoSlot>);
  },
  setSaveOnDevice(on) {
    photoStore().setSaveOnDevice(on);
    set({ saveOnDevice: on });
  },
  sizeFor(item) {
    return suggestSize(get().measurements, item);
  },
  clear() {
    clearMeasurements();
    photoStore().clear();
    poseStore().clear();
    set({ measurements: emptyMeasurements(), saveOnDevice: false, body: null, face: null, figure: null });
  },
}));
