// «Дасгал хийх» товч: навчтай бөөрөнхий товч, ард нь амьсгал шиг аажуухан тэлэх зөөлөн гэрэл.
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { colors, font, fonts, space } from '../theme';
import { useReducedMotion } from './motion';

const native = Platform.OS !== 'web';
const W = 264;
const H = 68;
/** Амьсгалын хэмнэл: 4 сек тэлж, 4 сек агшина. */
const HALF = 4000;

export function SoftCta({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      v.setValue(0.4);
      return undefined;
    }
    const ease = { duration: HALF, easing: Easing.inOut(Easing.sin), useNativeDriver: native };
    const loop = Animated.loop(
      Animated.sequence([Animated.timing(v, { toValue: 1, ...ease }), Animated.timing(v, { toValue: 0, ...ease })]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, v]);
  const halo = (x: number, y: number, opacity: number) => (
    <Animated.View
      pointerEvents="none"
      style={[
        s.halo,
        {
          opacity,
          transform: [
            { scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [1.02, x] }) },
            { scaleY: v.interpolate({ inputRange: [0, 1], outputRange: [1.06, y] }) },
          ],
        },
      ]}
    />
  );
  return (
    <View style={s.wrap}>
      {halo(1.16, 1.62, 0.2)}
      {halo(1.08, 1.3, 0.32)}
      <Pressable
        testID={testID}
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [s.btn, pressed && { transform: [{ scale: 0.97 }] }]}
      >
        <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="softCta" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={colors.active} />
              <Stop offset="1" stopColor={colors.primary} />
            </LinearGradient>
          </Defs>
          <Rect width={W} height={H} rx={H / 2} fill="url(#softCta)" />
        </Svg>
        {/* View-д ороосон: вэб дээр дэвсгэр SVG-ийн ард орохгүй. */}
        <View>
          <Svg width={26} height={26} viewBox="0 0 24 24">
            <Path d="M4 20C3 10 9 4 21 3C21 15 15 21 6 19" fill={colors.accent} />
            <Path d="M4 21C7 15 11 11 16 8" stroke={colors.onPrimary} strokeWidth={1.6} strokeLinecap="round" fill="none" />
          </Svg>
        </View>
        <Text style={s.text}>{label}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { width: W, height: H, alignSelf: 'center', marginVertical: space.xl },
  halo: { position: 'absolute', top: 0, left: 0, width: W, height: H, borderRadius: H / 2, backgroundColor: colors.accent },
  btn: {
    width: W,
    height: H,
    borderRadius: H / 2,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  text: { fontFamily: fonts.black, fontSize: font.lg, color: colors.onPrimary },
});
