// 15 Өдрийн тэмдэглэл: 4 сэдэв + чөлөөт бичвэр. Зөвхөн төхөөрөмж дээр. Crisis үг → 11.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { MascotSays, useMascotStage } from '../src/components/Mascot';
import { Btn, Card, Chip, H2, Label, LessonScreen, P, Row } from '../src/components/ui';
import { ui } from '../src/content';
import { newId } from '../src/db';
import { routeAfterText } from '../src/screens/flows';
import { useApp } from '../src/state/store';
import { colors, font, fonts, radius, space } from '../src/theme';

export default function Journal() {
  const router = useRouter();
  const journal = useApp((s) => s.data.journal);
  const addJournal = useApp((s) => s.addJournal);
  const [topic, setTopic] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const t = ui.journal;
  const stage = useMascotStage();

  const save = async () => {
    const body = text.trim();
    if (!body) {
      setMsg(t.empty);
      return;
    }
    await addJournal({ id: newId(), at: new Date().toISOString(), topic, text: body });
    router.replace(routeAfterText(body, '/celebrate?step=journal') ?? '/today');
  };

  const recent = [...journal].reverse().slice(0, 3);

  return (
    <LessonScreen
      progress={text.trim() ? 0.9 : topic ? 0.4 : 0.1}
      onClose={() => router.replace('/today')}
      footer={<Btn testID="journal-save" label={ui.common.save} onPress={save} disabled={!text.trim()} />}
      prompt={<MascotSays stage={stage} text={t.title} size={84} />}
    >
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
        placeholder={topic ?? t.placeholder}
        placeholderTextColor={colors.muted}
        multiline
        style={s.input}
      />
      <P muted small>
        🔒 {t.privacy}
      </P>
      {msg ? <P>{msg}</P> : null}

      {recent.length > 0 ? (
        <Card tone="soft">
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
    </LessonScreen>
  );
}

const s = StyleSheet.create({
  input: {
    minHeight: 180,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: space.lg,
    fontSize: font.md,
    fontFamily: fonts.regular,
    color: colors.text,
    textAlignVertical: 'top',
  },
});
