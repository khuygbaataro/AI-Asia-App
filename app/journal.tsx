// 15 Өдрийн тэмдэглэл: 4 сэдэв + чөлөөт бичвэр, гараар эсвэл дуугаар. Зөвхөн төхөөрөмж дээр хадгална. Crisis үг → 11.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { detectCrisis } from '../_review/src/safety/crisis';
import { appendSpoken } from '../src/ai/voice';
import { AmarSays } from '../src/components/Amar';
import { Btn, Card, Chip, H2, HotlineCard, Label, LessonScreen, P, Row } from '../src/components/ui';
import { VoiceNote } from '../src/components/VoiceNote';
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
  const [recording, setRecording] = useState(false);
  // Дуугаар хэлсэн үгэнд crisis үг илэрвэл хадгалахыг хүлээлгүй тусламжийн утсыг шууд харуулна.
  const [support, setSupport] = useState(false);
  const t = ui.journal;

  const addSpoken = (spoken: string) => {
    setText((v) => appendSpoken(v, spoken));
    setMsg(null);
    if (detectCrisis(spoken).crisis) setSupport(true);
  };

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
      footer={<Btn testID="journal-save" label={ui.common.save} onPress={save} disabled={!text.trim() || recording} />}
      prompt={<AmarSays text={t.title} size={84} />}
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
      {support ? <HotlineCard /> : null}
      <VoiceNote onText={addSpoken} onBusy={setRecording} />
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
