// Тестийн үр дүнгийн жижиг блокууд: зөөлөн заагуур (gauge), дарж нээгддэг хавтан.
// Хөдөлгөөнгүй (reduce-motion-д аюулгүй). Өнгө бүгд src/theme-ээс, улаан биш.
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ui } from '../content';
import type { GaugeView, Level } from '../psych/resultText';
import { colors, font, fonts, radius, space } from '../theme';

const SEG: Record<Level, { on: string; off: string }> = {
  low: { on: colors.leaf, off: colors.primarySoft },
  mid: { on: colors.sun, off: colors.sunSoft },
  high: { on: colors.plum, off: colors.plumSoft },
};
const ORDER: Level[] = ['low', 'mid', 'high'];

/** 3 хэсэгтэй зөөлөн заагуур. Идэвхтэй хэсэг дээр тэмдэг. */
export function Gauge({ view }: { view: GaugeView }) {
  return (
    <View
      style={s.gauge}
      accessible
      accessibilityLabel={`${view.title ? `${view.title}: ` : ''}${view.levelLabel}. ${ui.result.score}: ${view.scoreText}`}
    >
      <View style={s.gaugeHead}>
        <View style={{ flex: 1 }}>
          {view.title ? <Text style={s.gaugeTitle}>{view.title}</Text> : null}
          <Text style={s.gaugeLevel}>{view.levelLabel}</Text>
        </View>
        <Text style={s.gaugeScore}>{view.scoreText}</Text>
      </View>
      <View style={s.segRow}>
        {ORDER.map((l) => {
          const active = l === view.level;
          return (
            <View key={l} style={s.segCol}>
              <View style={s.markerSlot}>
                {active ? <View style={[s.marker, { borderColor: SEG[l].on }]} /> : null}
              </View>
              <View style={[s.seg, { backgroundColor: active ? SEG[l].on : SEG[l].off }]} />
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** Дарж нээгддэг хавтан (icon + гарчиг + сумтай). Хөдөлгөөнгүй. */
export function Accordion({
  icon,
  title,
  children,
  defaultOpen,
  testID,
  soft,
}: {
  icon?: string;
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
  testID?: string;
  soft?: boolean;
}) {
  const [open, setOpen] = useState(Boolean(defaultOpen));
  return (
    <View style={[s.acc, soft && s.accSoft]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        testID={testID}
        onPress={() => setOpen((v) => !v)}
        style={s.accHead}
      >
        {icon ? <Text style={s.accIcon}>{icon}</Text> : null}
        <Text style={s.accTitle}>{title}</Text>
        <Svg width={20} height={20} viewBox="0 0 20 20">
          <Path
            d={open ? 'M5 12.5 L10 7.5 L15 12.5' : 'M5 7.5 L10 12.5 L15 7.5'}
            stroke={colors.muted}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      </Pressable>
      {open ? <View style={s.accBody}>{children}</View> : null}
    </View>
  );
}

/** Цэгтэй жагсаалт. Бичвэрийг үг үсгээр, төгсгөлийн ";" зэргийг хэвээр үлдээнэ. */
export function BulletList({ items }: { items: readonly string[] }) {
  return (
    <View style={{ gap: space.sm }}>
      {items.map((it) => (
        <View key={it} style={s.bulletRow}>
          <View style={s.bulletDot} />
          <Text style={s.bulletText}>{it}</Text>
        </View>
      ))}
    </View>
  );
}

/** Алхмын товч: icon + бичвэр, ≥ 52px. */
export function StepRow({ icon, label, onPress, testID }: { icon: string; label: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [s.step, { borderBottomWidth: pressed ? 2 : 4 }]}
    >
      <Text style={s.stepIcon}>{icon}</Text>
      <Text style={s.stepText}>{label}</Text>
      <Text style={s.accChev}>›</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  gauge: { gap: space.sm },
  gaugeHead: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  gaugeTitle: { fontSize: font.sm, fontFamily: fonts.bold, color: colors.muted },
  gaugeLevel: { fontSize: font.xl, fontFamily: fonts.black, color: colors.heading },
  gaugeScore: { fontSize: font.sm, fontFamily: fonts.bold, color: colors.muted, paddingBottom: 4 },
  segRow: { flexDirection: 'row', gap: space.xs + 2 },
  segCol: { flex: 1 },
  markerSlot: { height: 18, alignItems: 'center', justifyContent: 'flex-end' },
  marker: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.card,
    borderWidth: 4,
    marginBottom: 2,
  },
  seg: { height: 14, borderRadius: radius.pill },
  acc: { borderRadius: radius.lg, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.card, overflow: 'hidden' },
  accSoft: { backgroundColor: colors.surface },
  accHead: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: space.sm },
  accIcon: { fontSize: 24 },
  accTitle: { flex: 1, fontSize: font.md, fontFamily: fonts.bold, color: colors.heading, lineHeight: 22 },
  accChev: { fontSize: font.lg, fontFamily: fonts.black, color: colors.muted, width: 20, textAlign: 'center' },
  accBody: { paddingHorizontal: space.md, paddingBottom: space.md, gap: space.sm },
  bulletRow: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  bulletDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 8 },
  bulletText: { flex: 1, fontSize: font.md, fontFamily: fonts.regular, color: colors.text, lineHeight: 24 },
  step: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    borderBottomColor: colors.borderDark,
    backgroundColor: colors.card,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  stepIcon: { fontSize: 26 },
  stepText: { flex: 1, fontSize: font.md, fontFamily: fonts.bold, color: colors.heading, lineHeight: 22 },
});
