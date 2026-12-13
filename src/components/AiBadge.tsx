// AI-ийн гаргасан бүх зүйлд харагдах тэмдэг: "AI" + "заавал биш" (CLAUDE.md §3, safety-crisis §2.5).
import { StyleSheet, Text, View } from 'react-native';

import { ui } from '../content';
import { colors, font, fonts, radius, space } from '../theme';

export function AiBadge({ label = true }: { label?: boolean }) {
  return (
    <View style={s.row} accessibilityLabel={ui.ai.label} testID="ai-badge">
      <View style={s.pill}>
        <Text style={s.pillText}>{ui.ai.badge}</Text>
      </View>
      {label ? <Text style={s.label}>{ui.ai.label}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  pill: {
    backgroundColor: colors.skyDark,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
  },
  pillText: { color: colors.onPrimary, fontFamily: fonts.black, fontSize: font.sm, letterSpacing: 0.5 },
  label: { color: colors.muted, fontFamily: fonts.bold, fontSize: font.sm },
});
