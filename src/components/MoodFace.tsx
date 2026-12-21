// Мэдрэмжийн зураг: emoji-ийн оронд манай Amar дүрийн 10 царай (src/amar/faces.ts).
import { useEffect, useId, useMemo, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { moodFaceSvg } from '../amar/faces';
import { faceOf } from '../content';
import type { Mood } from '../content';
import { colors, depth, font, fonts, moodTint, radius, space } from '../theme';
import { ArtSvg } from './ArtSvg';
import { FadeIn, useReducedMotion } from './motion';
import { pressEase } from './ui';

const native = Platform.OS !== 'web';

/** Чимэглэл: нэр нь хажууд нь бичигдсэн байдаг тул дэлгэц уншигчаас нууна. */
export function MoodFace({ id, size = 72 }: { id: string; size?: number }) {
  const uid = `mf${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const face = faceOf(id);
  const xml = useMemo(() => moodFaceSvg(face, uid), [face, uid]);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <ArtSvg xml={xml} width={size} height={size} />
    </View>
  );
}

export function MoodTile({
  mood,
  selected,
  dimmed,
  order = 0,
  onPress,
}: {
  mood: Mood;
  selected: boolean;
  dimmed: boolean;
  /** Хэд дэх нь: нэг нэгээрээ ар араасаа гарч ирнэ. */
  order?: number;
  onPress: () => void;
}) {
  const reduced = useReducedMotion();
  const [hop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!selected || reduced) return undefined;
    const ease = { easing: Easing.inOut(Easing.quad), useNativeDriver: native };
    const anim = Animated.sequence([
      Animated.timing(hop, { toValue: 1, duration: 150, ...ease }),
      Animated.timing(hop, { toValue: 0, duration: 170, ...ease }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [selected, reduced, hop]);
  return (
    <FadeIn delay={Math.min(order, 7) * 30} style={s.cell}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected }}
        testID={`mood-${mood.id}`}
        onPress={onPress}
        style={({ pressed }) => [
          s.tile,
          pressEase,
          { backgroundColor: moodTint[faceOf(mood.id)] },
          selected && s.on,
          dimmed && { opacity: 0.45 },
          { borderBottomWidth: pressed ? 2 : depth.tile + 2, transform: [{ translateY: pressed ? depth.tile : 0 }] },
        ]}
      >
        <Animated.View
          style={{
            transform: [
              { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) },
              { scale: hop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
            ],
          }}
        >
          <MoodFace id={mood.id} size={96} />
        </Animated.View>
        <Text style={s.label}>{mood.label}</Text>
      </Pressable>
    </FadeIn>
  );
}

const s = StyleSheet.create({
  cell: { flexGrow: 1, flexBasis: '45%' },
  tile: {
    flexGrow: 1,
    alignItems: 'center',
    gap: space.xs,
    paddingTop: space.sm,
    paddingBottom: space.md,
    paddingHorizontal: space.sm,
    borderRadius: radius.xl,
    borderWidth: 2,
    borderColor: colors.border,
    borderBottomColor: colors.borderDark,
  },
  on: { borderColor: colors.primary, borderBottomColor: colors.primaryDark },
  label: { fontFamily: fonts.bold, fontSize: font.md, lineHeight: 21, color: colors.heading, textAlign: 'center' },
});
