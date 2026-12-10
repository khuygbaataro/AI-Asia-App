// Алхам дууссаны дараах дэлгэц. Магтаал биш: тогтмол байдлыг урамшуулна (safety-crisis §2.7).
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Plant } from '../src/components/Mascot';
import { Btn, Card, P, WeekDots } from '../src/components/ui';
import { ui } from '../src/content';
import { dayKey, STEP_ORDER, stepsOn, totalDays, weekProgress } from '../src/psych/habit';
import { plantStage } from '../src/psych/plant';
import { activitiesOf, useApp } from '../src/state/store';
import { colors, font, fonts, layout, space } from '../src/theme';

const STEP_ROUTES = { mood: '/mood', exercise: '/exercise', journal: '/journal' } as const;

export default function Celebrate() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const data = useApp((s) => s.data);
  const now = new Date();
  const activities = activitiesOf(data);
  const today = stepsOn(activities, dayKey(now));
  const week = weekProgress(activities, now);
  const total = totalDays(activities);
  const next = STEP_ORDER.find((k) => !today.has(k));
  const t = ui.celebrate;

  return (
    <View style={[s.wrap, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.lg }]}>
      <View style={s.inner}>
        <View style={s.hero}>
          <Plant stage={plantStage(total)} size={170} />
          <Text style={s.title}>{t.title}</Text>
          <Text style={s.count}>
            {today.size}/3 {t.stepsDone}
          </Text>
        </View>

        <Card tone="soft">
          <P>
            {t.weekLine}: {week.count}/7
          </P>
          <WeekDots done={week.done} todayIndex={week.todayIndex} labels={ui.today.weekDays} />
          <P muted small>
            {t.note}
          </P>
        </Card>

        <View style={{ gap: space.sm }}>
          {next ? <Btn label={t.next[next]} onPress={() => router.replace(STEP_ROUTES[next])} /> : null}
          <Btn kind={next ? 'secondary' : 'primary'} label={t.toToday} onPress={() => router.replace('/today')} />
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: space.lg },
  inner: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', justifyContent: 'space-between', gap: space.lg },
  hero: { alignItems: 'center', gap: space.sm, marginTop: space.xl },
  title: { fontFamily: fonts.black, fontSize: font.xxl, color: colors.heading, textAlign: 'center' },
  count: { fontFamily: fonts.black, fontSize: font.xl, color: colors.sunDark },
});
