// Маскот: ваартай ургамал (манай өөрийн дүр). Нийт өдрөөр ургана, хэзээ ч хатахгүй.
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import { totalDays } from '../psych/habit';
import type { PlantStage } from '../psych/plant';
import { plantStage } from '../psych/plant';
import { activitiesOf, useApp } from '../state/store';
import { colors, font, fonts, radius, space } from '../theme';

export function Plant({ stage, size = 120 }: { stage: PlantStage; size?: number }) {
  const leaf = colors.leaf;
  const leafDark = colors.leafDark;
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      {/* иш, навч */}
      {stage >= 1 ? <Path d="M60 78 C60 66 60 58 60 48" stroke={leafDark} strokeWidth={5} strokeLinecap="round" /> : null}
      {stage === 0 ? (
        <>
          <Path d="M60 78 L60 66" stroke={leafDark} strokeWidth={4} strokeLinecap="round" />
          <Ellipse cx={53} cy={64} rx={7} ry={4} fill={leaf} />
          <Ellipse cx={67} cy={64} rx={7} ry={4} fill={leaf} />
        </>
      ) : null}
      {stage >= 1 ? <Path d="M60 60 C48 58 42 50 42 42 C52 42 60 48 60 60 Z" fill={leaf} /> : null}
      {stage >= 1 ? <Path d="M60 56 C72 54 78 46 78 38 C68 38 60 44 60 56 Z" fill={leaf} /> : null}
      {stage >= 2 ? <Path d="M60 70 C46 70 36 62 34 52 C46 50 58 58 60 70 Z" fill={leafDark} /> : null}
      {stage >= 2 ? <Path d="M60 68 C74 68 84 60 86 50 C74 48 62 56 60 68 Z" fill={leafDark} /> : null}
      {stage >= 3 ? <Path d="M60 48 C54 40 54 30 60 22 C66 30 66 40 60 48 Z" fill={leaf} /> : null}
      {stage >= 4 ? (
        <>
          <Circle cx={60} cy={22} r={9} fill={colors.sun} />
          <Circle cx={60} cy={22} r={4} fill={colors.pot} />
        </>
      ) : null}
      {/* ваар */}
      <Rect x={36} y={76} width={48} height={10} rx={4} fill={colors.potDark} />
      <Path d="M40 84 L80 84 L75 110 C74 113 72 114 69 114 L51 114 C48 114 46 113 45 110 Z" fill={colors.pot} />
      {/* нүүр */}
      <Circle cx={53} cy={96} r={2.6} fill={colors.heading} />
      <Circle cx={67} cy={96} r={2.6} fill={colors.heading} />
      <Path d="M55 102 Q60 106 65 102" stroke={colors.heading} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/** Одоогийн нийт өдрөөр маскотын шат. */
export function useMascotStage(): PlantStage {
  const data = useApp((s) => s.data);
  return plantStage(totalDays(activitiesOf(data)));
}

/** Маскот + ярианы бөмбөлөг. */
export function MascotSays({ stage, text, size = 96 }: { stage: PlantStage; text: string; size?: number }) {
  return (
    <View style={s.row}>
      <Plant stage={stage} size={size} />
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
