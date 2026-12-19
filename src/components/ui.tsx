// UI блокууд: тод, бөөрөнхий, "3D" товч ба хавтан. Өнгө, фонт бүгд src/theme-ээс.
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import type { ViewStyle } from 'react-native';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PRIMARY_HOTLINE } from '../../_review/src/safety/hotlines';
import { ui } from '../content';
import { colors, depth, font, fonts, layout, radius, space } from '../theme';
import { Sprig } from './decor';
import { BarFill, PageIn } from './motion';

/** Вэб: товч, хавтан дарахад өнгө, байрлал нь огцом биш зөөлөн солигдоно (120 мс). Утсан дээр үл тооно. */
export const pressEase = (
  Platform.OS === 'web'
    ? { transitionProperty: 'transform, background-color, border-color, opacity', transitionDuration: '120ms', transitionTimingFunction: 'ease-out' }
    : {}
) as ViewStyle;

// ---------- Дэлгэцийн хүрээ ----------

export function Screen({ title, children, instant }: { title?: string; children: ReactNode; /** Яаралтай дэлгэц: шилжилт, чимэглэлгүй шууд. */ instant?: boolean }) {
  return (
    <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent}>
      {instant ? (
        <View style={s.inner}>
          {title ? <H1>{title}</H1> : null}
          {children}
        </View>
      ) : (
        <PageIn style={s.inner}>
          {title ? (
            <View style={s.titleRow}>
              <View style={{ flex: 1 }}>
                <H1>{title}</H1>
              </View>
              <Sprig size={48} />
            </View>
          ) : null}
          {children}
        </PageIn>
      )}
    </ScrollView>
  );
}

/** Сүүлийн «хичээл» дэлгэцийн ахиц: дараагийн дэлгэцийн зурвас тэндээс үргэлжилнэ. */
const lesson = { last: 0 };

/**
 * "Хичээл" маягийн дэлгэц: дээр хаах товч + ахицын зурвас + яаралтай товч,
 * доор тогтмол үйлдлийн товч.
 */
export function LessonScreen({
  progress,
  onClose,
  children,
  footer,
  prompt,
}: {
  progress: number;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Маскотын асуулт (дэлгэцийн дээд хэсэгт). */
  prompt?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= 700;
  const [from] = useState(() => Math.min(lesson.last, progress));
  useEffect(() => {
    lesson.last = progress >= 1 ? 0 : progress;
  }, [progress]);
  return (
    <View style={[s.lesson, { paddingTop: insets.top }]}>
      <View style={s.lessonTop}>
        <View style={s.lessonTopInner}>
          <Pressable accessibilityRole="button" accessibilityLabel={ui.common.closeLesson} onPress={onClose} hitSlop={12}>
            <Text style={s.close}>✕</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <ProgressBar value={progress} from={from} />
          </View>
          <EmergencyHeaderButton />
        </View>
      </View>
      <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent}>
        <PageIn style={s.inner}>
          {prompt}
          {children}
        </PageIn>
      </ScrollView>
      {footer ? (
        <View style={[s.footer, { paddingBottom: insets.bottom + space.lg }]}>
          <View style={[s.footerInner, wide && s.footerWide]}>{footer}</View>
        </View>
      ) : null}
    </View>
  );
}

// ---------- Текст ----------

export function H1({ children }: { children: ReactNode }) {
  return <Text style={s.h1}>{children}</Text>;
}

export function H2({ children }: { children: ReactNode }) {
  return <Text style={s.h2}>{children}</Text>;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

export function P({ children, muted, small }: { children: ReactNode; muted?: boolean; small?: boolean }) {
  return <Text style={[s.p, muted && s.muted, small && s.small]}>{children}</Text>;
}

// ---------- Товч, хавтан ----------

type BtnKind = 'primary' | 'secondary' | 'ghost' | 'emergency';

const BTN: Record<BtnKind, { bg: string; edge: string; text: string; border?: string }> = {
  primary: { bg: colors.primary, edge: colors.primaryDark, text: colors.onPrimary },
  secondary: { bg: colors.card, edge: colors.borderDark, text: colors.primary, border: colors.border },
  ghost: { bg: 'transparent', edge: 'transparent', text: colors.primary },
  emergency: { bg: colors.emergency, edge: colors.emergencyDark, text: colors.onEmergency },
};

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
  const c = BTN[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.btn,
        pressEase,
        {
          backgroundColor: disabled ? colors.dotOff : c.bg,
          borderColor: disabled ? colors.dotOff : (c.border ?? c.bg),
          borderBottomColor: disabled ? colors.borderDark : c.edge,
          borderBottomWidth: kind === 'ghost' ? 0 : pressed ? 1 : depth.btn,
          transform: [{ translateY: pressed && kind !== 'ghost' ? depth.btn - 1 : 0 }],
        },
      ]}
    >
      <Text style={[s.btnText, { color: disabled ? colors.muted : c.text }]}>{label}</Text>
    </Pressable>
  );
}

/** Том сонголтын хавтан (мэдрэмж, хариулт). */
export function Tile({
  label,
  emoji,
  number,
  selected,
  onPress,
  tint,
  testID,
  compact,
  half,
}: {
  label: string;
  emoji?: string;
  /** Хариултын өмнөх тоо (Розенберг 4–1). */
  number?: number;
  selected: boolean;
  onPress: () => void;
  tint?: string;
  testID?: string;
  compact?: boolean;
  /** Grid дотор хоёр баганаар. */
  half?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [
        s.tile,
        pressEase,
        half && s.tileHalf,
        compact && s.tileCompact,
        number !== undefined && s.tileNumbered,
        tint && !selected ? { backgroundColor: tint } : null,
        selected && s.tileOn,
        { borderBottomWidth: pressed ? 2 : depth.tile + 2, transform: [{ translateY: pressed ? depth.tile : 0 }] },
      ]}
    >
      {emoji ? <Text style={s.tileEmoji}>{emoji}</Text> : null}
      {number !== undefined ? (
        <View style={[s.tileNum, selected && s.tileNumOn]}>
          <Text style={[s.tileNumText, selected && s.tileNumTextOn]}>{number}</Text>
        </View>
      ) : null}
      <Text style={[s.tileText, number !== undefined && s.tileTextLeft, selected && s.tileTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return <Tile label={label} selected={selected} onPress={onPress} compact />;
}

export function Card({ children, tone }: { children: ReactNode; tone?: 'support' | 'emergency' | 'soft' }) {
  return (
    <View
      style={[
        s.card,
        tone === 'support' && s.cardSupport,
        tone === 'emergency' && s.cardEmergency,
        tone === 'soft' && s.cardSoft,
      ]}
    >
      {children}
    </View>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <View style={s.row}>{children}</View>;
}

/** Хоёр баганатай хавтангийн тор. */
export function Grid({ children }: { children: ReactNode }) {
  return <View style={s.grid}>{children}</View>;
}

/** 1–5 үнэлгээ: 5 дөрвөлжин хавтан. */
export function Scale({
  value,
  onChange,
  hint,
  low,
  high,
  testID,
}: {
  value: number | null;
  onChange: (v: number) => void;
  hint?: string;
  /** 1 ба 5-ын доорх тайлбар. */
  low?: string;
  high?: string;
  testID?: string;
}) {
  return (
    <View style={{ gap: space.sm }}>
      <View style={s.scale}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            accessibilityRole="button"
            accessibilityLabel={n === 1 && low ? `1, ${low}` : n === 5 && high ? `5, ${high}` : String(n)}
            accessibilityState={{ selected: value === n }}
            testID={testID ? `${testID}-${n}` : undefined}
            onPress={() => onChange(n)}
            style={({ pressed }) => [
              s.scaleItem,
              pressEase,
              value === n && s.tileOn,
              { borderBottomWidth: pressed ? 2 : depth.tile + 2 },
            ]}
          >
            <Text style={[s.scaleText, value === n && s.tileTextOn]}>{n}</Text>
          </Pressable>
        ))}
      </View>
      {low && high ? (
        <View style={s.scaleEnds}>
          <Text style={s.scaleEnd}>{low}</Text>
          <Text style={[s.scaleEnd, { textAlign: 'right' }]}>{high}</Text>
        </View>
      ) : null}
      {hint ? <P muted small>{hint}</P> : null}
    </View>
  );
}

export function ProgressBar({ value, from = 0 }: { value: number; from?: number }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <View style={s.bar} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}>
      <BarFill value={pct} from={Math.max(0, Math.min(1, from)) * 100} style={s.barFill}>
        <View style={s.barShine} />
      </BarFill>
    </View>
  );
}

/** Жижиг статистикийн "пин". */
export function StatChip({ icon, value, label, color }: { icon: string; value: string; label: string; color: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statIcon}>{icon}</Text>
      <View>
        <Text style={[s.statValue, { color }]}>{value}</Text>
        <Text style={s.statLabel}>{label}</Text>
      </View>
    </View>
  );
}

// ---------- Аюулгүй байдал ----------

export function callHotline() {
  void Linking.openURL(PRIMARY_HOTLINE.tel);
}

/** 1800-2000 карт (дугаар апп дотор хадгалагдсан). */
export function HotlineCard() {
  return (
    <Card tone="emergency">
      <Text style={s.hotlineNumber}>{PRIMARY_HOTLINE.display}</Text>
      <P>{ui.hotline.title}</P>
      <P muted small>
        {ui.hotline.subtitle}
      </P>
      <Btn kind="emergency" label={ui.common.callTo.replace('{n}', PRIMARY_HOTLINE.display)} onPress={callHotline} />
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
      <Btn kind="emergency" label={ui.common.callTo.replace('{n}', PRIMARY_HOTLINE.display)} onPress={callHotline} />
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
      style={({ pressed }) => [s.emergencyBtn, { borderBottomWidth: pressed ? 1 : 3 }]}
    >
      <Text style={s.emergencyBtnText}>{ui.common.emergencyButton}</Text>
    </Pressable>
  );
}

export function WeekDots({ done, todayIndex, labels }: { done: boolean[]; todayIndex: number; labels: string[] }) {
  return (
    <View style={s.dots}>
      {done.map((on, i) => (
        <View key={labels[i]} style={s.dotCol}>
          <View style={[s.dot, on && s.dotOn, i === todayIndex && s.dotToday]}>
            <Text style={[s.dotMark, on && s.dotMarkOn]}>{on ? '✓' : ''}</Text>
          </View>
          <Text style={[s.dotText, i === todayIndex && s.dotTextToday]}>{labels[i]}</Text>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  scroll: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: space.lg, paddingBottom: space.xxl * 2 },
  inner: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', gap: space.md },
  lesson: { flex: 1, backgroundColor: colors.bg },
  lessonTop: { paddingHorizontal: space.lg, paddingVertical: space.md, backgroundColor: colors.bg },
  lessonTopInner: {
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  close: { fontSize: font.xl, color: colors.muted, fontFamily: fonts.bold, minWidth: 44, minHeight: 44, textAlign: 'center', textAlignVertical: 'center', lineHeight: 44 },
  footer: {
    borderTopWidth: 2,
    borderTopColor: colors.border,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    backgroundColor: colors.bg,
  },
  footerInner: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', gap: space.sm },
  footerWide: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'flex-start' },
  h1: { fontSize: font.xl, fontFamily: fonts.black, color: colors.heading, marginBottom: space.xs, lineHeight: 33 },
  h2: { fontSize: font.lg, fontFamily: fonts.black, color: colors.heading, lineHeight: 27 },
  p: { fontSize: font.md, fontFamily: fonts.body, color: colors.text, lineHeight: 27 },
  muted: { color: colors.muted },
  small: { fontSize: font.sm, lineHeight: 19 },
  label: {
    fontSize: font.sm,
    fontFamily: fonts.bold,
    color: colors.muted,
    marginTop: space.sm,
    letterSpacing: 0.2,
  },
  btn: {
    minWidth: 180,
    borderRadius: radius.lg,
    borderWidth: 2,
    paddingVertical: space.md + 2,
    paddingHorizontal: space.lg,
    alignItems: 'center',
  },
  btnText: { fontSize: font.md, fontFamily: fonts.black, letterSpacing: 0.2, textAlign: 'center' },
  tile: {
    minHeight: 64,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    borderBottomColor: colors.borderDark,
    backgroundColor: colors.card,
    paddingVertical: space.md,
    paddingHorizontal: space.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
  tileHalf: { flexGrow: 1, flexBasis: '45%' },
  tileCompact: { flexBasis: 'auto', flexGrow: 0, flexShrink: 1, maxWidth: '100%', minHeight: 0, paddingVertical: space.sm },
  scaleEnds: { flexDirection: 'row', justifyContent: 'space-between', gap: space.lg },
  scaleEnd: { flex: 1, fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted },
  tileOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary, borderBottomColor: colors.primaryDark },
  tileEmoji: { fontSize: 30 },
  tileText: { fontSize: font.md, fontFamily: fonts.bold, color: colors.text, textAlign: 'center' },
  tileTextOn: { color: colors.primaryDark },
  tileNumbered: { flexDirection: 'row', justifyContent: 'flex-start', gap: space.md },
  tileTextLeft: { flex: 1, textAlign: 'left' },
  tileNum: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  tileNumOn: { backgroundColor: colors.primary },
  tileNumText: { fontSize: font.md, fontFamily: fonts.black, color: colors.primaryDark },
  tileNumTextOn: { color: colors.card },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: space.lg,
    gap: space.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  cardSoft: { backgroundColor: colors.surface },
  cardSupport: { backgroundColor: colors.support, borderColor: colors.supportBorder },
  cardEmergency: { backgroundColor: colors.emergencySoft, borderColor: colors.emergency },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  scale: { flexDirection: 'row', gap: space.sm },
  scaleItem: {
    flex: 1,
    aspectRatio: 1,
    maxHeight: 72,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    borderBottomColor: colors.borderDark,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scaleText: { fontSize: font.xl, fontFamily: fonts.black, color: colors.text },
  bar: { height: 16, borderRadius: radius.pill, backgroundColor: colors.dotOff, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.primary, minWidth: 16 },
  barShine: {
    position: 'absolute',
    top: 3,
    left: 8,
    right: 8,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.shine,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.card,
    flexGrow: 1,
  },
  statIcon: { fontSize: 22 },
  statValue: { fontSize: font.lg, fontFamily: fonts.black },
  statLabel: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.muted },
  hotlineNumber: { fontSize: font.xxl, fontFamily: fonts.black, color: colors.emergency },
  emergencyBtn: {
    backgroundColor: colors.emergency,
    borderRadius: radius.pill,
    borderBottomColor: colors.emergencyDark,
    paddingVertical: space.xs + 2,
    paddingHorizontal: space.md,
  },
  emergencyBtnText: { color: colors.onEmergency, fontFamily: fonts.black, fontSize: font.sm },
  dots: { flexDirection: 'row', justifyContent: 'space-between' },
  dotCol: { alignItems: 'center', gap: space.xs },
  dot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.dotOff,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotOn: { backgroundColor: colors.sun },
  dotToday: { borderWidth: 3, borderColor: colors.primary },
  dotMark: { fontSize: font.md, fontFamily: fonts.black, color: colors.muted },
  dotMarkOn: { color: colors.heading },
  dotText: { fontSize: font.sm, fontFamily: fonts.bold, color: colors.muted },
  dotTextToday: { color: colors.primary },
});
