// 04 Мэдрэмж: хичээл маягаар 4 алхам (мэдрэмж → нойр → стресс → нэмэлт бичвэр).
// Crisis үг илэрвэл (мэдрэмж сонгоогүй ч) шууд 11.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { MascotSays, useMascotStage } from '../src/components/Mascot';
import { Btn, Grid, LessonScreen, Scale, Tile } from '../src/components/ui';
import { getMood, moods, ui } from '../src/content';
import { newId } from '../src/db';
import { routeAfterText } from '../src/screens/flows';
import { useApp } from '../src/state/store';
import { colors, font, fonts, moodTint, radius, space } from '../src/theme';

const STEPS = 4;
const emoji: Record<string, string> = ui.mood.emoji;

export default function MoodScreen() {
  const router = useRouter();
  const addMood = useApp((s) => s.addMood);
  const { pre } = useLocalSearchParams<{ pre?: string }>();
  const preMood = pre && getMood(pre) ? pre : null;
  // Өнөөдрөөс мэдрэмжээ хурдан сонгосон бол шууд нойрны алхам.
  const [step, setStep] = useState(preMood ? 1 : 0);
  const [moodId, setMoodId] = useState<string | null>(preMood);
  const [sleep, setSleep] = useState<string | null>(null);
  const [stress, setStress] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const t = ui.mood;
  const stage = useMascotStage();

  const save = async () => {
    if (!moodId) {
      const urgent = routeAfterText(note, null);
      if (urgent) router.replace(urgent);
      else setStep(0);
      return;
    }
    const id = newId();
    await addMood({ id, at: new Date().toISOString(), moodId, sleep, stress, note: note.trim() });
    const next = routeAfterText(note, `/exercise?moodId=${moodId}&entryId=${id}`);
    if (next) router.replace(next);
  };

  const answered = [moodId !== null, sleep !== null, stress !== null, note.trim().length > 0][step] ?? false;
  const isLast = step === STEPS - 1;

  const footer = (
    <>
      {isLast ? (
        <Btn testID="mood-save" label={t.saveAndExercise} onPress={save} />
      ) : (
        <Btn
          testID="mood-continue"
          label={answered || step === 0 ? ui.common.continue : ui.common.skip}
          kind={answered || step === 0 ? 'primary' : 'secondary'}
          disabled={step === 0 && !answered}
          onPress={() => setStep(step + 1)}
        />
      )}
      {step > 0 ? <Btn kind="ghost" label={ui.common.back} onPress={() => setStep(step - 1)} /> : null}
    </>
  );

  return (
    <LessonScreen
      progress={(step + (answered ? 1 : 0)) / STEPS}
      onClose={() => router.replace('/today')}
      footer={footer}
      prompt={<MascotSays stage={stage} text={t.stepTitles[step] ?? ''} size={84} />}
    >

      {step === 0 ? (
        <Grid>
          {moods.map((m) => (
            <Tile
              half
              key={m.id}
              testID={`mood-${m.id}`}
              label={m.label}
              emoji={emoji[m.id]}
              tint={moodTint[m.id]}
              selected={moodId === m.id}
              onPress={() => setMoodId(m.id)}
            />
          ))}
        </Grid>
      ) : null}

      {step === 1 ? (
        <Grid>
          {t.sleepOptions.map((o) => (
            <Tile half key={o.k} label={o.t} emoji="🌙" selected={sleep === o.k} onPress={() => setSleep(o.k)} />
          ))}
        </Grid>
      ) : null}

      {step === 2 ? <Scale value={stress} onChange={setStress} hint={t.stressHint} /> : null}

      {step === 3 ? (
        <TextInput
          testID="mood-note"
          value={note}
          onChangeText={setNote}
          placeholder={t.notePlaceholder}
          placeholderTextColor={colors.muted}
          multiline
          style={s.input}
        />
      ) : null}
    </LessonScreen>
  );
}

const s = StyleSheet.create({
  input: {
    minHeight: 160,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: space.lg,
    fontSize: font.md,
    fontFamily: fonts.body,
    color: colors.text,
    textAlignVertical: 'top',
  },
});
