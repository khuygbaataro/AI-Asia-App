// 07 Өөрийгөө шалгах: DASS-21, GAD-7, CBI, Розенберг. PSS-10 нуугдсан.
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Btn, Card, H2, P, Screen } from '../../src/components/ui';
import { enabledTests, getTest, ui } from '../../src/content';
import { questionsOf } from '../../_review/src/psych/scoring';
import { useApp } from '../../src/state/store';
import { colors, depth, font, fonts, radius, space } from '../../src/theme';

const ACCENT: Record<string, { bg: string; edge: string; icon: string }> = {
  dass21: { bg: colors.skySoft, edge: colors.sky, icon: '🌦️' },
  gad7: { bg: colors.plumSoft, edge: colors.plum, icon: '🌀' },
  cbi: { bg: colors.sunSoft, edge: colors.sun, icon: '🔋' },
  rosenberg: { bg: colors.primarySoft, edge: colors.primary, icon: '🪞' },
};

export default function TestsList() {
  const router = useRouter();
  const history = useApp((s) => s.data.tests);
  const t = ui.tests;

  return (
    <Screen title={t.title} draft>
      <P muted>{t.intro}</P>
      {enabledTests().map((test) => {
        const a = ACCENT[test.id] ?? { bg: colors.surface, edge: colors.border, icon: '📝' };
        return (
          <Pressable
            key={test.id}
            accessibilityRole="button"
            testID={`test-${test.id}`}
            onPress={() => router.push(`/tests/${test.id}`)}
            style={({ pressed }) => [
              s.testCard,
              { backgroundColor: a.bg, borderColor: a.edge, borderBottomWidth: pressed ? 2 : depth.btn + 2 },
            ]}
          >
            <Text style={s.icon}>{a.icon}</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{test.name}</Text>
              <Text style={s.meta}>
                {questionsOf(test).length} {t.questions}
                {test.period ? ` · ${test.period}` : ''}
              </Text>
            </View>
            <Text style={s.chev}>›</Text>
          </Pressable>
        );
      })}
      <Card>
        <H2>{t.history}</H2>
        {history.length === 0 ? <P muted>{t.noHistory}</P> : null}
        {[...history].reverse().map((r) => (
          <Btn
            key={r.id}
            kind="ghost"
            label={`${new Date(r.at).toLocaleDateString()} · ${getTest(r.testId)?.name ?? r.testId}`}
            onPress={() => router.push(`/tests/result?id=${r.id}`)}
          />
        ))}
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  testCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderWidth: 2,
    borderRadius: radius.xl,
    padding: space.lg,
  },
  icon: { fontSize: 34 },
  name: { fontFamily: fonts.black, fontSize: font.md, color: colors.heading },
  meta: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.muted, marginTop: 2 },
  chev: { fontFamily: fonts.black, fontSize: font.xxl, color: colors.muted },
});
