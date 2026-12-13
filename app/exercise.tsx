// 05 Дасгал (хичээл маягаар): өмнө 1–5 → алхам → дараа 1–5 → "Тусалсан уу?"
// Тийм → баярын дэлгэц. Үгүй → өөр дасгал эсвэл тусламжийн утас.
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useMemo, useRef, useState } from 'react';

import { buildSuggestPayload, suggestIfAllowed } from '../src/ai/client';
import type { AiSuggestion } from '../src/ai/client';
import { aiAllowed, shouldAskAiConsent, useAiPref } from '../src/ai/prefs';
import { AiBadge } from '../src/components/AiBadge';
import { AiConsentCard } from '../src/components/AiConsentCard';
import { MascotSays } from '../src/components/Mascot';
import { Btn, Card, DraftBadge, H1, H2, HotlineCard, Label, LessonScreen, P, Scale, Screen } from '../src/components/ui';
import type { Exercise } from '../src/content';
import { getExercise, getMood, sources, ui } from '../src/content';
import { newId } from '../src/db';
import { exercisesForMood, lastHelpedFor, nextExercise } from '../src/psych/exercises';
import { dayKey, totalDays } from '../src/psych/habit';
import { plantStage } from '../src/psych/plant';
import { useAccount } from '../src/state/account';
import { activitiesOf, useApp } from '../src/state/store';

type Phase = 'before' | 'doing' | 'after' | 'another';
const PROGRESS: Record<Phase, number> = { before: 0.15, doing: 0.5, after: 0.85, another: 1 };
const sleepHours: Record<string, number> = Object.fromEntries(ui.mood.sleepOptions.map((o) => [o.k, o.h]));

type AiState = { status: 'idle' | 'loading' | 'none' } | { status: 'done'; value: AiSuggestion };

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
  const stage = plantStage(totalDays(activitiesOf(data)));

  // Эхлэх үеийн "сүүлд тусалсан" дасгалыг тогтоож авна (явцад дараалал солигдохгүй).
  const [lastHelped] = useState(() => (moodId ? lastHelpedFor(moodId, data.exercises) : null));
  const [tried, setTried] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>('before');
  const [before, setBefore] = useState<number | null>(null);
  const [after, setAfter] = useState<number | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const starting = useRef(false);
  const aiPref = useAiPref((s) => s.pref);
  const crisisAt = useAccount((s) => s.crisisAt);
  // Зөвшөөрөөгүй эсвэл crisis-ийн дараах нам гүм үед: сүлжээ дуудахгүй, AI карт харуулахгүй.
  const [openedAt] = useState(() => Date.now());
  const aiOn = aiAllowed(aiPref, crisisAt, openedAt);
  const askConsent = shouldAskAiConsent(aiPref, crisisAt, openedAt);
  const [ai, setAi] = useState<AiState>({ status: 'idle' });
  // AI саналаас хэрэглэгч сонгосон дасгал (заавал биш: дүрмийн дараалал хэвээр).
  const [picked, setPicked] = useState<string | null>(null);

  const current: Exercise | null = useMemo(() => {
    const p = picked && !tried.includes(picked) ? getExercise(picked) : undefined;
    return p ?? (moodId ? nextExercise(moodId, tried, lastHelped) : null);
  }, [moodId, tried, lastHelped, picked]);

  // Эхний эрчийг сонгомогц нэг удаа AI санал асууна. Бичвэр, нэр, ID илгээхгүй (src/ai/client.ts).
  const askAi = (intensity: number, force = false) => {
    if ((!aiOn && !force) || ai.status !== 'idle' || tried.length > 0 || !moodId) return;
    const entry = entryId ? data.moods.find((m) => m.id === entryId) : undefined;
    const payload = buildSuggestPayload(
      {
        moodId,
        intensity,
        sleepKey: entry?.sleep ?? null,
        stress: entry?.stress ?? null,
        candidates: exercisesForMood(moodId, lastHelped).map((e) => ({ id: e.id, title: e.title })),
      },
      sleepHours,
    );
    if (!payload) return;
    setAi({ status: 'loading' });
    void suggestIfAllowed(aiOn || force, payload).then((value) => setAi(value ? { status: 'done', value } : { status: 'none' }));
  };

  const close = () => router.replace('/today');

  if (!mood) {
    return (
      <Screen title={t.noMood}>
        <Btn label={ui.today.go.mood} onPress={() => router.replace('/mood')} />
      </Screen>
    );
  }

  if (!current) {
    return (
      <LessonScreen progress={1} onClose={close} footer={<Btn kind="secondary" label={t.toToday} onPress={close} />}>
        <H1>{mood.label}</H1>
        <P>{t.noMore}</P>
        <HotlineCard />
      </LessonScreen>
    );
  }

  const sentence = mood.sentences.length > 0 ? mood.sentences[new Date().getDate() % mood.sentences.length] : null;
  const refs = current.sources
    .map((n) => sources.find((x) => x.n === n))
    .filter((x): x is NonNullable<typeof x> => x !== undefined);

  const goNext = () => {
    setTried((xs) => [...xs, current.id]);
    setPicked(null);
    setBefore(null);
    setAfter(null);
    setSessionId(null);
    setPhase('before');
  };

  const start = async () => {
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
  };

  const footers: Record<Phase, ReactNode> = {
    before: (
      <>
        <Btn testID="exercise-start" label={t.start} onPress={start} />
        <Btn kind="ghost" label={t.skip} onPress={goNext} />
      </>
    ),
    doing: (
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
    ),
    after: (
      <>
        <Btn
          testID="helped-yes"
          label={t.yes}
          onPress={async () => {
            if (sessionId) await updateExercise(sessionId, { helped: true });
            router.replace('/celebrate?step=exercise');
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
    ),
    another: (
      <>
        <Btn testID="exercise-next" label={t.nextExercise} onPress={goNext} />
        <Btn kind="ghost" label={t.toToday} onPress={close} />
      </>
    ),
  };

  return (
    <LessonScreen progress={PROGRESS[phase]} onClose={close} footer={footers[phase]}>
      <DraftBadge />
      {sentence && phase === 'before' ? <MascotSays stage={stage} text={sentence} size={84} /> : null}

      <Card>
        <H2>{current.title}</H2>
        <P muted small>
          ⏱ {current.minutes} {t.minutes} · {mood.label}
        </P>
        {phase === 'doing' ? (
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
          <Label>{t.beforeTitle}</Label>
          <P>{t.beforeLabel}</P>
          <Scale
            value={before}
            onChange={(v) => {
              setBefore(v);
              askAi(v);
            }}
          />
          {askConsent && tried.length === 0 ? (
            <AiConsentCard onAccept={() => (before !== null ? askAi(before, true) : undefined)} />
          ) : null}
          {aiOn && ai.status === 'loading' ? (
            <Card tone="soft">
              <AiBadge />
              <P muted small>
                {ui.ai.loading}
              </P>
            </Card>
          ) : null}
          {aiOn && ai.status === 'done' && tried.length === 0 ? (
            <Card tone="soft">
              <AiBadge />
              <Label>{ui.ai.suggestTitle}</Label>
              <P>{ai.value.reason}</P>
              {ai.value.ids.map((id) => {
                const e = getExercise(id);
                if (!e) return null;
                const on = current.id === id;
                return (
                  <Btn
                    key={id}
                    testID={`ai-pick-${id}`}
                    kind="secondary"
                    disabled={on}
                    label={on ? `${ui.ai.picked}: ${e.title}` : `${ui.ai.pick}: ${e.title}`}
                    onPress={() => setPicked(id)}
                  />
                );
              })}
              <P muted small>
                {ui.ai.suggestHint}
              </P>
              <P muted small>
                {ui.ai.sentNote}
              </P>
            </Card>
          ) : null}
        </>
      ) : null}

      {phase === 'after' ? (
        <>
          <Label>{t.afterTitle}</Label>
          <P>{t.afterLabel}</P>
          <Scale
            value={after}
            onChange={async (v) => {
              setAfter(v);
              if (sessionId) await updateExercise(sessionId, { after: v });
            }}
          />
          <H2>{t.helpedQuestion}</H2>
        </>
      ) : null}

      {phase === 'another' ? (
        <>
          <P>{t.tryAnother}</P>
          <HotlineCard />
        </>
      ) : null}
    </LessonScreen>
  );
}
