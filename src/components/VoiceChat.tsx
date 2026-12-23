// Амартай дуугаар ярилцах дэлгэц. Урсгал src/ai/voiceChat.ts-д. «AI · хүн биш» зурвас дээр нь үргэлж харагдана.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { unlockAudio, warmUp } from '../ai/speech';
import type { SayResult, VoiceChat as Session, VoiceState } from '../ai/voiceChat';
import { createVoiceChat, useVoiceChatPref } from '../ai/voiceChat';
import { ui } from '../content';
import { isOffline } from '../pwa';
import { colors, font, fonts, layout, space } from '../theme';
import { Amar } from './Amar';
import { Breathe } from './motion';
import { Btn } from './ui';
import { Mic } from './VoiceNote';

const t = ui.chat.voice;

export function VoiceChat({ say, onClose }: { say: (text: string) => Promise<SayResult>; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const agreed = useVoiceChatPref((s) => s.pref) === 'on';
  const setPref = useVoiceChatPref((s) => s.setPref);
  const [st, setSt] = useState<VoiceState>({ phase: 'idle', note: null, reply: '', manual: false });
  const session = useRef<Session | null>(null);
  const latest = useRef({ say, onClose });
  useEffect(() => {
    latest.current = { say, onClose };
  });

  useEffect(() => {
    const v = createVoiceChat({
      say: (x) => latest.current.say(x),
      onEnd: () => latest.current.onClose(),
      onState: setSt,
      isOffline,
    });
    session.current = v;
    warmUp();
    // Өмнө нь зөвшөөрсөн бол шууд сонсож эхэлнэ.
    if (useVoiceChatPref.getState().pref === 'on') v.tap();
    // Гар хүрэхгүй ярилцах тул дэлгэцийг унтраахгүй. Дэмждэггүй хөтөч бол зүгээр.
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const keepOn = () => {
      navigator.wakeLock
        ?.request('screen')
        .then((l) => {
          if (gone) void l.release();
          else lock = l;
        })
        .catch(() => undefined);
    };
    keepOn();
    // Таб нуугдвал микрофон, дууг зогсооно.
    const onHide = () => {
      if (document.hidden) v.pause();
      else keepOn();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      gone = true;
      void lock?.release().catch(() => undefined);
      v.close();
      session.current = null;
    };
  }, []);

  const tap = () => {
    unlockAudio();
    if (!agreed) setPref('on');
    session.current?.tap();
  };

  const { phase, note, reply, manual } = st;
  const live = phase === 'listening' || phase === 'speaking';
  // Ердийн үед товч хэрэггүй: зөвхөн эхлүүлэх, эсвэл дууг хэмжиж чадахгүй хөтөч дээр.
  const button = phase === 'idle' || (manual && live);
  const label = phase === 'listening' ? t.send : phase === 'speaking' ? t.interrupt : t.start;

  return (
    <View style={s.root} testID="voice-chat">
      <ScrollView style={s.scroll} contentContainerStyle={s.body}>
        <Breathe amount={live ? 0.08 : 0.02}>
          <Pressable testID="voice-chat-orb" accessibilityRole="button" accessibilityLabel={label} onPress={tap} style={[s.orb, live && s.orbLive]}>
            <Amar level={8} happy size={150} label={ui.brand.logoAlt} />
          </Pressable>
        </Breathe>
        <Text style={s.status} accessibilityLiveRegion="polite" testID="voice-chat-status">
          {t[phase]}
        </Text>
        {note ? (
          <Text style={s.note} accessibilityRole="alert" testID="voice-chat-note">
            {t[note]}
          </Text>
        ) : null}
        {reply ? (
          <Text style={s.reply} testID="voice-chat-reply">
            {reply}
          </Text>
        ) : null}
      </ScrollView>
      <View style={[s.footer, { paddingBottom: insets.bottom + space.md }]}>
        {button ? (
          <Pressable
            testID="voice-chat-main"
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={tap}
            style={({ pressed }) => [s.main, pressed && { opacity: 0.85 }]}
          >
            <Mic color={colors.onPrimary} />
            <Text style={s.mainText}>{label}</Text>
          </Pressable>
        ) : null}
        <Btn testID="voice-chat-close" kind="ghost" label={t.close} onPress={onClose} />
        <Text style={s.privacy}>{t.privacyNote}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  body: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: space.lg, gap: space.md },
  orb: {
    width: 200,
    height: 200,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderWidth: 3,
    borderColor: colors.border,
  },
  orbLive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  status: { fontFamily: fonts.black, fontSize: font.lg, color: colors.heading, textAlign: 'center' },
  note: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.primary, textAlign: 'center', maxWidth: layout.maxWidth },
  reply: { fontFamily: fonts.body, fontSize: font.md, lineHeight: 24, color: colors.text, textAlign: 'center', maxWidth: layout.maxWidth },
  footer: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: space.lg, gap: space.sm },
  main: {
    minHeight: 60,
    borderRadius: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    backgroundColor: colors.primary,
  },
  mainText: { fontFamily: fonts.black, fontSize: font.md, color: colors.onPrimary },
  privacy: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.muted, textAlign: 'center' },
});
