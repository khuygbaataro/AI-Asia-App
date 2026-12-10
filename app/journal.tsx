// 15 Өдрийн тэмдэглэл: 4 сэдэв + чөлөөт бичвэр. Зөвхөн төхөөрөмж дээр. Crisis үг → 11.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { Btn, Card, Chip, H2, Label, P, Row, Screen } from '../src/components/ui';
import { ui } from '../src/content';
import { newId } from '../src/db';
import { routeAfterText } from '../src/screens/flows';
import { useApp } from '../src/state/store';
import { colors, font, radius, space } from '../src/theme';

export default function Journal() {
  const router = useRouter();
  const journal = useApp((s) => s.data.journal);
  const addJournal = useApp((s) => s.addJournal);
  const [topic, setTopic] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const t = ui.journal;

  const save = async () => {
    const body = text.trim();
    if (!body) {
      setMsg(t.empty);
      return;
    }
    await addJournal({ id: newId(), at: new Date().toISOString(), topic, text: body });
    const next = routeAfterText(body, null);
    if (next) {
      router.replace(next);
      return;
    }
    setText('');
    setMsg(t.saved);
  };

  const recent = [...journal].reverse().slice(0, 5);

  return (
    <Screen title={t.title} draft>
      <Label>{t.topicLabel}</Label>
      <Row>
        {t.topics.map((x) => (
          <Chip key={x} label={x} selected={topic === x} onPress={() => setTopic(topic === x ? null : x)} />
        ))}
      </Row>
      <TextInput
        testID="journal-text"
        value={text}
        onChangeText={(v) => {
          setText(v);
          setMsg(null);
        }}
        placeholder={t.placeholder}
        placeholderTextColor={colors.muted}
        multiline
        style={s.input}
      />
      <P muted small>
        {t.privacy}
      </P>
      {msg ? <P>{msg}</P> : null}
      <Btn testID="journal-save" label={ui.common.save} onPress={save} />
      <Btn kind="ghost" label={ui.exercise.toToday} onPress={() => router.replace('/today')} />

      {recent.length > 0 ? (
        <Card>
          <H2>{t.recent}</H2>
          {recent.map((j) => (
            <P key={j.id}>
              {new Date(j.at).toLocaleDateString()} {j.topic ? `· ${j.topic}` : ''}
              {'\n'}
              {j.text}
            </P>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  input: {
    minHeight: 140,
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
