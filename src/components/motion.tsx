// Тайван хөдөлгөөн: удаан, зөөлөн. "Хөдөлгөөнийг багасгах" тохиргоотой бол огт хөдөлгөхгүй.
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native';

const native = Platform.OS !== 'web';

/**
 * Хугацаа (мс). NN/g: жижиг хариу ~100, дэлгэцийн том өөрчлөлт 200–300, 400-аас дээш удаан санагдана.
 * Material: дараалсан алхам хажуу тийш, хамааралгүй хуудас (таб) бүдгэрч солигдоно.
 */
const MS = { slide: 200, page: 260, rise: 320, bar: 420 } as const;

/** Вэб дээр эхний зурагтаа л мэднэ: «хөдөлгөөн багасгах» үед анивчихгүй. */
function reducedNow(): boolean {
  return (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(reducedNow);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (alive) setReduced(v);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

/** Гарч ирэхдээ зөөлөн бүдэгээс тодрох, 8px дээшлэх. */
export function FadeIn({
  children,
  delay = 0,
  style,
}: {
  children: ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      v.setValue(1);
      return undefined;
    }
    const anim = Animated.timing(v, {
      toValue: 1,
      duration: MS.rise,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: native,
    });
    anim.start();
    return () => anim.stop();
  }, [reduced, delay, v]);
  return (
    <Animated.View
      style={[
        style,
        { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export interface LoopFrame {
  /** Өөрийн өндрийн хувь. */
  translateY?: number;
  /** Градус. */
  rotate?: number;
  scaleX?: number;
  scaleY?: number;
  opacity?: number;
}

export interface LoopSpec {
  from: LoopFrame;
  to: LoopFrame;
  /** Нэг тал руу явах хугацаа, мс. */
  half: number;
  /** «Хөдөлгөөн багасгах» үед from→to-ийн хаана зогсох (0–1). */
  rest: number;
  css: ViewStyle | null;
}

const KEYS = ['translateY', 'rotate', 'scaleX', 'scaleY'] as const;
const UNIT = { translateY: '%', rotate: 'deg', scaleX: '', scaleY: '' } as const;
const BASE = { translateY: 0, rotate: 0, scaleX: 1, scaleY: 1 } as const;

/** CSS-ийн transform мөр ба opacity. */
export function cssFrame(f: LoopFrame): { transform: string; opacity: number } {
  return { transform: KEYS.map((k) => `${k}(${f[k] ?? BASE[k]}${UNIT[k]})`).join(' '), opacity: f.opacity ?? 1 };
}

/**
 * Тасралтгүй хөдөлгөөний загвар. Модулийн түвшинд нэг удаа үүсгэнэ.
 * Вэб дээр CSS keyframes: Animated.loop вэб дээр кадр бүрт React-ийг шинэчилж, шинээр нээгдэж буй
 * хүнд дэлгэцийн («Дүр») зуралтыг тасалсаар хуудсыг хоосон үлдээдэг байсан (12/19).
 */
export function makeLoop(from: LoopFrame, to: LoopFrame, half: number, rest = 0): LoopSpec {
  const web = {
    animationKeyframes: [{ '0%': cssFrame(from), '100%': cssFrame(to) }],
    animationDuration: `${half}ms`,
    animationDirection: 'alternate',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'cubic-bezier(0.37, 0, 0.63, 1)',
  } as unknown as ViewStyle;
  return { from, to, half, rest, css: native ? null : StyleSheet.create({ loop: web }).loop };
}

function restFrame({ from, to, rest }: LoopSpec): ViewStyle {
  const at = (a: number, b: number) => a + (b - a) * rest;
  const f: LoopFrame = { opacity: at(from.opacity ?? 1, to.opacity ?? 1) };
  for (const k of KEYS) f[k] = at(from[k] ?? BASE[k], to[k] ?? BASE[k]);
  return cssFrame(f);
}

interface LoopProps {
  spec: LoopSpec;
  still?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/** from ↔ to хооронд зөөлөн, тасралтгүй хөдөлнө. «Хөдөлгөөн багасгах» эсвэл still үед зогсоно. */
export function Loop(props: LoopProps) {
  return native ? <NativeLoop {...props} /> : <WebLoop {...props} />;
}

function WebLoop({ spec, still, style, children }: LoopProps) {
  const calm = useReducedMotion() || Boolean(still);
  return <View style={[style, calm ? restFrame(spec) : spec.css]}>{children}</View>;
}

function NativeLoop({ spec, still, style, children }: LoopProps) {
  const calm = useReducedMotion() || Boolean(still);
  const [v] = useState(() => new Animated.Value(spec.rest));
  useEffect(() => {
    if (calm) {
      v.setValue(spec.rest);
      return undefined;
    }
    const ease = { duration: spec.half, easing: Easing.inOut(Easing.sin), useNativeDriver: true };
    const loop = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, ...ease }), Animated.timing(v, { toValue: 0, ...ease })]));
    loop.start();
    return () => loop.stop();
  }, [calm, spec, v]);
  const num = (k: 'scaleX' | 'scaleY') => v.interpolate({ inputRange: [0, 1], outputRange: [spec.from[k] ?? 1, spec.to[k] ?? 1] });
  const text = (k: 'translateY' | 'rotate') =>
    v.interpolate({ inputRange: [0, 1], outputRange: [`${spec.from[k] ?? 0}${UNIT[k]}`, `${spec.to[k] ?? 0}${UNIT[k]}`] });
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v.interpolate({ inputRange: [0, 1], outputRange: [spec.from.opacity ?? 1, spec.to.opacity ?? 1] }),
          transform: [{ translateY: text('translateY') }, { rotate: text('rotate') }, { scaleX: num('scaleX') }, { scaleY: num('scaleY') }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

const breaths = new Map<number, LoopSpec>();
function breath(amount: number): LoopSpec {
  let spec = breaths.get(amount);
  if (!spec) {
    spec = makeLoop({}, { scaleX: 1 + amount, scaleY: 1 + amount }, 3200);
    breaths.set(amount, spec);
  }
  return spec;
}

/** Амьсгал шиг удаан (6 сек) томрох, жижрэх. Брэндийн "удаан долгион" хэмнэл. */
export function Breathe({ children, amount = 0.025 }: { children: ReactNode; amount?: number }) {
  return <Loop spec={breath(amount)}>{children}</Loop>;
}

/** Асуулт, алхам солигдох хурдан шилжилт (200 мс): хажуугаас бага зэрэг гулсаж орно. key солигдоход тоглоно. */
export function SlideIn({ children, back, style }: { children: ReactNode; back?: boolean; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      v.setValue(1);
      return undefined;
    }
    const anim = Animated.timing(v, { toValue: 1, duration: MS.slide, easing: Easing.out(Easing.cubic), useNativeDriver: native });
    anim.start();
    return () => anim.stop();
  }, [reduced, v]);
  return (
    <Animated.View
      style={[
        style,
        { opacity: v, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [back ? -22 : 22, 0] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Шинэ дэлгэц нээгдэх шилжилт (260 мс). Буцахад өмнөх дэлгэц хэвээрээ тул шууд харагдана. */
export function PageIn({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      v.setValue(1);
      return undefined;
    }
    const anim = Animated.timing(v, { toValue: 1, duration: MS.page, easing: Easing.out(Easing.cubic), useNativeDriver: native });
    anim.start();
    return () => anim.stop();
  }, [reduced, v]);
  return (
    <Animated.View
      style={[
        style,
        { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Зөөлөн томорч гарах (дүр, тэмдэг). */
export function PopIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      v.setValue(1);
      return undefined;
    }
    const anim = Animated.spring(v, { toValue: 1, delay, friction: 7, tension: 70, useNativeDriver: native });
    anim.start();
    return () => anim.stop();
  }, [reduced, delay, v]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Ахицын зурвасын дүүргэлт: from-оос value хүртэл гулсана (0–100). */
export function BarFill({ value, from, style, children }: { value: number; from: number; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(from));
  useEffect(() => {
    if (reduced) {
      v.setValue(value);
      return undefined;
    }
    const anim = Animated.timing(v, { toValue: value, duration: MS.bar, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    anim.start();
    return () => anim.stop();
  }, [reduced, value, v]);
  return (
    <Animated.View style={[style, { width: v.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }]}>{children}</Animated.View>
  );
}
