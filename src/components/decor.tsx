// Брэндийн зөөлөн чимэглэл: навчтай мөчир, аажуу унах навч. Утга агуулахгүй тул дэлгэц уншигчаас нууна.
import { useEffect, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors } from '../theme';
import { Loop, makeLoop, useReducedMotion } from './motion';

const native = Platform.OS !== 'web';
const LEAF = 'M0 0C2-9 11-13 20-10 18-1 9 4 0 0Z';

const SWAY = makeLoop({ rotate: -2 }, { rotate: 3 }, 3200);

/** Навчтай мөчир. Салхинд найгах шиг маш бага хазайна. */
export function Sprig({ size = 72, flip, style }: { size?: number; flip?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width: size, height: size }, style, flip && s.flip]}
    >
      <Loop spec={SWAY}>
      <Svg width={size} height={size} viewBox="0 0 72 72">
        <Path d="M66 6C50 14 30 30 14 62" stroke={colors.active} strokeWidth={2} strokeLinecap="round" fill="none" />
        <Path d={LEAF} fill={colors.accent} transform="translate(46 20) rotate(40)" />
        <Path d={LEAF} fill={colors.active} transform="translate(45 20) rotate(-70)" />
        <Path d={LEAF} fill={colors.active} transform="translate(31 35) rotate(48)" />
        <Path d={LEAF} fill={colors.accent} transform="translate(31 35) rotate(-85)" />
        <Path d={LEAF} fill={colors.accent} transform="translate(19 52) rotate(38)" />
      </Svg>
      </Loop>
    </View>
  );
}

const LEAVES = [
  { x: 0.08, delay: 0, size: 20, drift: 26, turn: 160, tone: colors.accent },
  { x: 0.24, delay: 420, size: 15, drift: -20, turn: -140, tone: colors.active },
  { x: 0.4, delay: 180, size: 18, drift: 18, turn: 120, tone: colors.sun },
  { x: 0.58, delay: 560, size: 14, drift: -26, turn: -180, tone: colors.accent },
  { x: 0.74, delay: 80, size: 20, drift: 22, turn: 150, tone: colors.active },
  { x: 0.9, delay: 340, size: 16, drift: -18, turn: -120, tone: colors.accent },
];

/** Алхам дуусахад нэг удаа аажуу унах хэдэн навч. Хөдөлгөөн багасгасан бол огт гарахгүй. */
export function FallingLeaves() {
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const [vs] = useState(() => LEAVES.map(() => new Animated.Value(0)));
  useEffect(() => {
    if (reduced) return undefined;
    const anim = Animated.parallel(
      vs.map((v, i) =>
        Animated.timing(v, {
          toValue: 1,
          duration: 3000,
          delay: LEAVES[i]?.delay ?? 0,
          easing: Easing.out(Easing.quad),
          useNativeDriver: native,
        }),
      ),
    );
    anim.start();
    return () => anim.stop();
  }, [reduced, vs]);
  if (reduced) return null;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, s.clip]}>
      {LEAVES.map((l, i) => {
        const v = vs[i];
        if (!v) return null;
        return (
          <Animated.View
            key={l.x}
            style={{
              position: 'absolute',
              left: l.x * width,
              top: -30,
              opacity: v.interpolate({ inputRange: [0, 0.08, 0.7, 1], outputRange: [0, 0.9, 0.8, 0] }),
              transform: [
                { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, height * 0.6] }) },
                { translateX: v.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: [0, l.drift, -l.drift * 0.5, l.drift * 0.6] }) },
                { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${l.turn}deg`] }) },
              ],
            }}
          >
            <Svg width={l.size} height={l.size} viewBox="0 -13 21 18">
              <Path d={LEAF} fill={l.tone} />
            </Svg>
          </Animated.View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({ clip: { overflow: 'hidden' }, flip: { transform: [{ scaleX: -1 }] } });
