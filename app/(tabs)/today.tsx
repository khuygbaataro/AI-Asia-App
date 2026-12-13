// 03 Өнөөдөр: гарчгийн самбар, маскот, 3 алхмын зам; өргөн дэлгэцэнд баруун багана.
// Оноо хасахгүй, streak (дараалсан өдөр) харуулахгүй, алхмыг түгжихгүй.
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { PatternBackdrop, Tagline } from '../../src/components/brand';
import { FadeIn } from '../../src/components/motion';

import { PRIMARY_HOTLINE } from '../../_review/src/safety/hotlines';
import { inQuietPeriod } from '../../src/ai/chatPrefs';
import { MascotSays } from '../../src/components/Mascot';
import { GemChip } from '../../src/components/avatarUi';
import { Btn, callHotline, DraftBadge, H2, P, ProgressBar, StatChip, WeekDots } from '../../src/components/ui';
import { avatarText, moods, ui } from '../../src/content';
import { earnToastKey } from '../../src/economy';
import type { EarnToastKey } from '../../src/economy/rules';
import { useAccount } from '../../src/state/account';
import { dayKey, STEP_ORDER, stepsOn, totalDays, weekProgress } from '../../src/psych/habit';
import type { StepKind } from '../../src/psych/habit';
import { plantStage } from '../../src/psych/plant';
import { activitiesOf, useApp } from '../../src/state/store';
import { colors, font, fonts, layout, moodTint, radius, space } from '../../src/theme';

/** Нэг дор хэд хэдэн шагнал ирвэл хамгийн томыг нь харуулна. */
const TOAST_PRIORITY: readonly EarnToastKey[] = ['milestone14', 'milestone7', 'milestone3', 'allThree', 'step'];

const STEP_ROUTES = { mood: '/mood', exercise: '/exercise', journal: '/journal' } as const;
const STEP_ICON: Record<StepKind, string> = { mood: '🙂', exercise: '🌬️', journal: '✏️' };
const WIDE = 1000;

export default function Today() {
  const router = useRouter();
  const wide = useWindowDimensions().width >= WIDE;
  const data = useApp((s) => s.data);
  const now = new Date();
  const activities = activitiesOf(data);
  const today = stepsOn(activities, dayKey(now));
  const week = weekProgress(activities, now);
  const total = totalDays(activities);
  const t = ui.today;
  const snapshot = useAccount((st) => st.snapshot);
  const celebrate = useAccount((st) => st.celebrate);
  const lastGains = useAccount((st) => st.lastGains);
  const clearGains = useAccount((st) => st.clearGains);
  const crisisAt = useAccount((st) => st.crisisAt);
  // Чат зөвхөн вэб дээр. Crisis-ийн дараах нам гүм үед оролтыг нуух (chat дэлгэц өөрөө ч хаалттай).
  const showChat = Platform.OS === 'web' && !inQuietPeriod(crisisAt, now.getTime());
  const gainKeys = lastGains.map((g) => earnToastKey(g));
  const toastKey = celebrate ? TOAST_PRIORITY.find((k) => gainKeys.includes(k)) ?? null : null;
  // Зөвхөн энэ дэлгэц нээлттэй байх үед тоолно (баяр хүргэлтийн дэлгэцийн ард алга болохгүй).
  useFocusEffect(
    useCallback(() => {
      if (lastGains.length === 0) return undefined;
      const timer = setTimeout(clearGains, 6000);
      return () => clearTimeout(timer);
    }, [lastGains, clearGains]),
  );
  const next = STEP_ORDER.find((k) => !today.has(k));
  const greeting = next
    ? ui.mascot.greetings[now.getDate() % ui.mascot.greetings.length] ?? t.greeting
    : ui.mascot.allDone;

  const hour = now.getHours();
  const hello = hour < 5 ? t.hello.night : hour < 12 ? t.hello.morning : hour < 18 ? t.hello.day : hour < 22 ? t.hello.evening : t.hello.night;
  const emoji: Record<string, string> = ui.mood.emoji;

  const main = (
    <View style={s.main}>
      <View style={s.topRow}>
        <DraftBadge />
        {snapshot ? <GemChip balance={snapshot.balance} onPress={() => router.push('/avatar')} /> : null}
      </View>
      {toastKey ? (
        <View style={s.toast} accessibilityRole="alert">
          <Text style={s.toastText}>{avatarText.earnToast[toastKey]}</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/avatar')} style={s.toastLink}>
            <Text style={s.toastLinkText}>{avatarText.onboarding.welcome.toShop}</Text>
          </Pressable>
        </View>
      ) : null}

      <FadeIn>
        <View style={s.hero}>
          <PatternBackdrop opacity={0.3} />
          <Text style={s.helloText}>{hello}</Text>
          <Tagline size={24} />
          <View style={{ marginTop: space.md }}>
            <MascotSays stage={plantStage(total)} text={greeting} size={84} />
          </View>
        </View>
      </FadeIn>

      <FadeIn delay={80}>
        <View style={s.card}>
          <H2>{t.checkinTitle}</H2>
          <P muted small>
            {t.checkinHint}
          </P>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.moodRow}>
            {moods.map((m) => (
              <Pressable
                key={m.id}
                accessibilityRole="button"
                accessibilityLabel={m.label}
                testID={`quick-${m.id}`}
                onPress={() => router.push(`/mood?pre=${m.id}`)}
                style={({ pressed }) => [s.moodChip, { backgroundColor: moodTint[m.id], opacity: pressed ? 0.8 : 1 }]}
              >
                <Text style={s.moodEmoji}>{emoji[m.id]}</Text>
                <Text style={s.moodLabel} numberOfLines={2}>
                  {m.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <Btn kind="secondary" label={t.checkinMore} onPress={() => router.push('/mood')} />
        </View>
      </FadeIn>

      <FadeIn delay={160}>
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
                style={({ pressed }) => [s.step, isNext && s.stepNext, done && s.stepDone, pressed && { opacity: 0.85 }]}
              >
                <View style={[s.stepIconWrap, done && s.stepIconDone, isNext && s.stepIconNext]}>
                  <Text style={s.stepIcon}>{done ? '✓' : STEP_ICON[kind]}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.stepTitle}>{t.steps[i]}</Text>
                  <Text style={s.stepHint}>{t.stepsHint[i]}</Text>
                </View>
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
      <FadeIn delay={240}>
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
      <FadeIn delay={320}>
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
            <Text style={s.chatTag}>{ui.chat.entryTag}</Text>
          </View>
          <P muted small>
            {ui.chat.entryText}
          </P>
          <Text style={s.link}>{ui.chat.entryLink} ›</Text>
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
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  toast: {
    backgroundColor: colors.sunSoft,
    borderWidth: 1.5,
    borderColor: colors.sun,
    borderRadius: radius.lg,
    padding: space.md,
    gap: space.xs,
  },
  toastText: { fontFamily: fonts.black, fontSize: font.md, color: colors.heading },
  toastLink: { minHeight: 44, justifyContent: 'center' },
  toastLinkText: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.primary },
  hero: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: space.lg,
    overflow: 'hidden',
  },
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
  chatTag: {
    fontFamily: fonts.bold,
    fontSize: 12,
    color: colors.skyDark,
    backgroundColor: colors.skySoft,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  progressText: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted },
  stats: { flexDirection: 'row', gap: space.sm },
  moodRow: { gap: space.sm, paddingVertical: space.xs },
  moodChip: {
    width: 84,
    minHeight: 92,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: space.sm,
  },
  moodEmoji: { fontSize: 30 },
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
