// Маскот ургамал: НИЙТ хийсэн өдрөөр ургана (дараалал биш). Алгассан өдөр хатахгүй, буурахгүй.
// Шат: 0 үр, 1+ соёо, 7+ навчтай, 14+ бут, 30+ цэцэгтэй (prototype v0.2: 1/7/14/30).

export type PlantStage = 0 | 1 | 2 | 3 | 4;

export const PLANT_THRESHOLDS: readonly number[] = [0, 1, 7, 14, 30];

export function plantStage(totalDays: number): PlantStage {
  let stage = 0;
  PLANT_THRESHOLDS.forEach((t, i) => {
    if (totalDays >= t) stage = i;
  });
  return stage as PlantStage;
}
