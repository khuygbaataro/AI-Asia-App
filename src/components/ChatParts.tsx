// Амартай ярих ярианы хэсгүүд: бөмбөлөг, «бэлдэж байна», мэдэгдэл, бичих мөр. Чат, дасгалын доорх яриа хоёул ашиглана.
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { ChatTurn } from '../ai/chat';
import { MAX_TEXT, MAX_USER_TURNS } from '../ai/chat';
import { unlockAudio } from '../ai/speech';
import type { AmarChat } from '../ai/useAmarChat';
import { voiceSupported } from '../ai/voice';
import { ui } from '../content';
import { colors, font, fonts, radius, space } from '../theme';
import { Loop, makeLoop } from './motion';
import { Mic } from './VoiceNote';

const t = ui.chat;
const IS_WEB = Platform.OS === 'web';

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

/** Эхний үг, яриа, хүлээж буй зурвас. */
export function ChatTurns({ chat, opening }: { chat: AmarChat; opening: string }) {
  return (
    <>
      <Bubble role="assistant" text={opening} />
      {chat.turns.map((m, i) => (
        <Bubble key={`${i}-${m.role}`} role={m.role} text={m.text} />
      ))}
      {chat.pending && chat.sending ? <Bubble role="user" text={chat.sending} /> : null}
      {chat.pending ? <Typing /> : null}
    </>
  );
}

export function ChatNoticeText({ chat }: { chat: AmarChat }) {
  const { notice } = chat;
  if (!notice) return null;
  return (
    <Text style={s.notice} accessibilityRole="alert">
      {notice === 'tooLong' ? t.tooLong.replace('{max}', String(MAX_TEXT)) : notice === 'disabled' ? t.disabled : notice === 'offline' ? t.offline : t.error}
    </Text>
  );
}

/** Бичих мөр, «Ярих»/«Илгээх» товч, юу хаашаа явахыг хэлэх мөр, өдрийн тоолуур. */
export function ChatInput({ chat, placeholder, privacyNote }: { chat: AmarChat; placeholder: string; privacyNote: string }) {
  const { draft, setDraft, pending, setNotice, setVoiceOpen, used } = chat;
  const onSend = () => chat.send(draft);
  const offerVoice = !draft.trim() && !pending && voiceSupported();
  return (
    <>
      <View style={s.inputRow}>
        <TextInput
          testID="chat-input"
          value={draft}
          onChangeText={setDraft}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          multiline
          maxLength={MAX_TEXT + 50}
          editable={!pending}
          style={s.input}
          accessibilityLabel={placeholder}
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
      <Text style={s.privacy}>{privacyNote}</Text>
      <Text style={s.counter}>{t.counter.replace('{n}', String(used)).replace('{max}', String(MAX_USER_TURNS))}</Text>
    </>
  );
}

const s = StyleSheet.create({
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
