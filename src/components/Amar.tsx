// Amar дүр (brand book v1). Зураг src/amar/art.ts-ээс яг эхээрээ; энд зөвхөн хөдөлгөөн, байрлал.
// Хөдөлгөөн (brand book 7): idle ±6 px / 3.2 сек, шат ахихад 0.85 → 1.1 → 1 / 0.7 сек. «Хөдөлгөөн багасгах» үед огт хөдлөхгүй.
import { useEffect, useId, useMemo, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, SvgXml } from 'react-native-svg';

import { amarSvg, CANVAS, itemSvg } from '../amar/compose';
import type { ItemId, Worn } from '../amar/rules';
import { amarText } from '../content';
import { useAmar } from '../state/amar';
import { colors, font, fonts, radius, space } from '../theme';
import { fmt } from './avatarUi';
import { useReducedMotion } from './motion';

const native = Platform.OS !== 'web';
const IDLE_MS = 3200;
/** Brand book-ийн гол дэлгэцийн хэмжээ 200 px дээр ±6 px. Жижиг дүрд хувь тэнцүү багасна. */
const IDLE_PX_AT_200 = 6;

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
  const calm = reduced || Boolean(still);
  const [bob] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (calm) {
      bob.setValue(0);
      return undefined;
    }
    const half = { duration: IDLE_MS / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: native };
    const loop = Animated.loop(
      Animated.sequence([Animated.timing(bob, { toValue: 1, ...half }), Animated.timing(bob, { toValue: 0, ...half })]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob, calm]);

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
  const rise = -(IDLE_PX_AT_200 * size) / 200;
  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label ?? stageLabel(level)}
      style={{
        width: size,
        height,
        transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, rise] }) }, { scale: pop }],
      }}
    >
      <SvgXml xml={xml} width={size} height={height} />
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
      <SvgXml xml={xml} width={width} height={height} />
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
