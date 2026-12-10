// Энгийн UI блокууд. Өнгө бүгд src/theme-ээс.
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PRIMARY_HOTLINE } from '../../_review/src/safety/hotlines';
import { ui } from '../content';
import { colors, font, layout, radius, space } from '../theme';

export function Screen({ title, children, draft }: { title?: string; children: ReactNode; draft?: boolean }) {
  return (
    <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent}>
      <View style={s.inner}>
        {draft ? <DraftBadge /> : null}
        {title ? <Text style={s.title}>{title}</Text> : null}
        {children}
      </View>
    </ScrollView>
  );
}

export function DraftBadge() {
  return (
    <View style={s.draft}>
      <Text style={s.draftText}>{ui.draftBadge}</Text>
    </View>
  );
}

type BtnKind = 'primary' | 'secondary' | 'ghost' | 'emergency';

export function Btn({
  label,
  onPress,
  kind = 'primary',
  disabled,
  testID,
}: {
  label: string;
  onPress: () => void;
  kind?: BtnKind;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, s[`btn_${kind}`], disabled && s.btnDisabled, pressed && s.btnPressed]}
    >
      <Text style={[s.btnText, s[`btnText_${kind}`]]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, tone }: { children: ReactNode; tone?: 'support' | 'emergency' }) {
  return <View style={[s.card, tone === 'support' && s.cardSupport, tone === 'emergency' && s.cardEmergency]}>{children}</View>;
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[s.chip, selected && s.chipOn]}
    >
      <Text style={[s.chipText, selected && s.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <View style={s.row}>{children}</View>;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

export function P({ children, muted, small }: { children: ReactNode; muted?: boolean; small?: boolean }) {
  return <Text style={[s.p, muted && s.muted, small && s.small]}>{children}</Text>;
}

export function H2({ children }: { children: ReactNode }) {
  return <Text style={s.h2}>{children}</Text>;
}

/** 1–5 үнэлгээ. */
export function Scale({ value, onChange }: { value: number | null; onChange: (v: number) => void }) {
  return (
    <Row>
      {[1, 2, 3, 4, 5].map((n) => (
        <Chip key={n} label={String(n)} selected={value === n} onPress={() => onChange(n)} />
      ))}
    </Row>
  );
}

export function callHotline() {
  void Linking.openURL(PRIMARY_HOTLINE.tel);
}

/** 1800-2000 карт: интернэтгүй ажиллана (дугаар апп дотор). */
export function HotlineCard() {
  return (
    <Card tone="emergency">
      <Text style={s.hotlineNumber}>{PRIMARY_HOTLINE.display}</Text>
      <P>{ui.hotline.title}</P>
      <P muted small>
        {ui.hotline.subtitle}
      </P>
      <Btn kind="emergency" label={`${ui.common.call} ${PRIMARY_HOTLINE.display}`} onPress={callHotline} />
    </Card>
  );
}

/** Тестийн эрсдэлтэй хариулт → дэмжлэгийн карт + 1800-2000. */
export function SupportCard({ onContinue }: { onContinue?: () => void }) {
  const router = useRouter();
  return (
    <Card tone="support">
      <H2>{ui.support.title}</H2>
      <P>{ui.support.text}</P>
      <Text style={s.hotlineNumber}>{PRIMARY_HOTLINE.display}</Text>
      <P muted small>
        {ui.hotline.title} · {ui.hotline.subtitle}
      </P>
      <Btn kind="emergency" label={`${ui.common.call} ${PRIMARY_HOTLINE.display}`} onPress={callHotline} />
      <Btn kind="secondary" label={ui.support.toEmergency} onPress={() => router.push('/emergency')} />
      {onContinue ? <Btn kind="ghost" label={ui.support.continueTest} onPress={onContinue} /> : null}
    </Card>
  );
}

export function EmergencyHeaderButton() {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      testID="emergency-button"
      onPress={() => router.push('/emergency')}
      style={s.emergencyBtn}
    >
      <Text style={s.emergencyBtnText}>{ui.common.emergencyButton}</Text>
    </Pressable>
  );
}

export function WeekDots({ done, todayIndex, labels }: { done: boolean[]; todayIndex: number; labels: string[] }) {
  return (
    <Row>
      {done.map((on, i) => (
        <View key={labels[i]} style={[s.dot, on && s.dotOn, i === todayIndex && s.dotToday]}>
          <Text style={[s.dotText, on && s.dotTextOn]}>{labels[i]}</Text>
        </View>
      ))}
    </Row>
  );
}

const s = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: space.lg, paddingBottom: space.xxl * 2 },
  inner: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', gap: space.md },
  title: { fontSize: font.xl, fontWeight: '700', color: colors.text, marginBottom: space.xs },
  h2: { fontSize: font.lg, fontWeight: '700', color: colors.text },
  p: { fontSize: font.md, color: colors.text, lineHeight: 22 },
  muted: { color: colors.muted },
  small: { fontSize: font.sm },
  label: { fontSize: font.md, fontWeight: '600', color: colors.text, marginTop: space.sm },
  draft: {
    alignSelf: 'flex-start',
    backgroundColor: colors.draftBg,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
  },
  draftText: { color: colors.draft, fontSize: font.sm, fontWeight: '600' },
  btn: {
    borderRadius: radius.md,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  btn_primary: { backgroundColor: colors.primary },
  btn_secondary: { backgroundColor: colors.card, borderColor: colors.primary },
  btn_ghost: { backgroundColor: 'transparent' },
  btn_emergency: { backgroundColor: colors.emergency },
  btnDisabled: { opacity: 0.4 },
  btnPressed: { opacity: 0.8 },
  btnText: { fontSize: font.md, fontWeight: '600' },
  btnText_primary: { color: colors.onPrimary },
  btnText_secondary: { color: colors.primary },
  btnText_ghost: { color: colors.primary },
  btnText_emergency: { color: colors.onEmergency },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardSupport: { backgroundColor: colors.support, borderColor: colors.supportBorder },
  cardEmergency: { backgroundColor: colors.emergencySoft, borderColor: colors.emergency },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: font.md },
  chipTextOn: { color: colors.onPrimary, fontWeight: '600' },
  hotlineNumber: { fontSize: font.xxl, fontWeight: '800', color: colors.emergency },
  emergencyBtn: {
    backgroundColor: colors.emergency,
    borderRadius: radius.pill,
    paddingVertical: space.xs + 2,
    paddingHorizontal: space.md,
    marginRight: space.sm,
  },
  emergencyBtnText: { color: colors.onEmergency, fontWeight: '700', fontSize: font.sm },
  dot: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.dotOff,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotOn: { backgroundColor: colors.primary },
  dotToday: { borderWidth: 2, borderColor: colors.primaryDark },
  dotText: { fontSize: font.sm, color: colors.muted },
  dotTextOn: { color: colors.onPrimary, fontWeight: '700' },
});
