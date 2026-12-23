// «Амартай ярилцах» чат (CLAUDE.md §3, 12/13; 12/19-нд Sonnet, өргөн сэдэв).
// - «AI · хүн биш» зурвас үргэлж харагдана. Толгойд яаралтай тусламжийн товч (Stack-ийн өгөгдмөл).
// - Зөвшөөрлийн тусдаа цонхгүй, шууд эхэлнэ (12/24). Юу хаашаа явахыг бичих талбарын доор нэг мөрөөр хэлнэ.
// - Илгээх бүрт утсан дээр detectCrisis (submitMessage дотор). Илэрвэл сүлжээгүй, 1800-2000 харуулна.
// - Өдөрт MAX_USER_TURNS зурвас. Дуусмагц тэр өдөртөө зогсоно (тоо нь утсан дээр, агуулгагүй).
// - Crisis-ийн дараах нам гүм үед чат хаалттай.
// - Мессеж зөвхөн энэ компонентын санах ойд. Дэлгэцээс гарахад арилна. Хадгалахгүй, лог руу бичихгүй.
import { useFocusEffect, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ScrollViewInstance } from 'react-native';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { buildChatContext, MAX_TEXT, MAX_USER_TURNS, submitMessage } from '../src/ai/chat';
import type { ChatTurn } from '../src/ai/chat';
import { chatAllowed, chatUsedToday, countChatMessage, inQuietPeriod, useChatPref } from '../src/ai/chatPrefs';
import { unlockAudio } from '../src/ai/speech';
import { voiceSupported } from '../src/ai/voice';
import type { SayResult } from '../src/ai/voiceChat';
import { ChatCrisisView } from '../src/components/ChatCrisis';
import { Loop, makeLoop } from '../src/components/motion';
import { SignInSheet } from '../src/components/SignInSheet';
import { Btn, Card, P } from '../src/components/ui';
import { VoiceChat } from '../src/components/VoiceChat';
import { Mic } from '../src/components/VoiceNote';
import { ui } from '../src/content';
import { SIGNIN_AFTER_MESSAGES } from '../src/account/signinPrompt';
import { useAccount } from '../src/state/account';
import { useApp } from '../src/state/store';
import { isOffline } from '../src/pwa';
import { colors, font, fonts, layout, radius, space } from '../src/theme';

const t = ui.chat;
const IS_WEB = Platform.OS === 'web';
const SLEEP_HOURS: Record<string, number> = Object.fromEntries(ui.mood.sleepOptions.map((o) => [o.k, o.h]));

type Notice = 'error' | 'offline' | 'tooLong' | 'disabled' | null;

export default function Chat() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pref = useChatPref((s) => s.pref);
  const setPref = useChatPref((s) => s.setPref);
  const crisisAt = useAccount((s) => s.crisisAt);
  const markCrisis = useAccount((s) => s.markCrisis);
  const data = useApp((s) => s.data);

  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [sending, setSending] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [crisis, setCrisis] = useState(false);
  const [closed, setClosed] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  // Давхар илгээхээс сэргийлэх түгжээ, дэлгэцээс гарсны дараа ирсэн хариуг хаях үеийн дугаар.
  const sendingRef = useRef(false);
  const generationRef = useRef(0);
  // Дуугаар ярихад дараагийн зурвас дэлгэц шинэчлэгдэхээс өмнө явж болно.
  const turnsRef = useRef<ChatTurn[]>([]);

  // Дэлгэцээс гарахад (blur) яриаг бүрэн арилгана.
  useFocusEffect(
    useCallback(
      () => () => {
        generationRef.current += 1;
        sendingRef.current = false;
        turnsRef.current = [];
        setTurns([]);
        setDraft('');
        setNotice(null);
        setPending(false);
        setSending(null);
        setVoiceOpen(false);
      },
      [],
    ),
  );

  // Дэлгэц нээгдсэн цаг: crisisAt үүнээс хойш тавигдвал нам гүм үе гэж тооцогдоно.
  const [now] = useState(() => Date.now());
  const quiet = inQuietPeriod(crisisAt, now);
  const allowed = IS_WEB && chatAllowed(pref, crisisAt, now) && !closed;
  const [used, setUsed] = useState(() => chatUsedToday(new Date()));
  const atLimit = used >= MAX_USER_TURNS;

  /** Бичсэн, ярьсан хоёр ижил замаар: утсан дээрх аюулын шалгалт, өдрийн хязгаар бүгд submitMessage дотор. */
  const send = async (text: string, voice = false): Promise<SayResult> => {
    if (sendingRef.current) return { kind: 'error' };
    sendingRef.current = true;
    const gen = generationRef.current;
    setNotice(null);
    setPending(true);
    // Хариу хүлээх зуур хэрэглэгчийн мессежийг шууд харуулна (оролтыг цэвэрлэнэ).
    setSending(text.trim());
    setDraft('');
    const res = await submitMessage({
      text,
      turns: turnsRef.current,
      context: buildChatContext(data, new Date(), SLEEP_HOURS),
      usedToday: chatUsedToday(new Date()),
      allowed,
      fallbackText: t.fallback,
      voice,
      // markCrisis дэлгэцээс гарсан ч ажиллана (нам гүм үе хадгалагдана).
      markCrisis,
    });
    // Хариу ирсэн зурвасыг л тоолно (алдаа гарвал хязгаараас хасагдахгүй).
    if (res.kind === 'reply') setUsed(countChatMessage(new Date()));
    if (res.kind === 'limit') setUsed(MAX_USER_TURNS);
    // Дэлгэцээс гарсны дараа ирсэн хариуг хаяна (яриа аль хэдийн арилсан).
    if (gen !== generationRef.current) return { kind: 'end' };
    sendingRef.current = false;
    setPending(false);
    setSending(null);
    switch (res.kind) {
      case 'reply':
        turnsRef.current = res.turns;
        setTurns(res.turns);
        return { kind: 'reply', text: res.turns.at(-1)?.text ?? '', more: chatUsedToday(new Date()) < MAX_USER_TURNS };
      case 'crisis':
        turnsRef.current = [];
        setTurns([]);
        setCrisis(true);
        break;
      case 'tooLong':
        setDraft(text);
        setNotice('tooLong');
        break;
      case 'disabled':
        setClosed(true);
        setNotice('disabled');
        break;
      case 'error':
        setDraft(text);
        setNotice(isOffline() ? 'offline' : 'error');
        return { kind: 'error' };
      default:
        setDraft(text);
        break;
    }
    return { kind: 'end' };
  };
  const onSend = () => send(draft);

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
        <Btn testID="chat-turn-on" kind="secondary" label={t.turnOn} onPress={() => setPref('on')} />
      </View>
    );
  } else {
    body = (
      <View style={s.stack}>
        <Bubble role="assistant" text={t.intro} />
        {turns.map((m, i) => (
          <Bubble key={`${i}-${m.role}`} role={m.role} text={m.text} />
        ))}
        {pending && sending ? <Bubble role="user" text={sending} /> : null}
        {pending ? <Typing /> : null}
        {atLimit ? (
          <Card tone="soft">
            <P>{t.limitEnd}</P>
            <Btn kind="secondary" label={t.toExercise} onPress={() => router.push('/exercise')} />
          </Card>
        ) : null}
        {notice ? (
          <Text style={s.notice} accessibilityRole="alert">
            {notice === 'tooLong' ? t.tooLong.replace('{max}', String(MAX_TEXT)) : notice === 'disabled' ? t.disabled : notice === 'offline' ? t.offline : t.error}
          </Text>
        ) : null}
      </View>
    );
  }

  const showInput = IS_WEB && pref !== 'off' && !crisis && !quiet && !closed && !atLimit;

  // Хязгаарт хүрсэн ч сүүлийн хариуг дуустал уншина, дараа нь VoiceChat өөрөө хаагдана.
  const inVoice = voiceOpen && IS_WEB && pref !== 'off' && !crisis && !quiet && !closed;
  const offerVoice = !draft.trim() && !pending && voiceSupported();

  return (
    <View style={s.root}>
      <View style={s.banner} testID="chat-banner" accessibilityRole="header">
        <View style={s.bannerInner}>
          <Text style={s.bannerText}>{t.banner}</Text>
          <Text style={s.bannerNote}>{t.bannerNote}</Text>
        </View>
      </View>
      {inVoice ? <VoiceChat say={(x) => send(x, true)} onClose={() => setVoiceOpen(false)} /> : null}
      <ScrollView ref={scrollRef} style={[s.scroll, inVoice && s.hidden]} contentContainerStyle={s.scrollContent}>
        <View style={s.inner}>
          <Text style={s.title}>{t.title}</Text>
          {body}
        </View>
      </ScrollView>
      {showInput && !inVoice ? (
        <View style={[s.footer, { paddingBottom: insets.bottom + space.md }]}>
          <View style={s.inner}>
            <View style={s.inputRow}>
              <TextInput
                testID="chat-input"
                value={draft}
                onChangeText={setDraft}
                placeholder={t.placeholder}
                placeholderTextColor={colors.muted}
                multiline
                maxLength={MAX_TEXT + 50}
                editable={!pending}
                style={s.input}
                accessibilityLabel={t.placeholder}
                onKeyPress={(e) => {
                  // Вэб: Enter = илгээх, Shift+Enter = шинэ мөр.
                  const ne = e.nativeEvent as { key: string; shiftKey?: boolean };
                  if (IS_WEB && ne.key === 'Enter' && !ne.shiftKey) {
                    (e as unknown as { preventDefault?: () => void }).preventDefault?.();
                    void onSend();
                  }
                }}
              />
              {offerVoice ? (
                <Pressable
                  testID="chat-voice"
                  accessibilityRole="button"
                  accessibilityLabel={t.voice.open}
                  onPress={() => {
                    unlockAudio();
                    setNotice(null);
                    setVoiceOpen(true);
                  }}
                  style={({ pressed }) => [s.send, s.voice, pressed && { opacity: 0.85 }]}
                >
                  <Mic color={colors.onPrimary} />
                  <Text style={s.sendText}>{t.voice.openShort}</Text>
                </Pressable>
              ) : (
                <Pressable
                  testID="chat-send"
                  accessibilityRole="button"
                  accessibilityLabel={t.send}
                  accessibilityState={{ disabled: pending || !draft.trim() }}
                  disabled={pending || !draft.trim()}
                  onPress={() => void onSend()}
                  style={({ pressed }) => [s.send, (pending || !draft.trim()) && s.sendOff, pressed && { opacity: 0.85 }]}
                >
                  <Text style={[s.sendText, (pending || !draft.trim()) && s.sendTextOff]}>{t.send}</Text>
                </Pressable>
              )}
            </View>
            <Text style={s.privacy}>{t.privacyNote}</Text>
            <Text style={s.counter}>
              {t.counter.replace('{n}', String(used)).replace('{max}', String(MAX_USER_TURNS))}
            </Text>
          </View>
        </View>
      ) : null}
      {!crisis && !quiet && !pending && !inVoice ? <SignInSheet at="chat" ready={used >= SIGNIN_AFTER_MESSAGES} /> : null}
    </View>
  );
}

function Bubble({ role, text }: { role: ChatTurn['role']; text: string }) {
  const mine = role === 'user';
  return (
    <View style={[s.bubbleWrap, mine ? s.right : s.left]}>
      <Text style={s.who}>{mine ? t.you : t.amarLabel}</Text>
      <View style={[s.bubble, mine ? s.bubbleMine : s.bubbleAmar]}>
        <Text style={[s.bubbleText, mine && s.bubbleTextMine]}>{text}</Text>
      </View>
    </View>
  );
}

const PULSE = makeLoop({ opacity: 0.35 }, { opacity: 1 }, 700, 1);

function Typing() {
  return (
    <View style={[s.bubbleWrap, s.left]} accessibilityLiveRegion="polite" testID="chat-typing">
      <View style={[s.bubble, s.bubbleAmar, s.typing]}>
        <Text style={s.bubbleText}>{t.typing}</Text>
        <Loop spec={PULSE}>
          <Text style={s.dots}>•••</Text>
        </Loop>
      </View>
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
  bubbleWrap: { maxWidth: '86%', gap: 2 },
  left: { alignSelf: 'flex-start' },
  right: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  who: { fontFamily: fonts.bold, fontSize: 12, color: colors.muted, paddingHorizontal: space.xs },
  bubble: { borderRadius: radius.lg, paddingVertical: space.sm + 2, paddingHorizontal: space.md, borderWidth: 1.5 },
  bubbleAmar: { backgroundColor: colors.card, borderColor: colors.border, borderTopLeftRadius: radius.sm },
  bubbleMine: { backgroundColor: colors.primarySoft, borderColor: colors.border, borderTopRightRadius: radius.sm },
  bubbleText: { fontFamily: fonts.body, fontSize: font.md, color: colors.text, lineHeight: 24 },
  bubbleTextMine: { color: colors.heading },
  typing: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dots: { fontFamily: fonts.black, fontSize: font.md, color: colors.primary },
  notice: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.primary },
  footer: {
    borderTopWidth: 1.5,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
    paddingTop: space.md,
    paddingHorizontal: space.lg,
  },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 140,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.borderDark,
    backgroundColor: colors.card,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
    fontFamily: fonts.body,
    fontSize: font.md,
    color: colors.text,
  },
  send: {
    minHeight: 48,
    minWidth: 84,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    borderBottomWidth: 3,
    borderBottomColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.md,
  },
  voice: { flexDirection: 'row', gap: space.xs },
  sendOff: { backgroundColor: colors.dotOff, borderBottomColor: colors.borderDark },
  sendText: { fontFamily: fonts.black, fontSize: font.md, color: colors.onPrimary },
  sendTextOff: { color: colors.muted },
  privacy: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.muted },
  counter: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, textAlign: 'right' },
});
