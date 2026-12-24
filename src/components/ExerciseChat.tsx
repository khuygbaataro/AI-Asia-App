// Дасгалын доор Амартай ярилцах хэсэг (12/24 Хуягаагийн шийдвэр). Заавал биш: ярилцахгүйгээр дасгалаа дуусгаж болно.
// Дүрэм нь чаттай ижил (useAmarChat). Амар аль дасгал болохыг id-гаар нь мэднэ, бичвэр нь серверийн санд бий.
import { useEffect, useRef } from 'react';
import type { ViewInstance } from 'react-native';
import { Modal, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAmarChat } from '../ai/useAmarChat';
import { ui } from '../content';
import { colors, font, fonts, space } from '../theme';
import { ChatInput, ChatNoticeText, ChatTurns } from './ChatParts';
import { EmergencyHeaderButton, P } from './ui';
import { VoiceChat } from './VoiceChat';

const t = ui.exercise.chat;

export function ExerciseChat({ exerciseId, moodId, onCrisis }: { exerciseId: string; moodId: string; onCrisis: () => void }) {
  const chat = useAmarChat({ exerciseId, moodId });
  const { turns, pending, crisis, open, atLimit, voiceOpen, setVoiceOpen } = chat;
  const insets = useSafeAreaInsets();
  const end = useRef<ViewInstance>(null);

  const tell = useRef(onCrisis);
  useEffect(() => {
    tell.current = onCrisis;
  });
  useEffect(() => {
    if (crisis) tell.current();
  }, [crisis]);

  // Шинэ зурвас бичих мөртэйгээ хамт харагдана. Анх нээхэд дасгал дээрээс нь эхэлж харагдана.
  const talking = turns.length > 0 || pending;
  useEffect(() => {
    if (talking && Platform.OS === 'web') (end.current as unknown as HTMLElement | null)?.scrollIntoView({ block: 'end' });
  }, [talking, turns, pending, voiceOpen]);

  // Чат унтраалттай, нам гүм үе, вэб биш бол дасгал хэвээрээ, яриагүй.
  if (!open && !chat.notice) return null;

  return (
    <View ref={end} testID="exercise-chat" style={s.box}>
      <ChatTurns chat={chat} opening={t.opening} />
      <ChatNoticeText chat={chat} />
      {atLimit && !pending ? <P muted>{t.limitEnd}</P> : null}
      {open && !atLimit ? <ChatInput chat={chat} placeholder={t.placeholder} privacyNote={t.privacyNote} /> : null}
      <Modal visible={open && voiceOpen} animationType="none" onRequestClose={() => setVoiceOpen(false)}>
        <View style={s.voice}>
          <View style={[s.banner, { paddingTop: insets.top + space.sm }]}>
            <Text style={s.bannerText}>{ui.chat.banner}</Text>
            {/* Дарахад дэлгэц солигдож, микрофон, энэ цонх өөрөө хаагдана. */}
            <EmergencyHeaderButton />
          </View>
          {open && voiceOpen ? <VoiceChat say={(x) => chat.send(x, true)} onClose={() => setVoiceOpen(false)} /> : null}
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  box: { gap: space.md, marginTop: space.sm },
  voice: { flex: 1, backgroundColor: colors.bg },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.skySoft,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.sky,
    paddingBottom: space.sm,
    paddingHorizontal: space.lg,
  },
  bannerText: { fontFamily: fonts.black, fontSize: font.sm, color: colors.skyDark, letterSpacing: 0.3 },
});
