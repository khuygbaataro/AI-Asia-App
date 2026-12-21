// 07 Өөрийгөө шалгах: DASS-21, GAD-7, CBI, Розенберг. PSS-10 нуугдсан.
// Тест бүр: хурдан эхлэх, сүүлийн үр дүн, цаг хугацааны график (зөвхөн утсан дээрх түүх).
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { questionsOf } from '../../_review/src/psych/scoring';
import { LineChart, Sparkline } from '../../src/components/charts';
import { FadeIn } from '../../src/components/motion';
import { Card, H2, P, Screen } from '../../src/components/ui';
import { enabledTests, getTest, ui } from '../../src/content';
import { useContentVersion } from '../../src/content/live';
import { latestRecord, shortDate, testSeries, TEST_MAX } from '../../src/psych/growth';
import { gaugesFor } from '../../src/psych/resultText';
import { useApp } from '../../src/state/store';
import { colors, font, fonts, radius, space } from '../../src/theme';

const ACCENT: Record<string, { bg: string; edge: string; icon: string }> = {
  dass21: { bg: colors.skySoft, edge: colors.sky, icon: '🌦️' },
  gad7: { bg: colors.plumSoft, edge: colors.plum, icon: '🌀' },
  cbi: { bg: colors.sunSoft, edge: colors.sun, icon: '🔋' },
  rosenberg: { bg: colors.primarySoft, edge: colors.primary, icon: '🪞' },
};

export default function TestsList() {
  useContentVersion();
  const router = useRouter();
  const history = useApp((s) => s.data.tests);
  const t = ui.tests;
  const tests = enabledTests();
  const withHistory = tests.filter((x) => history.some((r) => r.testId === x.id));

  return (
    <Screen title={t.title}>
      <P muted>{t.intro}</P>
      {tests.map((test, idx) => {
        const a = ACCENT[test.id] ?? { bg: colors.surface, edge: colors.border, icon: '📝' };
        const n = questionsOf(test).length;
        const last = latestRecord(history, test.id);
        const times = history.filter((r) => r.testId === test.id).length;
        const allSeries = testSeries(history, test.id);
        // Олон дэд хэмжүүртэй тест (DASS-21)-д нэг шугам төөрөгдүүлэх тул зөвхөн нэг цуваатай тестэд.
        const first = allSeries.length === 1 ? allSeries[0] : undefined;
        const gauges = last ? gaugesFor(last.result) : [];
        return (
          <FadeIn key={test.id} delay={idx * 45}>
            <Pressable
              accessibilityRole="button"
              testID={`test-${test.id}`}
              onPress={() => router.push(`/tests/${test.id}`)}
              style={({ pressed }) => [s.testCard, { backgroundColor: a.bg, borderColor: a.edge, opacity: pressed ? 0.88 : 1 }]}
            >
              <View style={s.row}>
                <Text style={s.icon}>{a.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{test.name}</Text>
                  <Text style={s.meta}>
                    {n} {t.questions} · {t.minutes.replace('{n}', String(Math.ceil(n / 4)))}
                    {test.period ? ` · ${test.period}` : ''}
                  </Text>
                </View>
                <Text style={s.chev}>›</Text>
              </View>
              <View style={s.status}>
                <View style={{ flex: 1 }}>
                  <Text style={s.statusText}>
                    {last ? t.lastTime.replace('{date}', shortDate(last.at)) : t.never}
                    {times > 0 ? ` · ${t.timesDone.replace('{n}', String(times))}` : ''}
                  </Text>
                  {gauges.length === 1 && gauges[0] ? <Text style={s.level}>{gauges[0].levelLabel}</Text> : null}
                </View>
                {first && first.points.length > 1 ? (
                  <Sparkline values={first.points.map((p) => p.value)} max={first.max} />
                ) : null}
              </View>
            </Pressable>
          </FadeIn>
        );
      })}

      <View style={s.sectionHead}>
        <H2>{t.myResults}</H2>
      </View>
      {withHistory.length === 0 ? (
        <Card>
          <P muted>{t.noHistory}</P>
        </Card>
      ) : null}
      {withHistory.map((test) => {
        const series = testSeries(history, test.id);
        const last = latestRecord(history, test.id);
        const gauges = last ? gaugesFor(last.result) : [];
        const count = series[0]?.points.length ?? 0;
        return (
          <Card key={test.id}>
            <Pressable
              accessibilityRole="button"
              testID={`result-${test.id}`}
              onPress={() => last && router.push(`/tests/result?id=${last.id}`)}
              style={s.chartHead}
            >
              <H2>{test.name}</H2>
              <Text style={s.link}>{t.seeResult} ›</Text>
            </Pressable>
            {series.map((ser) => {
              const g = gauges.find((x) => x.key === ser.key);
              return (
                <View key={ser.key} style={{ gap: space.xs }}>
                  {g?.title ? <Text style={s.seriesTitle}>{g.title}</Text> : null}
                  {count > 1 ? (
                    <LineChart
                      min={ser.min}
                      max={ser.max}
                      ticks={[ser.min, Math.round((ser.min + ser.max) / 2), ser.max]}
                      points={ser.points.map((p) => ({ value: p.value, label: shortDate(new Date(p.at).toISOString()) }))}
                      summary={`${test.name}${g?.title ? ` ${g.title}` : ''}: ${ser.points.map((p) => p.value).join(', ')} / ${TEST_MAX[test.id] ?? ser.max}`}
                    />
                  ) : (
                    <Text style={s.single}>
                      {g?.levelLabel} · {g?.scoreText}
                    </Text>
                  )}
                </View>
              );
            })}
            <P muted small>
              {count > 1 ? t.trendNote : t.trendOne}
            </P>
          </Card>
        );
      })}

      {history.length > 0 ? (
        <Card>
          <H2>{t.history}</H2>
          {[...history]
            .sort((x, y) => (x.at < y.at ? 1 : -1))
            .map((r) => (
              <Pressable
                key={r.id}
                accessibilityRole="button"
                onPress={() => router.push(`/tests/result?id=${r.id}`)}
                style={s.histRow}
              >
                <Text style={s.histDate}>{shortDate(r.at)}</Text>
                <Text style={s.histName}>{getTest(r.testId)?.name ?? r.testId}</Text>
                <Text style={s.chev}>›</Text>
              </Pressable>
            ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  testCard: { borderWidth: 1.5, borderRadius: radius.xl, padding: space.lg, gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: { fontSize: 34 },
  name: { fontFamily: fonts.black, fontSize: font.lg, color: colors.heading },
  meta: { fontFamily: fonts.body, fontSize: font.sm, color: colors.muted, marginTop: 2 },
  chev: { fontFamily: fonts.black, fontSize: font.xl, color: colors.muted },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: space.sm,
    minHeight: 40,
  },
  statusText: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.text },
  level: { fontFamily: fonts.black, fontSize: font.md, color: colors.primary },
  sectionHead: { marginTop: space.md },
  chartHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: space.sm },
  link: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.primary },
  seriesTitle: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted },
  single: { fontFamily: fonts.black, fontSize: font.md, color: colors.heading },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  histDate: { width: 48, fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted },
  histName: { flex: 1, fontFamily: fonts.bold, fontSize: font.md, color: colors.heading },
});
