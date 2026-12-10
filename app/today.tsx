// 03 Өнөөдөр: 3 алхам, 7 хоногийн цэг, нийт өдөр. Оноо хасахгүй, streak харуулахгүй.
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Btn, Card, H2, P, Screen, WeekDots } from '../src/components/ui';
import { ui } from '../src/content';
import { dayKey, STEP_ORDER, stepsOn, totalDays, weekProgress } from '../src/psych/habit';
import { activitiesOf, useApp } from '../src/state/store';
import { colors, font, space } from '../src/theme';

const STEP_ROUTES = { mood: '/mood', exercise: '/exercise', journal: '/journal' } as const;

export default function Today() {
  const router = useRouter();
  const data = useApp((s) => s.data);
  const now = new Date();
  const activities = activitiesOf(data);
  const today = stepsOn(activities, dayKey(now));
  const week = weekProgress(activities, now);
  const total = totalDays(activities);
  const t = ui.today;

  return (
    <Screen title={t.greeting} draft>
      <Card>
        <H2>
          {t.stepsTitle} · {today.size}/3
        </H2>
        {STEP_ORDER.map((kind, i) => {
          const done = today.has(kind);
          return (
            <View key={kind} style={s.step}>
              <Text style={[s.stepMark, done && s.stepMarkDone]}>{done ? '✓' : String(i + 1)}</Text>
              <Text style={[s.stepText, done && s.stepTextDone]} onPress={() => router.push(STEP_ROUTES[kind])}>
                {t.steps[i]}
              </Text>
            </View>
          );
        })}
      </Card>

      <Card>
        <H2>
          {t.weekTitle} {week.count}/7 {t.daysSuffix}
        </H2>
        <WeekDots done={week.done} todayIndex={week.todayIndex} labels={t.weekDays} />
        <P muted small>
          {t.totalPrefix} {total} {t.daysSuffix} · {t.rule}
        </P>
      </Card>

      <Btn testID="go-mood" label={t.go.mood} onPress={() => router.push('/mood')} />
      <Btn kind="secondary" label={t.go.journal} onPress={() => router.push('/journal')} />
      <Btn kind="secondary" label={t.go.week} onPress={() => router.push('/week')} />
      <Btn kind="secondary" label={t.go.tests} onPress={() => router.push('/tests')} />
      <Btn kind="ghost" label={t.go.settings} onPress={() => router.push('/settings')} />
    </Screen>
  );
}

const s = StyleSheet.create({
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.xs },
  stepMark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    textAlign: 'center',
    lineHeight: 28,
    backgroundColor: colors.dotOff,
    color: colors.muted,
    fontWeight: '700',
    overflow: 'hidden',
  },
  stepMarkDone: { backgroundColor: colors.primary, color: colors.onPrimary },
  stepText: { fontSize: font.md, color: colors.primary, textDecorationLine: 'underline' },
  stepTextDone: { color: colors.muted, textDecorationLine: 'none' },
});
