// Дүр, эрдэнэ, дэлгүүрт хэрэглэгдэх нийтлэг UI: эрдэнийн дүрс, үлдэгдлийн чип, доороос гарах хуудас, гялбаа.
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReducedMotion } from '../avatar/AvatarView';
import { avatarText } from '../content';
import { colors, font, fonts, layout, radius, space } from '../theme';

export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
}

export function GemIcon({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Defs>
        <LinearGradient id="gemA" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#7FE3DA" />
          <Stop offset="1" stopColor="#14A098" />
        </LinearGradient>
      </Defs>
      <Path d="M6 3 H18 L22 9 L12 22 L2 9 Z" fill="url(#gemA)" stroke="#0E7C76" strokeWidth={1.2} strokeLinejoin="round" />
      <Path d="M2 9 H22 M9 3 L7 9 L12 22 M15 3 L17 9 L12 22" stroke="#FFFFFF" strokeWidth={1} opacity={0.55} fill="none" strokeLinejoin="round" />
    </Svg>
  );
}

export function GemChip({ balance, onPress }: { balance: number; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={fmt(avatarText.gems.balanceA11y, { n: balance })}
      onPress={onPress}
      style={({ pressed }) => [s.chip, { borderBottomWidth: pressed ? 1 : 3 }]}
    >
      <GemIcon size={20} />
      <Text style={s.chipText}>{balance}</Text>
    </Pressable>
  );
}

/** Доороос гарах хуудас (баталгаа, тайлбар). */
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel={avatarText.purchase.cancel} />
        <View style={[s.sheet, { paddingBottom: insets.bottom + space.lg }]}>
          <View style={s.grab} />
          <ScrollView contentContainerStyle={s.sheetBody} keyboardShouldPersistTaps="handled">
            <View style={s.sheetInner}>{children}</View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const SPARKS: { x: number; y: number; d: number }[] = [
  { x: -70, y: -20, d: 0 },
  { x: 60, y: -50, d: 120 },
  { x: -30, y: -80, d: 240 },
  { x: 80, y: 0, d: 360 },
  { x: -90, y: -60, d: 480 },
];

function Spark({ x, y, d }: { x: number; y: number; d: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 1400, delay: d, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [v, d]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        opacity: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
        transform: [
          { translateX: x },
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [y + 20, y - 24] }) },
          { scale: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.3, 1, 0.7] }) },
        ],
      }}
    >
      <GemIcon size={18} />
    </Animated.View>
  );
}

/** Зөөлөн гялбаа: эрдэнийн жижиг дүрс дээш хөвж алга болно. Хөдөлгөөн хасах горимд, эсвэл crisis-ийн дараа харуулахгүй. */
export function Sparkle({ show }: { show: boolean }) {
  const reduced = useReducedMotion();
  if (!show || reduced) return null;
  return (
    <View pointerEvents="none" style={s.sparkleBox}>
      {SPARKS.map((p) => (
        <Spark key={p.d} {...p} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    minHeight: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.border,
    borderBottomColor: colors.borderDark,
    backgroundColor: colors.card,
  },
  chipText: { fontFamily: fonts.black, fontSize: font.md, color: colors.primaryDark },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(37,48,47,0.45)' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '88%',
    alignSelf: 'center',
    width: '100%',
    maxWidth: layout.maxWidth,
  },
  grab: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginTop: space.sm },
  sheetBody: { padding: space.lg, paddingBottom: space.md },
  sheetInner: { gap: space.md },
  sparkleBox: { position: 'absolute', left: 0, right: 0, top: '40%', alignItems: 'center', justifyContent: 'center' },
});
