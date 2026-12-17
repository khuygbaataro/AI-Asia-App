// Тестийн оноог дэлгэц дээр эх сурвалжийн хуваариар харуулах (оноо тооцохгүй).
// Розенберг: эх зурагт 4–1, нийлбэр 10–40. Дотоод утга 3–0 хэвээр, учир нь түгжээтэй safety дүрэм
// (6, 9-р асуулт, v === 3) болон хуучин хадгалсан үр дүн түүнд тулгуурладаг.

interface Scale {
  /** Хариултын дотоод утга дээр нэмэх тоо. */
  answerOffset: number;
  /** Дэлгэц дээрх нийлбэр онооны хязгаар. */
  min: number;
  max: number;
}

const SCALES: Record<string, Scale> = {
  rosenberg: { answerOffset: 1, min: 10, max: 40 },
};

/** Хариултын өмнө харуулах тоо (4, 3, 2, 1). Тоо харуулдаггүй тестэд undefined. */
export function answerNumber(testId: string, v: number): number | undefined {
  const s = SCALES[testId];
  return s ? v + s.answerOffset : undefined;
}

/** Хадгалсан нийлбэр оноо → дэлгэц дээрх оноо. */
export function displayScore(testId: string, score: number): number {
  return score + (SCALES[testId]?.min ?? 0);
}

/** Графикийн тэнхлэгийн доод утга. */
export function displayMin(testId: string): number {
  return SCALES[testId]?.min ?? 0;
}
