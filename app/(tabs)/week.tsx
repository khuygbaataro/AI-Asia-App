// 06 Долоо хоногийн тойм: энгийн график, дундаж нойр, стресс, хийсэн өдөр.
import { StyleSheet, Text, View } from 'react-native';

import { Card, H2, P, Screen, StatChip } from '../../src/components/ui';
import { getMood, ui } from '../../src/content';
import { dayKey, weekProgress } from '../../src/psych/habit';
import { weekSummary } from '../../src/psych/week';
import { activitiesOf, useApp } from '../../src/state/store';
import { colors, font, fonts, moodTint, radius, space } from '../../src/theme';

const sleepHours: Record<string, number> = Object.fromEntries(ui.mood.sleepOptions.map((o) => [o.k, o.h]));
const emoji: Record<string, string> = ui.mood.emoji;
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
        <StatChip icon="☀️" value={`${progress.count}/7`} label={t.doneDays} color={colors.sunDark} />
        <StatChip icon="🌬️" value={String(exercisesDone)} label={t.exercises} color={colors.primary} />
      </View>
      <View style={s.stats}>
        <StatChip
          icon="🌙"
          value={summary.avgSleepHours === null ? dash : `${summary.avgSleepHours} ${t.hours}`}
          label={t.avgSleep}
          color={colors.skyDark}
        />
        <StatChip
          icon="💭"
          value={summary.avgStress === null ? dash : `${summary.avgStress}/5`}
          label={t.avgStress}
          color={colors.plumDark}
        />
      </View>

      <Card>
        <H2>{t.stressChart}</H2>
        {summary.entries === 0 ? <P muted>{t.empty}</P> : null}
        <View style={s.chart}>
          {summary.days.map((d, i) => (
            <View key={d.key} style={s.col}>
              <Text style={s.barValue}>{d.stress ?? ''}</Text>
              <View style={[s.bar, { height: d.stress ? (d.stress / 5) * BAR_MAX : 6 }, !d.stress && s.barEmpty]} />
              <Text style={s.dayLabel}>{ui.today.weekDays[i]}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <H2>{t.moodRow}</H2>
        {summary.days.map((d, i) => {
          const m = d.moodId ? getMood(d.moodId) : undefined;
          return (
            <View key={d.key} style={[s.moodRow, m ? { backgroundColor: moodTint[m.id] } : null]}>
              <Text style={s.moodDay}>{ui.today.weekDays[i]}</Text>
              <Text style={s.moodEmoji}>{m ? emoji[m.id] : '·'}</Text>
              <Text style={s.moodLabel}>{m?.label ?? dash}</Text>
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: 'row', gap: space.sm },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: BAR_MAX + 48 },
  col: { alignItems: 'center', flex: 1, gap: space.xs },
  bar: { width: 24, backgroundColor: colors.plum, borderRadius: radius.sm },
  barEmpty: { backgroundColor: colors.dotOff },
  barValue: { fontSize: font.sm, fontFamily: fonts.bold, color: colors.muted },
  dayLabel: { fontSize: font.sm, fontFamily: fonts.bold, color: colors.muted },
  moodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
  },
  moodDay: { width: 28, fontFamily: fonts.black, color: colors.muted, fontSize: font.sm },
  moodEmoji: { fontSize: 22, width: 28, textAlign: 'center', color: colors.muted },
  moodLabel: { fontFamily: fonts.bold, color: colors.text, fontSize: font.md },
});
