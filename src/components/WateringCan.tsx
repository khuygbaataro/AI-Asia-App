// Услах хөдөлгөөн (brand book 7, «water»): услагч зүүн дээрээс гарч, 3 дусал унана. 1.2 сек.
// Энгийн геометр, зөвхөн transform/opacity. «Хөдөлгөөн багасгах» үед харагдахгүй.
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { colors } from '../theme';
import { WaterDrop } from './Amar';
import { useReducedMotion } from './motion';

const DURATION = 1200;
const DROPS = [0, 1, 2] as const;

export function WateringCan({ playKey }: { playKey: number }) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!playKey || reduced) return undefined;
    v.setValue(0);
    const anim = Animated.timing(v, { toValue: 1, duration: DURATION, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' });
    anim.start();
    return () => {
      anim.stop();
      v.setValue(0);
    };
  }, [v, playKey, reduced]);

  if (!playKey || reduced) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View
        style={[
          s.can,
          {
            opacity: v.interpolate({ inputRange: [0, 0.15, 0.85, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [-24, 0, 0] }) },
              { rotate: v.interpolate({ inputRange: [0, 0.2, 0.35, 0.8, 1], outputRange: ['0deg', '0deg', '22deg', '22deg', '0deg'] }) },
            ],
          },
        ]}
      >
        <Svg width={78} height={56} viewBox="0 0 78 56">
          <Path d="M12 20C-2 22 0 46 14 46" stroke={colors.primary} strokeWidth={5} strokeLinecap="round" fill="none" />
          <Path d="M46 34L70 14" stroke={colors.active} strokeWidth={7} strokeLinecap="round" />
          <Path d="M63 8L76 19" stroke={colors.primary} strokeWidth={6} strokeLinecap="round" />
          <Rect x={12} y={16} width={38} height={36} rx={8} fill={colors.active} />
          <Rect x={10} y={13} width={42} height={7} rx={3.5} fill={colors.primary} />
        </Svg>
      </Animated.View>
      {DROPS.map((i) => {
        const from = 0.35 + i * 0.13;
        return (
          <Animated.View
            key={i}
            style={[
              s.drop,
              {
                left: 84 + i * 14,
                opacity: v.interpolate({ inputRange: [from, from + 0.04, from + 0.24, from + 0.3], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' }),
                transform: [{ translateY: v.interpolate({ inputRange: [from, from + 0.3], outputRange: [0, 80], extrapolate: 'clamp' }) }],
              },
            ]}
          >
            <WaterDrop size={18} />
          </Animated.View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  can: { position: 'absolute', left: 0, top: 0 },
  drop: { position: 'absolute', top: 44 },
});
