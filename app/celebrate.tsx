// Алхам дууссаны дараах дэлгэц. Магтаал биш: тогтмол байдлыг урамшуулна (safety-crisis §2.7).
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { moodDays, SIGNIN_AFTER_MOOD_DAYS } from '../src/account/signinPrompt';
import { MyAmar, WaterChip } from '../src/components/Amar';
import { FallingLeaves } from '../src/components/decor';
import { FadeIn, PopIn } from '../src/components/motion';
import { SignInSheet } from '../src/components/SignInSheet';
import { Btn, Card, HotlineCard, P, WeekDots } from '../src/components/ui';
import { amarText, ui } from '../src/content';
import { dayKey, STEP_ORDER, stepsOn, weekProgress } from '../src/psych/habit';
import { canCelebrate, useAccount } from '../src/state/account';
import { useWater } from '../src/state/amar';
import { activitiesOf, useApp } from '../src/state/store';
import { colors, font, fonts, layout, space } from '../src/theme';

const STEP_ROUTES = { mood: '/mood', exercise: '/exercise', journal: '/journal' } as const;

export default function Celebrate() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Дасгал 1–2 үнэлгээ авсан бол өөр дасгал, хүнтэй ярих сонголтыг зөөлөн санал болгоно.
  const low = useLocalSearchParams<{ low?: string }>().low === '1';
  const data = useApp((s) => s.data);
  const now = new Date();
  const activities = activitiesOf(data);
  const today = stepsOn(activities, dayKey(now));
  const week = weekProgress(activities, now);
  const next = STEP_ORDER.find((k) => !today.has(k));
  const t = ui.celebrate;
  const water = useWater().left;
  // Crisis-ийн дараах нам гүм үед баярласан дүр, урамшуулал харуулахгүй.
  const crisisAt = useAccount((s) => s.crisisAt);
  const calm = !canCelebrate(crisisAt, now.getTime());

  return (
    <View style={s.wrap}>
      <ScrollView
        style={s.wrap}
        contentContainerStyle={[s.grow, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.lg }]}
      >
        <View style={s.inner}>
          <View style={s.hero}>
            <PopIn>
              <MyAmar size={180} happy={!calm} />
            </PopIn>
            <Text style={s.title}>{t.title}</Text>
            <Text style={s.count}>
              {today.size}/3 {t.stepsDone}
            </Text>
            {calm ? null : <WaterChip water={water} />}
          </View>

          {low ? (
            <View style={{ gap: space.sm }}>
              <P>{t.lowText}</P>
              <HotlineCard />
              <Btn testID="celebrate-other" label={t.lowButton} onPress={() => router.replace('/exercise')} />
            </View>
          ) : null}

          <FadeIn delay={120}>
            <Card tone="soft">
              <P>
                {t.weekLine}: {week.count}/7
              </P>
              <WeekDots done={week.done} todayIndex={week.todayIndex} labels={ui.today.weekDays} />
              <P muted small>
                {t.note}
              </P>
            </Card>
          </FadeIn>

          <View style={{ gap: space.sm }}>
            {next && !low ? <Btn label={t.next[next]} onPress={() => router.replace(STEP_ROUTES[next])} /> : null}
            {!calm && water > 0 ? (
              <Btn testID="celebrate-water" kind="secondary" label={amarText.ui.toWater} onPress={() => router.replace('/avatar')} />
            ) : null}
            <Btn kind={next || low ? 'ghost' : 'primary'} label={t.toToday} onPress={() => router.replace('/today')} />
          </View>
        </View>
      </ScrollView>
      {calm || low ? null : <FallingLeaves />}
      {calm || low ? null : <SignInSheet at="mood" ready={moodDays(data.moods) >= SIGNIN_AFTER_MOOD_DAYS} />}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.bg },
  grow: { flexGrow: 1, paddingHorizontal: space.lg },
  inner: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', justifyContent: 'space-between', gap: space.lg },
  hero: { alignItems: 'center', gap: space.sm, marginTop: space.xl },
  title: { fontFamily: fonts.black, fontSize: font.xxl, color: colors.heading, textAlign: 'center' },
  count: { fontFamily: fonts.black, fontSize: font.xl, color: colors.sunDark },
});
