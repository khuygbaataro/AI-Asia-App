// Мэдрэмж → дасгал. Дараалал: xlsx-ийн «Апп дээр оруулах хувилбар» хуудасных (мэдрэмж бүрт 3).
// Сүүлд тусалсан дасгал байвал эхэнд гарна (psych-tests skill, 3-р хэсэг).

import type { Exercise } from '../content';
import { getExercise, getMood } from '../content';
import { dayKey } from './habit';

export function exerciseIdsForMood(moodId: string, lastHelpedId?: string | null): string[] {
  const mood = getMood(moodId);
  if (!mood) return [];
  const ids = [...mood.exercises];
  if (lastHelpedId && ids.includes(lastHelpedId)) {
    return [lastHelpedId, ...ids.filter((id) => id !== lastHelpedId)];
  }
  return ids;
}

export function exercisesForMood(moodId: string, lastHelpedId?: string | null): Exercise[] {
  return exerciseIdsForMood(moodId, lastHelpedId)
    .map((id) => getExercise(id))
    .filter((e): e is Exercise => e !== undefined);
}

/** "Өөр дасгал": оролдоогүй дараагийн дасгал, үгүй бол null. */
export function nextExercise(
  moodId: string,
  tried: readonly string[],
  lastHelpedId?: string | null,
): Exercise | null {
  const triedSet = new Set(tried);
  return exercisesForMood(moodId, lastHelpedId).find((e) => !triedSet.has(e.id)) ?? null;
}

/** «Энэ дасгал тусалсан уу?» 1–5: энэ утгаас эхлээд «тусалсан» гэж үзнэ. */
export const HELPED_FROM = 4;
/** Энэ утга хүртэл бол төгсгөлд өөр дасгал, хүнтэй ярих сонголтыг зөөлөн харуулна. */
export const LOW_UNTIL = 2;

/** Өнөөдөр хийсэн дасгалуудыг алгасна. Бүгдийг хийсэн бол эхнээс нь (хоосон жагсаалт). */
export function doneToday(
  moodId: string,
  sessions: readonly { moodId: string; exerciseId: string; completedAt: string | null }[],
  now: Date,
): string[] {
  const today = dayKey(now);
  const ids = exerciseIdsForMood(moodId);
  const done = ids.filter((id) =>
    sessions.some((s) => s.moodId === moodId && s.exerciseId === id && s.completedAt !== null && dayKey(s.completedAt) === today),
  );
  return done.length >= ids.length ? [] : done;
}

/** Тухайн мэдрэмжид хамгийн сүүлд тусалсан (4–5) дасгал. */
export function lastHelpedFor(
  moodId: string,
  sessions: readonly { moodId: string; exerciseId: string; helped: boolean | null; at: string }[],
): string | null {
  const helped = sessions
    .filter((s) => s.moodId === moodId && s.helped === true)
    .sort((a, b) => (a.at < b.at ? 1 : -1));
  return helped[0]?.exerciseId ?? null;
}
