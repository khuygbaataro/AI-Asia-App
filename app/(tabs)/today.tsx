// 03 Өнөөдөр: гарчгийн самбар, маскот, 3 алхмын зам; өргөн дэлгэцэнд баруун багана.
// Оноо хасахгүй, streak (дараалсан өдөр) харуулахгүй, алхмыг түгжихгүй.
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { PRIMARY_HOTLINE } from '../../_review/src/safety/hotlines';
import { MascotSays } from '../../src/components/Mascot';
import { GemChip } from '../../src/components/avatarUi';
import { callHotline, Card, DraftBadge, H2, P, StatChip, WeekDots } from '../../src/components/ui';
import { avatarText, ui } from '../../src/content';
import { earnToastKey } from '../../src/economy';
import type { EarnToastKey } from '../../src/economy/rules';
import { useAccount } from '../../src/state/account';
import { dayKey, STEP_ORDER, stepsOn, totalDays, weekProgress } from '../../src/psych/habit';
import type { StepKind } from '../../src/psych/habit';
import { plantStage } from '../../src/psych/plant';
import { activitiesOf, useApp } from '../../src/state/store';
import { colors, depth, font, fonts, layout, radius, space } from '../../src/theme';

/** Нэг дор хэд хэдэн шагнал ирвэл хамгийн томыг нь харуулна. */
const TOAST_PRIORITY: readonly EarnToastKey[] = ['milestone14', 'milestone7', 'milestone3', 'allThree', 'step'];

const STEP_ROUTES = { mood: '/mood', exercise: '/exercise', journal: '/journal' } as const;
const STEP_ICON: Record<StepKind, string> = { mood: '🙂', exercise: '🌬️', journal: '✏️' };
const OFFSETS = [-36, 40, -20];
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
      <View style={s.banner}>
        <View style={{ flex: 1, gap: space.xs }}>
          <Text style={s.kicker}>
            {t.bannerKicker} · {today.size}/3
          </Text>
          <Text style={s.bannerTitle}>{t.greeting}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/journal')}
          style={({ pressed }) => [s.bannerBtn, { borderBottomWidth: pressed ? 2 : depth.btn }]}
        >
          <Text style={s.bannerBtnText}>✏️ {t.bannerButton}</Text>
        </Pressable>
      </View>

      <MascotSays stage={plantStage(total)} text={greeting} size={88} />

      <View style={s.path}>
        {STEP_ORDER.map((kind, i) => {
          const done = today.has(kind);
          const isNext = kind === next;
          const look = done ? s.nodeDone : isNext ? s.nodeNext : s.nodeLater;
          return (
            <View key={kind} style={[s.nodeWrap, { transform: [{ translateX: OFFSETS[i] ?? 0 }] }]}>
              {isNext ? (
                <View style={s.startBubble}>
                  <Text style={s.startText}>{t.pathStart}</Text>
                </View>
              ) : null}
              <View style={isNext ? s.ring : null}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t.steps[i]}
                  testID={`step-${kind}`}
                  onPress={() => router.push(STEP_ROUTES[kind])}
                  style={({ pressed }) => [
                    s.node,
                    look,
                    { borderBottomWidth: pressed ? 2 : depth.btn + 3, transform: [{ translateY: pressed ? depth.btn : 0 }] },
                  ]}
                >
                  <Text style={[s.nodeIcon, !done && !isNext && s.nodeIconLater]}>{done ? '✓' : STEP_ICON[kind]}</Text>
                </Pressable>
              </View>
              <Text style={[s.nodeLabel, !isNext && s.nodeLabelQuiet]}>{t.steps[i]}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );

  const side = (
    <View style={[s.side, wide && s.sideWide]}>
      <View style={s.stats}>
        <StatChip icon="🌱" value={String(total)} label={t.chipTotal} color={colors.leafDark} />
        <StatChip icon="☀️" value={`${week.count}/7`} label={t.chipWeek} color={colors.sunDark} />
      </View>
      <Card>
        <H2>☀️ {t.weekTitle}</H2>
        <WeekDots done={week.done} todayIndex={week.todayIndex} labels={t.weekDays} />
        <P muted small>
          {t.rule}
        </P>
      </Card>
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

const NODE = 76;

const s = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, paddingBottom: space.xxl * 2 },
  columns: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', gap: space.xl },
  columnsWide: { maxWidth: layout.maxWidth + 380, flexDirection: 'row', alignItems: 'flex-start' },
  main: { flex: 1, gap: space.md },
  side: { gap: space.md },
  sideWide: { width: 340 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  toast: {
    backgroundColor: colors.sunSoft,
    borderWidth: 2,
    borderColor: colors.sun,
    borderRadius: radius.lg,
    padding: space.md,
    gap: space.xs,
  },
  toastText: { fontFamily: fonts.black, fontSize: font.md, color: colors.heading },
  toastLink: { minHeight: 36, justifyContent: 'center' },
  toastLinkText: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.primaryDark },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    borderBottomWidth: depth.btn + 1,
    borderBottomColor: colors.primaryDark,
    padding: space.lg,
  },
  kicker: {
    fontFamily: fonts.black,
    fontSize: font.sm,
    color: colors.onPrimaryMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  bannerTitle: { fontFamily: fonts.black, fontSize: font.lg, color: colors.onPrimary },
  bannerBtn: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.card,
    borderBottomColor: colors.borderDark,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
  },
  bannerBtnText: { fontFamily: fonts.black, color: colors.heading, textTransform: 'uppercase', fontSize: font.sm },
  stats: { flexDirection: 'row', gap: space.sm },
  path: { alignItems: 'center', gap: space.xl, paddingVertical: space.lg },
  nodeWrap: { alignItems: 'center', gap: space.sm },
  ring: { padding: 6, borderRadius: NODE, borderWidth: 4, borderColor: colors.primarySoft },
  node: { width: NODE, height: NODE, borderRadius: NODE / 2, alignItems: 'center', justifyContent: 'center' },
  nodeNext: { backgroundColor: colors.primary, borderBottomColor: colors.primaryDark },
  nodeDone: { backgroundColor: colors.sun, borderBottomColor: colors.sunDark },
  nodeLater: { backgroundColor: colors.dotOff, borderBottomColor: colors.borderDark },
  nodeIcon: { fontSize: 32, color: colors.onPrimary, fontFamily: fonts.black },
  nodeIconLater: { opacity: 0.55 },
  nodeLabel: { fontFamily: fonts.black, fontSize: font.md, color: colors.heading },
  nodeLabelQuiet: { color: colors.muted, fontFamily: fonts.bold },
  startBubble: {
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
  },
  startText: { fontFamily: fonts.black, color: colors.primary, fontSize: font.md, textTransform: 'uppercase' },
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
