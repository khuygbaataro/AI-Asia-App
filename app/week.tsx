// 06 Долоо хоногийн тойм: энгийн график, дундаж нойр, стресс, хийсэн өдөр.
import { StyleSheet, Text, View } from 'react-native';

import { Card, H2, P, Screen } from '../src/components/ui';
import { getMood, ui } from '../src/content';
import { dayKey, weekProgress } from '../src/psych/habit';
import { weekSummary } from '../src/psych/week';
import { activitiesOf, useApp } from '../src/state/store';
import { colors, font, radius, space } from '../src/theme';

const sleepHours: Record<string, number> = Object.fromEntries(ui.mood.sleepOptions.map((o) => [o.k, o.h]));
const BAR_MAX = 120;

export default function Week() {
  const data = useApp((s) => s.data);
  const now = new Date();
  const summary = weekSummary(data.moods, now, sleepHours);
  const progress = weekProgress(activitiesOf(data), now);
  const exercisesDone = data.exercises.filter(
    (e) => e.completedAt !== null && progress.keys.includes(dayKey(e.completedAt)),
  ).length;
  const t = ui.week;
  const dash = t.noData;

  return (
    <Screen title={t.title} draft>
      <View style={s.stats}>
        <Stat label={t.doneDays} value={`${progress.count}/7`} />
        <Stat label={t.avgSleep} value={summary.avgSleepHours === null ? dash : `${summary.avgSleepHours} ${t.hours}`} />
        <Stat label={t.avgStress} value={summary.avgStress === null ? dash : `${summary.avgStress}/5`} />
        <Stat label={t.exercises} value={String(exercisesDone)} />
      </View>

      <Card>
        <H2>{t.stressChart}</H2>
        {summary.entries === 0 ? <P muted>{t.empty}</P> : null}
        <View style={s.chart}>
          {summary.days.map((d, i) => (
            <View key={d.key} style={s.col}>
              <Text style={s.barValue}>{d.stress ?? ''}</Text>
              <View style={[s.bar, { height: d.stress ? (d.stress / 5) * BAR_MAX : 4 }, !d.stress && s.barEmpty]} />
              <Text style={s.dayLabel}>{ui.today.weekDays[i]}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <H2>{t.moodRow}</H2>
        {summary.days.map((d, i) => (
          <P key={d.key}>
            {ui.today.weekDays[i]}: {d.moodId ? getMood(d.moodId)?.label ?? dash : dash}
          </P>
        ))}
      </Card>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  stat: {
    flexGrow: 1,
    flexBasis: 120,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.md,
  },
  statValue: { fontSize: font.xl, fontWeight: '700', color: colors.text },
  statLabel: { fontSize: font.sm, color: colors.muted },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: BAR_MAX + 48 },
  col: { alignItems: 'center', flex: 1, gap: space.xs },
  bar: { width: 22, backgroundColor: colors.primary, borderRadius: radius.sm },
  barEmpty: { backgroundColor: colors.dotOff },
  barValue: { fontSize: font.sm, color: colors.muted },
  dayLabel: { fontSize: font.sm, color: colors.muted },
});
