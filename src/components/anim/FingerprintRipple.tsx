// Хурууны хээний «амьсгал»: логоны эргэн тойронд нимгэн цагираг усны долгион шиг аажуухан тэлж, бүдгэрнэ.
// Зөвхөн энгийн геометр (цагираг), дүр зурахгүй (animation-studio 1-р дүрэм). Зөвхөн transform/opacity хөдөлнө.
// still = true бол хөдөлгөөнгүй: хээ шиг 3 бүдэг цагираг.
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

const native = Platform.OS !== 'web';

/** Нэг цагираг төвөөс гадагш тэлэх хугацаа. Брэндийн «удаан долгион» хэмнэл. */
export const RIPPLE_PERIOD = 6000;
export const RIPPLE_COUNT = 3;
/** Цагираг логоны хэмжээнээс хэд дахин томрох вэ. Тайзны хэмжээг үүгээр тооцно. */
export const RIPPLE_MAX_SCALE = 1.7;
/** Логоны амьсгал: scale 1 → 1.012, 3 сек орж 3 сек гарна. */
const BREATH_HALF = 3000;
const BREATH_AMOUNT = 0.012;

const STILL_RINGS = [
  { scale: 1.18, opacity: 0.32 },
  { scale: 1.38, opacity: 0.2 },
  { scale: 1.58, opacity: 0.1 },
] as const;

function Ring({ size, color, children }: { size: number; color: string; children?: ReactNode }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 1.5,
        borderColor: color,
      }}
    >
      {children}
    </View>
  );
}

export function FingerprintRipple({
  size,
  color,
  still,
  children,
}: {
  /** Логоны (төв зургийн) диаметр. */
  size: number;
  /** Цагирагны өнгө (theme token). */
  color: string;
  still: boolean;
  /** Төвд тавих лого. */
  children: ReactNode;
}) {
  const [rings] = useState(() => Array.from({ length: RIPPLE_COUNT }, () => new Animated.Value(0)));
  const [breath] = useState(() => new Animated.Value(0));
  const stage = Math.ceil(size * RIPPLE_MAX_SCALE) + 4;

  useEffect(() => {
    if (still) {
      rings.forEach((v) => v.setValue(0));
      breath.setValue(0);
      return undefined;
    }
    const stagger = RIPPLE_PERIOD / RIPPLE_COUNT;
    const ripple = Animated.parallel(
      rings.map((v, i) =>
        Animated.sequence([
          Animated.delay(i * stagger),
          Animated.loop(
            Animated.timing(v, {
              toValue: 1,
              duration: RIPPLE_PERIOD,
              easing: Easing.out(Easing.sin),
              useNativeDriver: native,
            }),
          ),
        ]),
      ),
    );
    const breathe = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: BREATH_HALF, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(breath, { toValue: 0, duration: BREATH_HALF, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ]),
    );
    ripple.start();
    breathe.start();
    return () => {
      ripple.stop();
      breathe.stop();
    };
  }, [still, rings, breath]);

  return (
    <View pointerEvents="none" style={[s.stage, { width: stage, height: stage }]}>
      {still
        ? STILL_RINGS.map((r) => (
            <View key={r.scale} style={[s.center, { opacity: r.opacity, transform: [{ scale: r.scale }] }]}>
              <Ring size={size} color={color} />
            </View>
          ))
        : rings.map((v, i) => (
            <Animated.View
              key={`ring-${i}`}
              style={[
                s.center,
                {
                  // Эхэнд, төгсгөлд 0 тул гогцоо эхлэхэд үсрэлт харагдахгүй.
                  opacity: v.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 0.55, 0] }),
                  transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, RIPPLE_MAX_SCALE] }) }],
                },
              ]}
            >
              <Ring size={size} color={color} />
            </Animated.View>
          ))}
      <Animated.View
        style={
          still
            ? null
            : { transform: [{ scale: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + BREATH_AMOUNT] }) }] }
        }
      >
        {children}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  stage: { alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute' },
});
