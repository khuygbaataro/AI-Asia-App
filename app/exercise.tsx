// 05 Дасгал, 3 дэлгэц: «Яагаад тустай вэ» → хийх алхам → «Энэ дасгал тусалсан уу?» 1–5.
// Дасгалын нэрийг хэрэглэгчид харуулахгүй (12/21 Хуягаагийн шийдвэр).
// Дараа нь нойр, стресс, нэмэлт бичвэр (app/reflect.tsx).
// Хийх алхмын доор Амартай тухайн дасгалын талаар ярилцаж болно (12/24, src/components/ExerciseChat.tsx). Дасгалыг AI сонгохгүй.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { ChatCrisisView } from '../src/components/ChatCrisis';
import { ExerciseChat } from '../src/components/ExerciseChat';
import { MoodFace } from '../src/components/MoodFace';
import { Breathe, FadeIn, PopIn, SlideIn } from '../src/components/motion';
import { SoftCta } from '../src/components/SoftCta';
import { Btn, H1, HotlineCard, LessonScreen, P, Scale, Screen } from '../src/components/ui';
import { faceOf, getMood, ui } from '../src/content';
import { newId } from '../src/db';
import { doneToday, HELPED_FROM, lastHelpedFor, LOW_UNTIL, nextExercise } from '../src/psych/exercises';
import { dayKey } from '../src/psych/habit';
import { stepLines } from '../src/psych/steps';
import { afterExerciseRoute } from '../src/screens/flows';
import { useApp } from '../src/state/store';
import { colors, font, fonts, moodTint, radius, space } from '../src/theme';

type Phase = 'why' | 'doing' | 'rate';
const PROGRESS: Record<Phase, number> = { why: 0.25, doing: 0.45, rate: 0.65 };
const GO_MS = 260;

export default function ExerciseScreen() {
  const router = useRouter();
  const height = useWindowDimensions().height;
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

  // Эхлэх үеийн "сүүлд тусалсан", "өнөөдөр хийсэн" дасгалыг тогтоож авна (явцад дараалал солигдохгүй).
  const [lastHelped] = useState(() => (moodId ? lastHelpedFor(moodId, data.exercises) : null));
  const [tried, setTried] = useState<string[]>(() => (moodId ? doneToday(moodId, data.exercises, new Date()) : []));
  const [phase, setPhase] = useState<Phase>('why');
  const [score, setScore] = useState<number | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [crisis, setCrisis] = useState(false);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const current = moodId ? nextExercise(moodId, tried, lastHelped) : null;
  const close = () => router.replace('/today');

  // Ярианд аюулын дохио илэрвэл дасгал зогсож, 1800-2000 гарна.
  if (crisis) {
    return (
      <LessonScreen progress={PROGRESS.doing} onClose={close} footer={<Btn kind="ghost" label={t.toToday} onPress={close} />}>
        <ChatCrisisView crisis onEmergency={() => router.push('/emergency')} />
      </LessonScreen>
    );
  }

  if (!mood) {
    return (
      <Screen title={t.noMood}>
        <Btn label={ui.today.go.mood} onPress={() => router.replace('/mood')} />
      </Screen>
    );
  }

  if (!current) {
    return (
      <LessonScreen
        progress={1}
        onClose={close}
        footer={
          <>
            <Btn testID="exercise-restart" label={t.restart} onPress={() => setTried([])} />
            <Btn kind="ghost" label={t.toToday} onPress={close} />
          </>
        }
      >
        <H1>{mood.label}</H1>
        <P>{t.noMore}</P>
        <HotlineCard />
      </LessonScreen>
    );
  }

  const another = () => {
    setTried((xs) => [...xs, current.id]);
    setSessionId(null);
    setPhase('why');
  };

  /** Нэг үйлдлийг давхар товшилтоос хамгаална. */
  const once = async (fn: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await fn();
    } finally {
      busy.current = false;
    }
  };

  const start = () =>
    once(async () => {
      const id = newId();
      await addExercise({
        id,
        at: new Date().toISOString(),
        moodId: mood.id,
        moodEntryId: entryId,
        exerciseId: current.id,
        before: null,
        after: null,
        helped: null,
        helpScore: null,
        completedAt: null,
      });
      setSessionId(id);
      setPhase('doing');
    });

  const finish = () =>
    once(async () => {
      if (sessionId) await updateExercise(sessionId, { completedAt: new Date().toISOString() });
      setPhase('rate');
    });

  const rate = (v: number) => {
    setScore(v);
    if (sessionId) void updateExercise(sessionId, { helpScore: v, helped: v >= HELPED_FROM });
    const entry = entryId ? data.moods.find((m) => m.id === entryId) : undefined;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => router.replace(afterExerciseRoute(entry, v <= LOW_UNTIL)), GO_MS);
  };

  const full = { minHeight: Math.max(440, height - 190) };

  return (
    <LessonScreen
      progress={PROGRESS[phase]}
      onClose={close}
      footer={
        phase === 'doing' ? (
          <>
            <Btn testID="exercise-done" label={t.done} onPress={() => void finish()} />
            <Btn kind="ghost" label={t.skip} onPress={another} />
          </>
        ) : undefined
      }
    >
      {phase === 'why' ? (
        <FadeIn key={current.id} style={[s.center, full]}>
          <View testID="exercise-mood" style={[s.chip, { backgroundColor: moodTint[faceOf(mood.id)] }]}>
            <Text style={s.chipText}>{mood.label}</Text>
          </View>
          <PopIn>
            <Breathe amount={0.05}>
              <MoodFace id={mood.id} size={160} />
            </Breathe>
          </PopIn>
          <Text accessibilityRole="header" style={s.whyTitle}>
            {t.whyTitle}
          </Text>
          <Text style={s.why}>{current.method}</Text>
          <Text style={s.minutes}>
            {current.minutes} {t.minutes}
          </Text>
          <SoftCta testID="exercise-start" label={t.start} onPress={() => void start()} />
          <Pressable testID="exercise-other" accessibilityRole="button" onPress={another} hitSlop={8} style={s.other}>
            <Text style={s.otherText}>{t.skip}</Text>
          </Pressable>
        </FadeIn>
      ) : null}

      {phase === 'doing' ? (
        <SlideIn key="doing" style={{ gap: space.md }}>
          <Text style={s.minutes}>
            {current.minutes} {t.minutes}
          </Text>
          <View style={s.steps}>
            {stepLines(current.steps).map((l, i) => (
              <View key={i} style={s.stepRow}>
                {l.bullet ? <View style={s.dot} /> : null}
                <Text style={s.stepText}>{l.text}</Text>
              </View>
            ))}
          </View>
          <ExerciseChat key={current.id} exerciseId={current.id} moodId={mood.id} onCrisis={() => setCrisis(true)} />
        </SlideIn>
      ) : null}

      {phase === 'rate' ? (
        <SlideIn key="rate" style={[s.center, full]}>
          <PopIn>
            <MoodFace id="taivan" size={140} />
          </PopIn>
          <Text accessibilityRole="header" style={s.title}>
            {t.helpedQuestion}
          </Text>
          <View style={s.scale}>
            <Scale testID="helped" value={score} onChange={rate} low={t.scaleLow} high={t.scaleHigh} />
          </View>
        </SlideIn>
      ) : null}
    </LessonScreen>
  );
}

const s = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', gap: space.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 44,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
  },
  chipText: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.heading },
  title: { fontFamily: fonts.black, fontSize: font.xl, lineHeight: 34, color: colors.heading, textAlign: 'center' },
  whyTitle: { fontFamily: fonts.black, fontSize: 20, lineHeight: 28, color: colors.heading, textAlign: 'center' },
  minutes: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted },
  why: { fontFamily: fonts.quote, fontSize: 21, lineHeight: 32, color: colors.text, textAlign: 'center', maxWidth: 460 },
  other: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.lg },
  otherText: { fontFamily: fonts.bold, fontSize: font.md, color: colors.primary },
  scale: { alignSelf: 'stretch', marginTop: space.md },
  steps: {
    gap: space.md,
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: space.xl,
  },
  stepRow: { flexDirection: 'row', gap: space.md },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent, marginTop: 11 },
  stepText: { flex: 1, fontFamily: fonts.regular, fontSize: 19, lineHeight: 31, color: colors.text },
});
