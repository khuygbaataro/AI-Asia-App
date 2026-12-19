// «Дасгал хийх» товч: навчтай бөөрөнхий товч, ард нь амьсгал шиг аажуухан тэлэх зөөлөн гэрэл.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { colors, font, fonts, space } from '../theme';
import { Loop, makeLoop } from './motion';

const W = 264;
const H = 68;
/** Амьсгалын хэмнэл: 4 сек тэлж, 4 сек агшина. */
const HALF = 4000;
const halo = (scaleX: number, scaleY: number, opacity: number) =>
  makeLoop({ scaleX: 1.02, scaleY: 1.06, opacity }, { scaleX, scaleY, opacity }, HALF, 0.4);
const FAR = halo(1.16, 1.62, 0.2);
const NEAR = halo(1.08, 1.3, 0.32);

export function SoftCta({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  return (
    <View style={s.wrap}>
      <Loop spec={FAR} style={s.halo} />
      <Loop spec={NEAR} style={s.halo} />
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
  halo: { position: 'absolute', top: 0, left: 0, width: W, height: H, borderRadius: H / 2, backgroundColor: colors.accent, pointerEvents: 'none' },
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
