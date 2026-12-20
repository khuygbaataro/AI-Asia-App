// 04 Мэдрэмж: нэг л товшилт. Сонгомогц хадгалаад шууд дасгал руу.
// Нойр, стресс, нэмэлт бичвэрийг дасгалын дараа асууна (app/reflect.tsx).
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { AmarSays } from '../src/components/Amar';
import { MoodTile } from '../src/components/MoodFace';
import { Grid, LessonScreen } from '../src/components/ui';
import { moods, ui } from '../src/content';
import { exerciseRoute, newMoodEntry } from '../src/screens/flows';
import { useApp } from '../src/state/store';

/** Сонгосон царай нэг үсрээд дараагийн дэлгэц рүү. */
const GO_MS = 320;

export default function MoodScreen() {
  const router = useRouter();
  const addMood = useApp((s) => s.addMood);
  const [picked, setPicked] = useState<string | null>(null);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const pick = async (moodId: string) => {
    if (busy.current) return;
    busy.current = true;
    setPicked(moodId);
    const entry = newMoodEntry(moodId);
    await addMood(entry);
    const route = exerciseRoute(moodId, entry.id);
    timer.current = setTimeout(() => router.replace(route), GO_MS);
  };

  return (
    <LessonScreen
      progress={picked ? 0.2 : 0.05}
      onClose={() => router.replace('/today')}
      prompt={<AmarSays text={ui.mood.title} size={84} />}
    >
      <Grid>
        {moods.map((m, i) => (
          <MoodTile
            key={m.id}
            order={i}
            mood={m}
            selected={picked === m.id}
            dimmed={picked !== null && picked !== m.id}
            onPress={() => void pick(m.id)}
          />
        ))}
      </Grid>
    </LessonScreen>
  );
}
