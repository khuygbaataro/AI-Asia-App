// Dev: жишээ өгөгдөл (сүүлийн 30 хоногоос ~23 өдөр). Тэмдэглэлд хувийн, эмзэг бичвэр байхгүй.

import { exerciseIdsForMood, HELPED_FROM } from '../psych/exercises';
import { moods, ui } from '../content';
import type { DbData, ExerciseSession, JournalEntry, MoodEntry } from './types';
import { emptyData } from './types';

function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function sampleData(now: Date, keepProfile: DbData['profile']): DbData {
  const rand = rng(42);
  const data = emptyData();
  data.profile = keepProfile;
  const sleepKeys = ui.mood.sleepOptions.map((o) => o.k);
  const topics = ui.journal.topics;

  for (let back = 29; back >= 0; back -= 1) {
    if (back !== 0 && rand() < 0.25) continue; // зарим өдөр алгассан (оноо хасахгүй)
    const day = new Date(now);
    day.setDate(day.getDate() - back);
    day.setHours(20, Math.floor(rand() * 59), 0, 0);
    if (back === 0 && day > now) day.setTime(now.getTime() - 60_000);
    const at = day.toISOString();
    const mood = moods[Math.floor(rand() * moods.length)] ?? moods[0];
    if (!mood) break;
    const entry: MoodEntry = {
      id: `s-m-${back}`,
      at,
      moodId: mood.id,
      sleep: sleepKeys[Math.floor(rand() * sleepKeys.length)] ?? null,
      stress: 1 + Math.floor(rand() * 5),
      note: '',
    };
    data.moods.push(entry);

    if (rand() < 0.7) {
      const exId = exerciseIdsForMood(mood.id)[0];
      if (exId) {
        const score = 2 + Math.floor(rand() * 4);
        const session: ExerciseSession = {
          id: `s-e-${back}`,
          at,
          moodId: mood.id,
          moodEntryId: entry.id,
          exerciseId: exId,
          before: null,
          after: null,
          helped: score >= HELPED_FROM,
          helpScore: score,
          completedAt: new Date(day.getTime() + 3 * 60_000).toISOString(),
        };
        data.exercises.push(session);
      }
    }
    if (rand() < 0.4) {
      const j: JournalEntry = {
        id: `s-j-${back}`,
        at: new Date(day.getTime() + 6 * 60_000).toISOString(),
        topic: topics[Math.floor(rand() * topics.length)] ?? null,
        text: '[жишээ тэмдэглэл]',
      };
      data.journal.push(j);
    }
  }
  return data;
}
