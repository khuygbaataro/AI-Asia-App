// Зөвшөөрлийн тэмдэглэх нүд. Өгөгдмөлөөр үргэлж хоосон.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, font, fonts, radius, space } from '../theme';

export function Check({ label, value, onChange, testID, strong }: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  testID: string;
  /** «Бүгдийг» мөр: хүрээтэй, тод. */
  strong?: boolean;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      aria-checked={value}
      onPress={() => onChange(!value)}
      style={[s.check, strong && s.strong, strong && value && s.strongOn]}
    >
      <View style={[s.box, value && s.boxOn]}>{value ? <Text style={s.tick}>✓</Text> : null}</View>
      <Text style={[s.label, strong && s.labelStrong]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingVertical: space.sm, minHeight: 44 },
  strong: {
    alignItems: 'center',
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  strongOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  box: {
    width: 26,
    height: 26,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  boxOn: { backgroundColor: colors.primary },
  tick: { color: colors.onPrimary, fontWeight: '800' },
  label: { flex: 1, fontFamily: fonts.body, fontSize: font.md, color: colors.text, lineHeight: 22 },
  labelStrong: { fontFamily: fonts.black, fontSize: font.lg, color: colors.heading },
});
