// 03 Өнөөдөр: гарчгийн самбар, маскот, 3 алхмын зам; өргөн дэлгэцэнд баруун багана.
// Оноо хасахгүй, streak (дараалсан өдөр) харуулахгүй, алхмыг түгжихгүй.
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Tagline } from '../../src/components/brand';
import { Sprig } from '../../src/components/decor';
import { FadeIn, PopIn } from '../../src/components/motion';

import { PRIMARY_HOTLINE } from '../../_review/src/safety/hotlines';
import { inQuietPeriod } from '../../src/ai/chatPrefs';
import { WATER_FOR_STEP } from '../../src/amar/rules';
import { AmarSays, WaterChip, WaterDrop } from '../../src/components/Amar';
import { fmt } from '../../src/components/avatarUi';
import { MoodFace } from '../../src/components/MoodFace';
import { Btn, callHotline, H2, P, pressEase, ProgressBar, StatChip, WeekDots } from '../../src/components/ui';
import { amarText, moods, ui } from '../../src/content';
import { canCelebrate, useAccount } from '../../src/state/account';
import { dayKey, STEP_ORDER, stepsOn, totalDays, weekProgress } from '../../src/psych/habit';
import type { StepKind } from '../../src/psych/habit';
import { exerciseRoute, newMoodEntry } from '../../src/screens/flows';
import { useWater } from '../../src/state/amar';
import { activitiesOf, useApp } from '../../src/state/store';
import { colors, font, fonts, layout, moodTint, radius, space } from '../../src/theme';

const STEP_ROUTES = { mood: '/mood', exercise: '/exercise', journal: '/journal' } as const;
const STEP_ICON: Record<StepKind, string> = { mood: '🙂', exercise: '🌬️', journal: '✏️' };
const WIDE = 1000;
/** Нээгдсэний дараа сул үед урьдчилж бэлдэх табууд: анх дарахад хүлээлгүй гарна. */
const NEXT_TABS = ['/avatar', '/week', '/tests', '/settings'] as const;
const PREPARE_AFTER_MS = 900;
const PREPARE_GAP_MS = 250;

export default function Today() {
  const router = useRouter();
  useEffect(() => {
    const timers = NEXT_TABS.map((href, i) => setTimeout(() => router.prefetch(href), PREPARE_AFTER_MS + i * PREPARE_GAP_MS));
    return () => timers.forEach(clearTimeout);
  }, [router]);
  const wide = useWindowDimensions().width >= WIDE;
  const data = useApp((s) => s.data);
  const now = new Date();
  const activities = activitiesOf(data);
  const today = stepsOn(activities, dayKey(now));
  const week = weekProgress(activities, now);
  const total = totalDays(activities);
  const t = ui.today;
  const water = useWater().left;
  const crisisAt = useAccount((st) => st.crisisAt);
  // Чат зөвхөн вэб дээр. Crisis-ийн дараах нам гүм үед оролтыг нуух (chat дэлгэц өөрөө ч хаалттай).
  const showChat = Platform.OS === 'web' && !inQuietPeriod(crisisAt, now.getTime());
  // Crisis-ийн дараах нам гүм үед урамшууллын самбар харуулахгүй.
  const showWater = water > 0 && canCelebrate(crisisAt, now.getTime());
  const next = STEP_ORDER.find((k) => !today.has(k));
  const greeting = next
    ? ui.mascot.greetings[now.getDate() % ui.mascot.greetings.length] ?? t.greeting
    : ui.mascot.allDone;

  const hour = now.getHours();
  const hello = hour < 5 ? t.hello.night : hour < 12 ? t.hello.morning : hour < 18 ? t.hello.day : hour < 22 ? t.hello.evening : t.hello.night;
  const addMood = useApp((s) => s.addMood);
  const starting = useRef(false);

  // Царай сонгомогц хадгалаад шууд дасгал руу (өөр асуулт асуухгүй).
  const quickMood = async (moodId: string) => {
    if (starting.current) return;
    starting.current = true;
    try {
      const entry = newMoodEntry(moodId);
      await addMood(entry);
      router.push(exerciseRoute(moodId, entry.id));
    } finally {
      starting.current = false;
    }
  };

  const main = (
    <View style={s.main}>
      <View style={s.topRow}>
        <WaterChip water={water} onPress={() => router.push('/avatar')} />
      </View>
      <FadeIn>
        <View style={s.hero}>
          <Sprig size={wide ? 92 : 58} style={s.heroSprig} />
          <Text style={s.helloText}>{hello}</Text>
          <Tagline size={24} />
          <View style={{ marginTop: space.md }}>
            <AmarSays text={greeting} size={104} />
          </View>
          {showWater ? (
            <Pressable testID="today-water" accessibilityRole="button" onPress={() => router.push('/avatar')} style={s.waterRow}>
              <WaterDrop size={22} />
              <Text style={s.waterText}>{fmt(amarText.ui.toWaterHint, { n: water })}</Text>
              <Text style={s.link}>{amarText.ui.toWater} ›</Text>
            </Pressable>
          ) : null}
        </View>
      </FadeIn>

      <FadeIn delay={50}>
        <View style={s.card}>
          <H2>{t.checkinTitle}</H2>
          <P muted small>
            {t.checkinHint}
          </P>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.moodRow}>
            {moods.map((m, i) => (
              <FadeIn key={m.id} delay={60 + Math.min(i, 5) * 35}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={m.label}
                  testID={`quick-${m.id}`}
                  onPress={() => void quickMood(m.id)}
                  style={({ pressed }) => [s.moodChip, pressEase, { backgroundColor: moodTint[m.id], transform: [{ scale: pressed ? 0.94 : 1 }] }]}
                >
                  <MoodFace id={m.id} size={64} />
                  <Text style={s.moodLabel} numberOfLines={2}>
                    {m.label}
                  </Text>
                </Pressable>
              </FadeIn>
            ))}
          </ScrollView>
          <Btn kind="secondary" label={t.checkinMore} onPress={() => router.push('/mood')} />
        </View>
      </FadeIn>

      <FadeIn delay={100}>
        <View style={s.card}>
          <View style={s.cardHead}>
            <H2>{t.stepsTitle}</H2>
            <Text style={s.progressText}>{t.stepProgress.replace('{n}', String(today.size))}</Text>
          </View>
          <ProgressBar value={today.size / 3} />
          {STEP_ORDER.map((kind, i) => {
            const done = today.has(kind);
            const isNext = kind === next;
            return (
              <Pressable
                key={kind}
                accessibilityRole="button"
                accessibilityLabel={`${t.steps[i]}${done ? `, ${t.stepDone}` : ''}`}
                testID={`step-${kind}`}
                onPress={() => router.push(STEP_ROUTES[kind])}
                style={({ pressed }) => [s.step, pressEase, isNext && s.stepNext, done && s.stepDone, pressed && { opacity: 0.85 }]}
              >
                <View style={[s.stepIconWrap, done && s.stepIconDone, isNext && s.stepIconNext]}>
                  {done ? (
                    <PopIn>
                      <Text style={s.stepIcon}>✓</Text>
                    </PopIn>
                  ) : (
                    <Text style={s.stepIcon}>{STEP_ICON[kind]}</Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.stepTitle}>{t.steps[i]}</Text>
                  <Text style={s.stepHint}>{t.stepsHint[i]}</Text>
                </View>
                {done ? null : (
                  <View style={s.stepWater}>
                    <WaterDrop size={14} />
                    <Text style={s.stepWaterText}>+{WATER_FOR_STEP[kind]}</Text>
                  </View>
                )}
                <Text style={[s.stepTag, isNext && s.stepTagNext]}>{done ? t.stepDone : isNext ? t.pathStart : '›'}</Text>
              </Pressable>
            );
          })}
          <P muted small>
            {t.rule}
          </P>
        </View>
      </FadeIn>
    </View>
  );

  const side = (
    <View style={[s.side, wide && s.sideWide]}>
      <FadeIn delay={150}>
        <Pressable accessibilityRole="button" testID="today-growth" onPress={() => router.push('/week')} style={s.card}>
          <View style={s.cardHead}>
            <H2>{t.growthTitle}</H2>
            <Text style={s.link}>{t.growthLink} ›</Text>
          </View>
          <WeekDots done={week.done} todayIndex={week.todayIndex} labels={t.weekDays} />
          <View style={s.stats}>
            <StatChip icon="🌱" value={String(total)} label={t.chipTotal} color={colors.leafDark} />
            <StatChip icon="☀️" value={`${week.count}/7`} label={t.chipWeek} color={colors.primary} />
          </View>
          <P muted small>
            {total > 0 ? t.growthLine.replace('{n}', String(total)) : t.growthLineZero}
          </P>
        </Pressable>
      </FadeIn>
      <FadeIn delay={200}>
        <Pressable accessibilityRole="button" testID="today-tests" onPress={() => router.push('/tests')} style={s.card}>
          <View style={s.cardHead}>
            <H2>{t.testsTitle}</H2>
            <Text style={s.link}>{t.testsLink} ›</Text>
          </View>
          <P muted small>
            {t.testsText}
          </P>
        </Pressable>
      </FadeIn>
      {showChat ? (
        <Pressable accessibilityRole="button" testID="today-chat" onPress={() => router.push('/chat')} style={s.card}>
          <View style={s.cardHead}>
            <H2>{ui.chat.entryTitle}</H2>
            <Text style={s.link}>{ui.chat.entryLink} ›</Text>
          </View>
          <P muted small>
            {ui.chat.entryText}
          </P>
        </Pressable>
      ) : null}
      <Pressable accessibilityRole="button" testID="today-orgs" onPress={() => router.push('/organizations')} style={s.card}>
        <View style={s.cardHead}>
          <H2>{ui.organizations.homeTitle}</H2>
          <Text style={s.link}>{ui.organizations.homeLink} ›</Text>
        </View>
        <P muted small>
          {ui.organizations.homeText}
        </P>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={callHotline} style={s.sos}>
        <Text style={s.sosTitle}>🆘 {t.emergencyCardTitle}</Text>
        <Text style={s.sosText}>
          <Text style={s.sosNumber}>{PRIMARY_HOTLINE.display}</Text> · {ui.hotline.title} · {ui.hotline.subtitle}
        </Text>
      </Pressable>
      <P muted small>
        {ui.welcome.notice}
      </P>
    </View>
  );

  return (
    <ScrollView style={s.scroll} contentContainerStyle={s.content}>
      <View style={[s.columns, wide && s.columnsWide]}>
        {main}
        {side}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, paddingBottom: space.xxl * 2 },
  columns: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', gap: space.lg },
  columnsWide: { maxWidth: layout.maxWidth + 380, flexDirection: 'row', alignItems: 'flex-start' },
  main: { flex: 1, gap: space.lg },
  side: { gap: space.lg },
  sideWide: { width: 340 },
  topRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  waterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 44,
    marginTop: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.waterSoft,
  },
  waterText: { flexGrow: 1, fontFamily: fonts.bold, fontSize: font.sm, color: colors.waterText },
  stepWater: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  stepWaterText: { fontFamily: fonts.bold, fontSize: 12, color: colors.waterText },
  hero: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: space.lg,
    overflow: 'hidden',
  },
  heroSprig: { position: 'absolute', top: 4, right: 4 },
  helloText: { fontFamily: fonts.black, fontSize: font.xxl, color: colors.heading, lineHeight: 40 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: space.lg,
    gap: space.md,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  link: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.primary },
  progressText: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted },
  stats: { flexDirection: 'row', gap: space.sm },
  moodRow: { gap: space.sm, paddingVertical: space.xs },
  moodChip: {
    width: 92,
    minHeight: 112,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: space.sm,
  },
  moodLabel: { fontFamily: fonts.bold, fontSize: 12, color: colors.heading, textAlign: 'center' },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 68,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: space.md,
  },
  stepNext: { backgroundColor: colors.primarySoft, borderColor: colors.primary, borderWidth: 2 },
  stepDone: { backgroundColor: colors.card },
  stepIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.dotOff,
  },
  stepIconNext: { backgroundColor: colors.card },
  stepIconDone: { backgroundColor: colors.sun },
  stepIcon: { fontSize: 22, color: colors.heading, fontFamily: fonts.black },
  stepTitle: { fontFamily: fonts.black, fontSize: font.md, color: colors.heading },
  stepHint: { fontFamily: fonts.body, fontSize: font.sm, color: colors.muted },
  stepTag: { fontFamily: fonts.black, fontSize: font.sm, color: colors.muted },
  stepTagNext: { color: colors.primary },
  sos: {
    backgroundColor: colors.emergencySoft,
    borderWidth: 2,
    borderColor: colors.emergency,
    borderRadius: radius.xl,
    padding: space.lg,
    gap: space.xs,
  },
  sosTitle: { fontFamily: fonts.black, fontSize: font.md, color: colors.emergencyDark },
  sosText: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.text },
  sosNumber: { fontFamily: fonts.black, color: colors.emergency },
});
