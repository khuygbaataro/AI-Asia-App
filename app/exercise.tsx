// 05 Дасгал: өмнө 1–5 → алхам → дараа 1–5 → "Тусалсан уу?" Үгүй → өөр дасгал.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Text } from 'react-native';

import { Btn, Card, H2, HotlineCard, Label, P, Scale, Screen } from '../src/components/ui';
import type { Exercise } from '../src/content';
import { getMood, sources, ui } from '../src/content';
import { newId } from '../src/db';
import { lastHelpedFor, nextExercise } from '../src/psych/exercises';
import { dayKey } from '../src/psych/habit';
import { useApp } from '../src/state/store';
import { colors, font } from '../src/theme';

type Phase = 'before' | 'doing' | 'after' | 'thanks' | 'another';

export default function ExerciseScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ moodId?: string; entryId?: string }>();
  const data = useApp((s) => s.data);
  const addExercise = useApp((s) => s.addExercise);
  const updateExercise = useApp((s) => s.updateExercise);
  const t = ui.exercise;

  // Өнөөдрөөс дасгал руу орвол зөвхөн өнөөдрийн мэдрэмжийг ашиглана (хуучин мэдрэмж биш).
  const last = data.moods[data.moods.length - 1];
  const latestMood = last && dayKey(last.at) === dayKey(new Date()) ? last : undefined;
  const moodId = params.moodId ?? latestMood?.moodId ?? null;
  const entryId = params.entryId ?? (params.moodId ? null : latestMood?.id ?? null);
  const mood = moodId ? getMood(moodId) : undefined;

  // Эхлэх үеийн "сүүлд тусалсан" дасгалыг тогтоож авна (дасгал хийх явцад дараалал солигдохгүй).
  const [lastHelped] = useState(() => (moodId ? lastHelpedFor(moodId, data.exercises) : null));
  const [tried, setTried] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>('before');
  const [before, setBefore] = useState<number | null>(null);
  const [after, setAfter] = useState<number | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const starting = useRef(false);

  const current: Exercise | null = useMemo(
    () => (moodId ? nextExercise(moodId, tried, lastHelped) : null),
    [moodId, tried, lastHelped],
  );

  if (!mood) {
    return (
      <Screen title={t.noMood}>
        <Btn label={ui.today.go.mood} onPress={() => router.replace('/mood')} />
      </Screen>
    );
  }

  const sentence = mood.sentences.length > 0 ? mood.sentences[new Date().getDate() % mood.sentences.length] : null;

  const goNext = () => {
    if (current) setTried((xs) => [...xs, current.id]);
    setBefore(null);
    setAfter(null);
    setSessionId(null);
    setPhase('before');
  };

  if (!current) {
    return (
      <Screen title={mood.label} draft>
        <P>{t.noMore}</P>
        <HotlineCard />
        <Btn kind="secondary" label={t.toToday} onPress={() => router.replace('/today')} />
      </Screen>
    );
  }

  const refs = current.sources
    .map((n) => sources.find((x) => x.n === n))
    .filter((x): x is NonNullable<typeof x> => x !== undefined);

  return (
    <Screen title={mood.label} draft>
      {sentence ? <Text style={{ fontStyle: 'italic', color: colors.muted, fontSize: font.md }}>{sentence}</Text> : null}
      <Card>
        <H2>{current.title}</H2>
        <P muted small>
          {current.minutes} {t.minutes}
        </P>
        {phase !== 'before' ? (
          <>
            <Label>{t.stepsTitle}</Label>
            <P>{current.steps}</P>
            <Label>{t.methodTitle}</Label>
            <P>{current.method}</P>
            <Label>{t.outcomeTitle}</Label>
            <P>{current.outcome}</P>
            {refs.length > 0 ? (
              <P muted small>
                {t.sourcesTitle}: {refs.map((r) => `${r.author} (${r.topic})`).join('; ')}
              </P>
            ) : null}
          </>
        ) : null}
      </Card>

      {phase === 'before' ? (
        <>
          <Label>{t.beforeLabel}</Label>
          <Scale value={before} onChange={setBefore} />
          <Btn
            testID="exercise-start"
            label={t.start}
            onPress={async () => {
              if (starting.current) return;
              starting.current = true;
              const id = newId();
              await addExercise({
                id,
                at: new Date().toISOString(),
                moodId: mood.id,
                moodEntryId: entryId,
                exerciseId: current.id,
                before,
                after: null,
                helped: null,
                completedAt: null,
              });
              setSessionId(id);
              setPhase('doing');
              starting.current = false;
            }}
          />
          <Btn kind="ghost" label={t.skip} onPress={goNext} />
        </>
      ) : null}

      {phase === 'doing' ? (
        <>
          <Btn
            testID="exercise-done"
            label={t.done}
            onPress={async () => {
              if (sessionId) await updateExercise(sessionId, { completedAt: new Date().toISOString() });
              setPhase('after');
            }}
          />
          <Btn kind="ghost" label={t.skip} onPress={goNext} />
        </>
      ) : null}

      {phase === 'after' ? (
        <>
          <Label>{t.afterLabel}</Label>
          <Scale
            value={after}
            onChange={async (v) => {
              setAfter(v);
              if (sessionId) await updateExercise(sessionId, { after: v });
            }}
          />
          <Label>{t.helpedQuestion}</Label>
          <Btn
            testID="helped-yes"
            label={t.yes}
            onPress={async () => {
              if (sessionId) await updateExercise(sessionId, { helped: true });
              setPhase('thanks');
            }}
          />
          <Btn
            testID="helped-no"
            kind="secondary"
            label={t.no}
            onPress={async () => {
              if (sessionId) await updateExercise(sessionId, { helped: false });
              setPhase('another');
            }}
          />
        </>
      ) : null}

      {phase === 'thanks' ? (
        <>
          <P>{t.thanks}</P>
          <Btn label={t.toJournal} onPress={() => router.replace('/journal')} />
          <Btn kind="secondary" label={t.toToday} onPress={() => router.replace('/today')} />
        </>
      ) : null}

      {phase === 'another' ? (
        <>
          <P>{t.tryAnother}</P>
          <Btn testID="exercise-next" label={t.nextExercise} onPress={goNext} />
          <HotlineCard />
          <Btn kind="ghost" label={t.toToday} onPress={() => router.replace('/today')} />
        </>
      ) : null}
    </Screen>
  );
}
