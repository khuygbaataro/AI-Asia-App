// Amar дүр (brand book v1). Зураг src/amar/art.ts-ээс яг эхээрээ; энд зөвхөн хөдөлгөөн, байрлал.
// Хөдөлгөөн (brand book 7): idle ±6 px / 3.2 сек, шат ахихад 0.85 → 1.1 → 1 / 0.7 сек. «Хөдөлгөөн багасгах» үед огт хөдлөхгүй.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { amarSvg, CANVAS, itemSvg } from '../amar/compose';
import type { ItemId, Worn } from '../amar/rules';
import { amarText } from '../content';
import { useAmar, useWater } from '../state/amar';
import { colors, font, fonts, radius, space } from '../theme';
import { fmt } from './avatarUi';
import { ArtSvg } from './ArtSvg';
import { Loop, makeLoop, useReducedMotion } from './motion';

const native = Platform.OS !== 'web';
const IDLE_MS = 3200;
/** Brand book: 200 px өргөнд 6 px = өргөний 3%. crop биш үед өндөр нь 1.1 дахин тул хувь нь бага. */
const IDLE_CROP = makeLoop({}, { translateY: -3 }, IDLE_MS / 2);
const IDLE_FULL = makeLoop({}, { translateY: (-3 * CANVAS.w) / CANVAS.h }, IDLE_MS / 2);

function useUid(prefix: string): string {
  return `${prefix}${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
}

export function stageLabel(level: number): string {
  const st = amarText.stages[level - 1];
  return fmt(amarText.ui.a11y, { n: level, name: st?.name ?? '', text: st?.text ?? '' });
}

export function Amar({
  level,
  worn,
  happy,
  size = 120,
  crop = true,
  still,
  popKey,
  label,
}: {
  level: number;
  worn?: Worn;
  happy?: boolean;
  /** Өргөн, px. crop үед дөрвөлжин, үгүй бол 400:440 харьцаа. */
  size?: number;
  /** true: дүрийг хүрээнд дүүргэнэ. false: бүх шат ижил масштабтай (өсөлт харагдана). */
  crop?: boolean;
  still?: boolean;
  /** Утга өөрчлөгдөхөд «шат ахих» хөдөлгөөн нэг удаа тоглоно. */
  popKey?: number;
  label?: string;
}) {
  const uid = useUid('am');
  const reduced = useReducedMotion();
  const [pop] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!popKey || reduced) return undefined;
    const ease = { easing: Easing.inOut(Easing.cubic), useNativeDriver: native };
    pop.setValue(0.85);
    const anim = Animated.sequence([
      Animated.timing(pop, { toValue: 1.1, duration: 400, ...ease }),
      Animated.timing(pop, { toValue: 1, duration: 300, ...ease }),
    ]);
    anim.start();
    return () => {
      anim.stop();
      pop.setValue(1);
    };
  }, [pop, popKey, reduced]);

  const xml = useMemo(() => amarSvg({ level, worn, happy, uid, crop }), [level, worn, happy, uid, crop]);
  const height = crop ? size : (size * CANVAS.h) / CANVAS.w;
  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label ?? stageLabel(level)}
      style={{
        width: size,
        height,
        transform: [{ scale: pop }],
      }}
    >
      <Loop spec={crop ? IDLE_CROP : IDLE_FULL} still={still}>
        <ArtSvg xml={xml} width={size} height={height} />
      </Loop>
    </Animated.View>
  );
}

/** Хэрэглэгчийн өөрийн дүр: одоогийн шат, өмссөн хэрэгсэлтэй. */
export function MyAmar({ size, happy, still }: { size?: number; happy?: boolean; still?: boolean }) {
  const amar = useAmar((s) => s.amar);
  return <Amar level={amar.level} worn={amar.worn} size={size} happy={happy} still={still} />;
}

export function AmarItemIcon({ id, width, height }: { id: ItemId; width: number; height: number }) {
  const uid = useUid('it');
  const xml = useMemo(() => itemSvg(id, uid), [id, uid]);
  return (
    <View pointerEvents="none" style={{ width, height }}>
      <ArtSvg xml={xml} width={width} height={height} />
    </View>
  );
}

export function WaterDrop({ size = 20, color = colors.water }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 2C15.5 7 19 11 19 15a7 7 0 0 1-14 0C5 11 8.5 7 12 2Z" fill={color} />
      <Path d="M8.6 15.2a3.6 3.6 0 0 0 2.6 3.3" stroke="#FFFFFF" strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.8} />
    </Svg>
  );
}

/** Цугласан ус. */
export function WaterChip({ water, onPress }: { water: number; onPress?: () => void }) {
  return (
    <Pressable
      testID="water-chip"
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={fmt(onPress ? amarText.ui.waterA11y : amarText.ui.water, { n: water })}
      disabled={!onPress}
      onPress={onPress}
      style={s.chip}
    >
      <WaterDrop size={20} />
      <Text style={s.chipText}>{water}</Text>
    </Pressable>
  );
}

/** Табын толгойн баруун талд: цугласан ус. Тоо өөрчлөгдөхөд нэг удаа томорч буцна. */
export function HeaderWater({ onPress }: { onPress?: () => void }) {
  const { left } = useWater();
  const reduced = useReducedMotion();
  const [pulse] = useState(() => new Animated.Value(1));
  const prev = useRef(left);
  useEffect(() => {
    if (prev.current === left) return;
    prev.current = left;
    if (reduced) return;
    Animated.sequence([
      Animated.timing(pulse, { toValue: 1.12, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: native }),
      Animated.timing(pulse, { toValue: 1, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: native }),
    ]).start();
  }, [left, pulse, reduced]);
  return (
    <Animated.View style={{ transform: [{ scale: pulse }] }}>
      <WaterChip water={left} onPress={onPress} />
    </Animated.View>
  );
}

/** Дүр + ярианы бөмбөлөг. */
export function AmarSays({ text, size = 96 }: { text: string; size?: number }) {
  return (
    <View style={s.row}>
      <MyAmar size={size} />
      <View style={s.bubbleWrap}>
        <View style={s.tail} />
        <View style={s.bubble}>
          <Text style={s.bubbleText}>{text}</Text>
        </View>
      </View>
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
    backgroundColor: colors.card,
  },
  chipText: { fontFamily: fonts.black, fontSize: font.md, color: colors.waterText },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bubbleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  tail: {
    width: 14,
    height: 14,
    backgroundColor: colors.card,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderColor: colors.border,
    transform: [{ rotate: '45deg' }],
    marginRight: -8,
    zIndex: 1,
  },
  bubble: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
  },
  bubbleText: { fontFamily: fonts.bold, fontSize: font.lg, color: colors.heading },
});
