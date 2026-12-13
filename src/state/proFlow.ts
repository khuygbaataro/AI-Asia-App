// Pro урсгалын түр төлөв: зөвшөөрөл, галбир. ЗӨВХӨН санах ойд (апп хаагдахад арилна),
// тиймээс дүр дахин бүтээх бүрт зөвшөөрлийг шинээр асууна.
import { create } from 'zustand';

import type { FigureBuild } from '../pro/avatarInfo';
import type { Equipped } from '../pro/dress';

export interface ProFlowState {
  consented: boolean;
  build: FigureBuild | null;
  /** Дүр дээр одоо өмссөн хувцас (санах ойд). */
  equipped: Equipped;
  setEquipped(e: Equipped): void;
  setConsented(v: boolean): void;
  setBuild(b: FigureBuild | null): void;
  reset(): void;
}

export const useProFlow = create<ProFlowState>((set) => ({
  consented: false,
  build: null,
  equipped: {},
  setEquipped: (equipped) => set({ equipped }),
  setConsented: (consented) => set({ consented }),
  setBuild: (build) => set({ build }),
  reset: () => set({ consented: false, build: null, equipped: {} }),
}));
