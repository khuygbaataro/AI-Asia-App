// Дасгалын дараах 3 богино асуулт: нойр → стресс → нэмж бичих зүйл. Хариулт бүр шууд хадгалагдана.
// Бичвэрт crisis үг илэрвэл шууд 11 (яаралтай).
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { AmarSays } from '../src/components/Amar';
import { SlideIn } from '../src/components/motion';
import { Btn, Grid, LessonScreen, Scale, Tile } from '../src/components/ui';
import { ui } from '../src/content';
import { celebrateRoute, routeAfterText } from '../src/screens/flows';
import { useApp } from '../src/state/store';
import { colors, font, fonts, radius, space } from '../src/theme';

const STEPS = 3;
const GO_MS = 200;

export default function Reflect() {
  const router = useRouter();
  const { entryId, low } = useLocalSearchParams<{ entryId?: string; low?: string }>();
  const updateMood = useApp((s) => s.updateMood);
  const [step, setStep] = useState(0);
  const [back, setBack] = useState(false);
  const [sleep, setSleep] = useState<string | null>(null);
  const [stress, setStress] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stopTimer, []);
  const t = ui.mood;
  const end = celebrateRoute('exercise', low === '1');

  const goTo = (n: number) => {
    stopTimer();
    setBack(n < step);
    setStep(n);
  };
  const answer = (patch: { sleep: string } | { stress: number }) => {
    if (entryId) void updateMood(entryId, patch);
    stopTimer();
    timer.current = setTimeout(() => goTo(step + 1), GO_MS);
  };
  const finish = async () => {
    const text = note.trim();
    if (entryId && text) await updateMood(entryId, { note: text });
    router.replace(routeAfterText(text, end) ?? end);
  };

  return (
    <LessonScreen
      progress={0.7 + (step / STEPS) * 0.3}
      onClose={() => router.replace(end)}
      prompt={<AmarSays text={t.stepTitles[step] ?? ''} size={84} />}
      footer={
        <>
          {step === STEPS - 1 ? (
            <Btn testID="reflect-finish" label={note.trim() ? ui.common.save : t.finish} onPress={() => void finish()} />
          ) : (
            <Btn testID="reflect-skip" kind="ghost" label={ui.common.skip} onPress={() => goTo(step + 1)} />
          )}
          {step > 0 ? <Btn kind="ghost" label={ui.common.back} onPress={() => goTo(step - 1)} /> : null}
        </>
      }
    >
      <SlideIn key={step} back={back}>
        {step === 0 ? (
          <Grid>
            {t.sleepOptions.map((o) => (
              <Tile
                half
                key={o.k}
                testID={`sleep-${o.k}`}
                label={o.t}
                emoji="🌙"
                selected={sleep === o.k}
                onPress={() => {
                  setSleep(o.k);
                  answer({ sleep: o.k });
                }}
              />
            ))}
          </Grid>
        ) : null}
        {step === 1 ? (
          <Scale
            testID="stress"
            value={stress}
            low={t.stressLow}
            high={t.stressHigh}
            onChange={(v) => {
              setStress(v);
              answer({ stress: v });
            }}
          />
        ) : null}
        {step === 2 ? (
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
      </SlideIn>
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
