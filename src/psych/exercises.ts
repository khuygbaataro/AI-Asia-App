// Мэдрэмж → дасгал. Дараалал: xlsx-ийнх (эхлээд үндсэн хуудасны 3, дараа нь тухайн
// мэдрэмжийн хуудасны нэмэлт дасгалууд). Сүүлд тусалсан дасгал байвал эхэнд гарна
// (psych-tests skill, 3-р хэсэг).

import type { Exercise } from '../content';
import { getExercise, getMood } from '../content';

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

/** "Тусалсан уу? Үгүй" эсвэл "Өөр дасгал": оролдоогүй дараагийн дасгал, үгүй бол null. */
export function nextExercise(
  moodId: string,
  tried: readonly string[],
  lastHelpedId?: string | null,
): Exercise | null {
  const triedSet = new Set(tried);
  return exercisesForMood(moodId, lastHelpedId).find((e) => !triedSet.has(e.id)) ?? null;
}

/** Тухайн мэдрэмжид хамгийн сүүлд "Тийм, тусалсан" гэсэн дасгал. */
export function lastHelpedFor(
  moodId: string,
  sessions: readonly { moodId: string; exerciseId: string; helped: boolean | null; at: string }[],
): string | null {
  const helped = sessions
    .filter((s) => s.moodId === moodId && s.helped === true)
    .sort((a, b) => (a.at < b.at ? 1 : -1));
  return helped[0]?.exerciseId ?? null;
}
