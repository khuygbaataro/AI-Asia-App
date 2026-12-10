// 04 Мэдрэмж (xlsx-ийн 10) + нойр + стресс 1–5 + нэмэлт бичвэр. Crisis үг → 11.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { Btn, Chip, Label, P, Row, Scale, Screen } from '../src/components/ui';
import { moods, ui } from '../src/content';
import { newId } from '../src/db';
import { routeAfterText } from '../src/screens/flows';
import { useApp } from '../src/state/store';
import { colors, font, radius, space } from '../src/theme';

export default function MoodScreen() {
  const router = useRouter();
  const addMood = useApp((s) => s.addMood);
  const [moodId, setMoodId] = useState<string | null>(null);
  const [sleep, setSleep] = useState<string | null>(null);
  const [stress, setStress] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState(false);
  const t = ui.mood;

  const save = async () => {
    // Crisis үгийг мэдрэмж сонгоогүй байсан ч шалгана.
    if (!moodId) {
      const urgent = routeAfterText(note, null);
      if (urgent) router.replace(urgent);
      else setError(true);
      return;
    }
    const id = newId();
    await addMood({ id, at: new Date().toISOString(), moodId, sleep, stress, note: note.trim() });
    const next = routeAfterText(note, `/exercise?moodId=${moodId}&entryId=${id}`);
    if (next) router.replace(next);
  };

  return (
    <Screen title={t.title} draft>
      <Label>{t.feelingLabel}</Label>
      <Row>
        {moods.map((m) => (
          <Chip
            key={m.id}
            label={m.label}
            selected={moodId === m.id}
            onPress={() => {
              setMoodId(m.id);
              setError(false);
            }}
          />
        ))}
      </Row>
      {error ? <P muted>{t.needFeeling}</P> : null}

      <Label>{t.sleepLabel}</Label>
      <Row>
        {t.sleepOptions.map((o) => (
          <Chip key={o.k} label={o.t} selected={sleep === o.k} onPress={() => setSleep(o.k)} />
        ))}
      </Row>

      <Label>{t.stressLabel}</Label>
      <Scale value={stress} onChange={setStress} />

      <Label>{t.noteLabel}</Label>
      <TextInput
        testID="mood-note"
        value={note}
        onChangeText={setNote}
        placeholder={t.notePlaceholder}
        placeholderTextColor={colors.muted}
        multiline
        style={s.input}
      />

      <Btn testID="mood-save" label={t.saveAndExercise} onPress={save} />
    </Screen>
  );
}

const s = StyleSheet.create({
  input: {
    minHeight: 80,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    padding: space.md,
    fontSize: font.md,
    color: colors.text,
    textAlignVertical: 'top',
  },
});
