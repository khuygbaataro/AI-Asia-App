// Интрогийн ургалт: усны дусал бүрийн дараах дүрийн шат (brand book-ийн 8 шатнаас).
export const GROW_LEVELS = [1, 2, 4, 6, 8] as const;

export function introLevel(hits: number): number {
  return GROW_LEVELS[Math.max(0, Math.min(GROW_LEVELS.length - 1, hits))] ?? 8;
}
