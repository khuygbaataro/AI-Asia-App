// Тэмдэглэлийн «Дуугаар бичих» хэсэг: зөвшөөрөл → бичих → текст. Зөвхөн вэб (хөтчийн микрофон).
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import type { Recording } from '../ai/voice';
import { MAX_RECORD_MS, startRecording, transcribe, useVoicePref, voiceSupported } from '../ai/voice';
import { ui } from '../content';
import { colors, font, fonts, radius, space } from '../theme';
import { AiBadge } from './AiBadge';
import { isOffline } from '../pwa';
import { Breathe } from './motion';
import { Btn, Card, H2, P } from './ui';

const t = ui.journal.voice;
type Phase = 'idle' | 'consent' | 'opening' | 'recording' | 'working';
type Note = 'added' | 'noMic' | 'empty' | 'error' | 'offline' | 'off' | null;

export function Mic({ color }: { color: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Rect x={9} y={3} width={6} height={11} rx={3} fill={color} />
      <Path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

export function VoiceNote({ onText, onBusy }: { onText: (text: string) => void; onBusy?: (busy: boolean) => void }) {
  const pref = useVoicePref((s) => s.pref);
  const setPref = useVoicePref((s) => s.setPref);
  const [phase, setPhaseState] = useState<Phase>('idle');
  const [note, setNote] = useState<Note>(null);
  const [sec, setSec] = useState(0);
  const rec = useRef<Recording | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      // Дэлгэцээс гарвал микрофоныг хааж, бичлэгийг хаяна.
      alive.current = false;
      rec.current?.cancel();
      rec.current = null;
    };
  }, []);

  const setPhase = (p: Phase) => {
    setPhaseState(p);
    onBusy?.(p === 'opening' || p === 'recording' || p === 'working');
  };

  const open = async () => {
    // Интернэтгүй бол бичүүлээд алдуулахгүй: эхэлж хэлнэ.
    if (isOffline()) {
      setNote('offline');
      setPhase('idle');
      return;
    }
    setNote(null);
    setPhase('opening');
    try {
      const r = await startRecording();
      if (!alive.current) {
        r.cancel();
        return;
      }
      rec.current = r;
      setSec(0);
      setPhase('recording');
    } catch {
      if (!alive.current) return;
      setNote('noMic');
      setPhase('idle');
    }
  };

  const stop = async () => {
    const r = rec.current;
    if (!r) return;
    rec.current = null;
    setPhase('working');
    const res = await transcribe(await r.stop());
    if (!alive.current) return;
    if (res.kind === 'text') onText(res.text);
    setNote(res.kind === 'text' ? 'added' : res.kind);
    setPhase('idle');
  };

  // Секундийн тоолуур. Дээд хугацаанд хүрмэгц өөрөө зогсоно.
  const stopRef = useRef(stop);
  useEffect(() => {
    stopRef.current = stop;
  });
  useEffect(() => {
    if (phase !== 'recording') return undefined;
    const started = Date.now();
    const id = setInterval(() => {
      const ms = Date.now() - started;
      setSec(Math.floor(ms / 1000));
      if (ms >= MAX_RECORD_MS) void stopRef.current();
    }, 250);
    return () => clearInterval(id);
  }, [phase]);

  if (!voiceSupported()) return null;

  if (phase === 'consent') {
    return (
      <Card tone="soft">
        <AiBadge />
        <H2>{t.consentTitle}</H2>
        {t.consentPoints.map((x) => (
          <P key={x} small>
            {x}
          </P>
        ))}
        <Btn
          testID="voice-accept"
          label={t.consentAccept}
          onPress={() => {
            setPref('on');
            void open();
          }}
        />
        <Btn testID="voice-decline" kind="ghost" label={t.consentDecline} onPress={() => setPhase('idle')} />
      </Card>
    );
  }

  if (phase === 'recording') {
    return (
      <View style={[s.box, s.live]} testID="voice-recording">
        <View style={s.row}>
          <Breathe amount={0.12}>
            <View style={s.dot}>
              <Mic color={colors.onPrimary} />
            </View>
          </Breathe>
          <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
            <Text style={s.title}>{t.listening}</Text>
            <Text style={s.hint}>
              {clock(sec)} / {clock(MAX_RECORD_MS / 1000)}
            </Text>
          </View>
          <Pressable
            testID="voice-cancel"
            accessibilityRole="button"
            onPress={() => {
              rec.current?.cancel();
              rec.current = null;
              setPhase('idle');
            }}
            style={s.cancel}
          >
            <Text style={s.cancelText}>{t.cancel}</Text>
          </Pressable>
        </View>
        <Btn testID="voice-stop" label={t.stop} onPress={() => void stop()} />
      </View>
    );
  }

  const busy = phase !== 'idle';
  return (
    <View style={{ gap: space.sm }}>
      <Pressable
        testID="voice-start"
        accessibilityRole="button"
        accessibilityState={{ disabled: busy, busy }}
        disabled={busy}
        onPress={() => {
          if (pref === 'on') void open();
          else setPhase('consent');
        }}
        style={({ pressed }) => [s.box, pressed && { opacity: 0.85 }]}
      >
        <View style={s.row}>
          <View style={[s.dot, s.dotIdle]}>
            <Mic color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>{phase === 'working' ? t.working : t.start}</Text>
            {phase === 'working' ? null : <Text style={s.hint}>{t.hint}</Text>}
          </View>
        </View>
      </Pressable>
      {note ? (
        <Text style={s.note} accessibilityRole="alert" testID="voice-note">
          {t[note]}
        </Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  box: {
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
    padding: space.md,
    gap: space.md,
  },
  live: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  dot: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  dotIdle: { backgroundColor: colors.primarySoft },
  title: { fontFamily: fonts.black, fontSize: font.md, color: colors.heading },
  hint: { fontFamily: fonts.body, fontSize: font.sm, color: colors.muted },
  cancel: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.md },
  cancelText: { fontFamily: fonts.bold, fontSize: font.md, color: colors.primary },
  note: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.primary },
});
