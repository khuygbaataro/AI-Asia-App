// «Амартай ярилцах» чат (CLAUDE.md §3, 12/13; 12/19-нд Sonnet, өргөн сэдэв).
// - «AI · хүн биш» зурвас үргэлж харагдана. Толгойд яаралтай тусламжийн товч (Stack-ийн өгөгдмөл).
// - Зөвшөөрлийн тусдаа цонхгүй, шууд эхэлнэ (12/24). Юу хаашаа явахыг бичих талбарын доор нэг мөрөөр хэлнэ.
// - Илгээх бүрт утсан дээр detectCrisis (submitMessage дотор). Илэрвэл сүлжээгүй, 1800-2000 харуулна.
// - Өдөрт MAX_USER_TURNS зурвас. Дуусмагц тэр өдөртөө зогсоно (тоо нь утсан дээр, агуулгагүй).
// - Crisis-ийн дараах нам гүм үед чат хаалттай.
// - Мессеж зөвхөн энэ компонентын санах ойд. Дэлгэцээс гарахад арилна. Хадгалахгүй, лог руу бичихгүй.
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import type { ScrollViewInstance } from 'react-native';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SIGNIN_AFTER_MESSAGES } from '../src/account/signinPrompt';
import { useAmarChat } from '../src/ai/useAmarChat';
import { ChatCrisisView } from '../src/components/ChatCrisis';
import { ChatInput, ChatNoticeText, ChatTurns } from '../src/components/ChatParts';
import { SignInSheet } from '../src/components/SignInSheet';
import { Btn, Card, P } from '../src/components/ui';
import { VoiceChat } from '../src/components/VoiceChat';
import { ui } from '../src/content';
import { colors, font, fonts, layout, space } from '../src/theme';

const t = ui.chat;
const IS_WEB = Platform.OS === 'web';

export default function Chat() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const chat = useAmarChat();
  const { turns, pending, crisis, quiet, pref, atLimit, used, voiceOpen, setVoiceOpen } = chat;
  const scrollRef = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: false });
  }, [turns, pending, voiceOpen]);

  let body: ReactNode;
  if (!IS_WEB) {
    body = <P>{t.nativeOnly}</P>;
  } else if (crisis || quiet) {
    body = <ChatCrisisView crisis={crisis} onEmergency={() => router.push('/emergency')} />;
  } else if (pref === 'off') {
    body = (
      <View style={s.stack}>
        <P>{t.declined}</P>
        <Btn testID="chat-turn-on" kind="secondary" label={t.turnOn} onPress={() => chat.setPref('on')} />
      </View>
    );
  } else {
    body = (
      <View style={s.stack}>
        <ChatTurns chat={chat} opening={t.intro} />
        {atLimit ? (
          <Card tone="soft">
            <P>{t.limitEnd}</P>
            <Btn kind="secondary" label={t.toExercise} onPress={() => router.push('/exercise')} />
          </Card>
        ) : null}
        <ChatNoticeText chat={chat} />
      </View>
    );
  }

  // Хязгаарт хүрсэн ч сүүлийн хариуг дуустал уншина, дараа нь VoiceChat өөрөө хаагдана.
  const inVoice = voiceOpen && chat.open;

  return (
    <View style={s.root}>
      <View style={s.banner} testID="chat-banner" accessibilityRole="header">
        <View style={s.bannerInner}>
          <Text style={s.bannerText}>{t.banner}</Text>
          <Text style={s.bannerNote}>{t.bannerNote}</Text>
        </View>
      </View>
      {inVoice ? <VoiceChat say={(x) => chat.send(x, true)} onClose={() => setVoiceOpen(false)} /> : null}
      <ScrollView ref={scrollRef} style={[s.scroll, inVoice && s.hidden]} contentContainerStyle={s.scrollContent}>
        <View style={s.inner}>
          <Text style={s.title}>{t.title}</Text>
          {body}
        </View>
      </ScrollView>
      {chat.open && !atLimit && !inVoice ? (
        <View style={[s.footer, { paddingBottom: insets.bottom + space.md }]}>
          <View style={s.inner}>
            <ChatInput chat={chat} placeholder={t.placeholder} privacyNote={t.privacyNote} />
          </View>
        </View>
      ) : null}
      {!crisis && !quiet && !pending && !inVoice ? <SignInSheet at="chat" ready={used >= SIGNIN_AFTER_MESSAGES} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  banner: {
    backgroundColor: colors.skySoft,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.sky,
    paddingVertical: space.sm,
    paddingHorizontal: space.lg,
  },
  bannerInner: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', gap: 2 },
  bannerText: { fontFamily: fonts.black, fontSize: font.sm, color: colors.skyDark, letterSpacing: 0.3 },
  bannerNote: { fontFamily: fonts.body, fontSize: 13, color: colors.skyDark },
  scroll: { flex: 1 },
  hidden: { display: 'none' },
  scrollContent: { padding: space.lg, paddingBottom: space.xl },
  inner: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', gap: space.md },
  stack: { gap: space.md },
  title: { fontSize: font.xl, fontFamily: fonts.black, color: colors.heading, lineHeight: 33 },
  footer: {
    borderTopWidth: 1.5,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
    paddingTop: space.md,
    paddingHorizontal: space.lg,
  },
});
