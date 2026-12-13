// 06 Миний өсөлт: стрессийн хандлага, дасгалын өмнө/дараа, мэдрэмжүүд, тестийн түүх.
// Бүгд зөвхөн утсан дээрх өгөгдлөөс. Дүгнэлт, шийтгэл, онош байхгүй.
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { buildWeeklyPayload, fallbackWeekly, weeklyIfAllowed } from '../../src/ai/client';
import type { WeeklyPayload } from '../../src/ai/client';
import { aiAllowed, shouldAskAiConsent, useAiPref } from '../../src/ai/prefs';
import { AiBadge } from '../../src/components/AiBadge';
import { AiConsentCard } from '../../src/components/AiConsentCard';
import { BeforeAfter, LineChart, Sparkline } from '../../src/components/charts';
import { FadeIn } from '../../src/components/motion';
import { Plant } from '../../src/components/Mascot';
import { Btn, Card, H2, P, Screen, StatChip, WeekDots } from '../../src/components/ui';
import { enabledTests, getMood, ui } from '../../src/content';
import { exerciseImpact, lastDays, latestRecord, moodCounts, shortDate, stressSeries, testSeries } from '../../src/psych/growth';
import { dayKey, totalDays, weekProgress } from '../../src/psych/habit';
import { plantStage } from '../../src/psych/plant';
import { gaugesFor } from '../../src/psych/resultText';
import { useAccount } from '../../src/state/account';
import { activitiesOf, useApp } from '../../src/state/store';
import { colors, font, fonts, radius, space } from '../../src/theme';

const sleepHours: Record<string, number> = Object.fromEntries(ui.mood.sleepOptions.map((o) => [o.k, o.h]));
const emoji: Record<string, string> = ui.mood.emoji;

export default function Growth() {
  const router = useRouter();
  const data = useApp((s) => s.data);
  const [range, setRange] = useState<7 | 30>(7);
  const now = new Date();
  const t = ui.growth;
  const activities = activitiesOf(data);
  const total = totalDays(activities);
  const keys = lastDays(now, range);
  const progress = weekProgress(activities, now);

  const inRange = data.moods.filter((m) => keys.includes(dayKey(m.at)));
  const sleeps = inRange.map((m) => (m.sleep ? sleepHours[m.sleep] : undefined)).filter((h): h is number => h !== undefined);
  const stresses = inRange.map((m) => m.stress).filter((x): x is number => x !== null);
  const avg = (xs: number[]): number | null => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
  const doneInRange = new Set(activities.map((a) => dayKey(a.at)).filter((k) => keys.includes(k))).size;
  const impact = exerciseImpact(data.exercises, keys);
  const series = stressSeries(data.moods, keys);
  const counts = moodCounts(data.moods, keys).slice(0, 4);
  const dash = ui.week.noData;
  const dayLabel = (k: string): string => shortDate(`${k}T12:00:00`);
  const maxCount = counts[0]?.count ?? 1;
  const tests = enabledTests().filter((x) => data.tests.some((r) => r.testId === x.id));

  // Товч ажиглалт: зөвхөн нэгтгэсэн тоо (src/ai/client.ts). AI унтраалттай/ажиллахгүй бол дүрмийн өгүүлбэр.
  const aiPref = useAiPref((st) => st.pref);
  const crisisAt = useAccount((st) => st.crisisAt);
  // Зөвшөөрөөгүй эсвэл crisis-ийн дараах нам гүм үед: сүлжээ дуудахгүй, AI текст харуулахгүй.
  const aiEnabled = aiAllowed(aiPref, crisisAt, now.getTime());
  const askConsent = shouldAskAiConsent(aiPref, crisisAt, now.getTime());
  const weekly = buildWeeklyPayload(data, now, range, sleepHours);
  const weeklyKey = JSON.stringify(weekly);
  const [obs, setObs] = useState<{ key: string; text: string } | null>(null);
  useEffect(() => {
    const p = JSON.parse(weeklyKey) as WeeklyPayload;
    if (!aiEnabled || p.entries === 0) return;
    let alive = true;
    void weeklyIfAllowed(aiEnabled, p).then((text) => {
      if (alive && text) setObs({ key: weeklyKey, text });
    });
    return () => {
      alive = false;
    };
  }, [aiEnabled, weeklyKey]);
  const aiText = aiEnabled && obs?.key === weeklyKey ? obs.text : null;

  return (
    <Screen title={t.title} draft>
      <P muted>{t.subtitle}</P>

      <FadeIn>
        <View style={s.hero}>
          <Plant stage={plantStage(total)} size={92} />
          <View style={{ flex: 1, gap: space.xs }}>
            <Text style={s.heroTitle}>{t.plantTitle}</Text>
            <P>{total > 0 ? t.totalDays.replace('{n}', String(total)) : t.totalZero}</P>
          </View>
        </View>
      </FadeIn>

      <Card>
        <WeekDots done={progress.done} todayIndex={progress.todayIndex} labels={ui.today.weekDays} />
      </Card>

      <View style={s.seg} accessibilityRole="tablist">
        {([7, 30] as const).map((r) => (
          <Pressable
            key={r}
            accessibilityRole="tab"
            accessibilityState={{ selected: range === r }}
            testID={`range-${r}`}
            onPress={() => setRange(r)}
            style={[s.segItem, range === r && s.segOn]}
          >
            <Text style={[s.segText, range === r && s.segTextOn]}>{r === 7 ? t.range7 : t.range30}</Text>
          </Pressable>
        ))}
      </View>

      <View style={s.stats}>
        <StatChip icon="☀️" value={String(doneInRange)} label={t.doneDays} color={colors.primary} />
        <StatChip icon="🌬️" value={String(impact.completed)} label={t.exercises} color={colors.leafDark} />
      </View>
      <View style={s.stats}>
        <StatChip icon="🌙" value={avg(sleeps) === null ? dash : `${avg(sleeps)} ${t.hours}`} label={t.avgSleep} color={colors.skyDark} />
        <StatChip icon="💭" value={avg(stresses) === null ? dash : `${avg(stresses)}/5`} label={t.avgStress} color={colors.plumDark} />
      </View>

      <Card tone="soft">
        <H2>{ui.ai.weeklyTitle}</H2>
        {aiText ? (
          <>
            <AiBadge />
            <P>{aiText}</P>
            <P muted small>
              {ui.ai.weeklyNote}
            </P>
          </>
        ) : (
          <P>{fallbackWeekly(weekly, ui.ai)}</P>
        )}
        {askConsent && weekly.entries > 0 ? <AiConsentCard /> : null}
      </Card>

      <Card>
        <H2>{t.stressTitle}</H2>
        {stresses.length === 0 ? (
          <P muted>{t.stressEmpty}</P>
        ) : (
          <LineChart
            min={1}
            max={5}
            ticks={[1, 3, 5]}
            height={160}
            showLabels={range === 7 ? 'all' : 'ends'}
            points={series.map((d) => ({ value: d.value, label: dayLabel(d.key) }))}
            summary={`${t.stressTitle}: ${series.map((d) => d.value ?? dash).join(', ')}`}
          />
        )}
        <P muted small>
          {t.stressHint}
        </P>
      </Card>

      <Card>
        <H2>{t.impactTitle}</H2>
        {impact.rated === 0 || impact.avgBefore === null || impact.avgAfter === null ? (
          <P muted>{t.impactEmpty}</P>
        ) : (
          <>
            <BeforeAfter before={impact.avgBefore} after={impact.avgAfter} beforeLabel={t.impactBefore} afterLabel={t.impactAfter} />
            <P>
              {t.impactLine
                .replace('{n}', String(impact.rated))
                .replace('{b}', String(impact.avgBefore))
                .replace('{a}', String(impact.avgAfter))}
            </P>
            {impact.lower > 0 ? <P muted small>{t.impactLower.replace('{n}', String(impact.lower))}</P> : null}
          </>
        )}
        {impact.helpedYes > 0 ? <P muted small>{t.helped.replace('{n}', String(impact.helpedYes))}</P> : null}
        <P muted small>
          {t.impactNote}
        </P>
      </Card>

      <Card>
        <H2>{t.moodsTitle}</H2>
        {counts.length === 0 ? <P muted>{t.moodsEmpty}</P> : null}
        {counts.map((c) => {
          const m = getMood(c.moodId);
          return (
            <View key={c.moodId} style={s.moodRow}>
              <Text style={s.moodEmoji}>{emoji[c.moodId] ?? '·'}</Text>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={s.moodLabel}>{m?.label ?? c.moodId}</Text>
                <View style={s.track}>
                  <View style={[s.fill, { width: `${(c.count / maxCount) * 100}%`, backgroundColor: colors.peach }]} />
                </View>
              </View>
              <Text style={s.count}>{c.count}</Text>
            </View>
          );
        })}
        <P muted small>
          {inRange.length} {t.entries} · {t.private}
        </P>
      </Card>

      <Card>
        <H2>{t.testsTitle}</H2>
        {tests.length === 0 ? <P muted>{t.testsEmpty}</P> : null}
        {tests.map((test) => {
          const last = latestRecord(data.tests, test.id);
          const allSer = testSeries(data.tests, test.id);
          const ser = allSer[0];
          const single = allSer.length === 1;
          const g = last ? gaugesFor(last.result) : [];
          return (
            <Pressable
              key={test.id}
              accessibilityRole="button"
              testID={`growth-test-${test.id}`}
              onPress={() => last && router.push(`/tests/result?id=${last.id}`)}
              style={s.testRow}
            >
              <View style={{ flex: 1, flexShrink: 1, minWidth: 0 }}>
                <Text style={s.testName}>{test.name}</Text>
                <Text style={s.testMeta}>
                  {t.testTimes.replace('{n}', String(ser?.points.length ?? 0))}
                  {g.length === 1 && g[0] ? ` · ${g[0].levelLabel}` : ''}
                </Text>
              </View>
              {ser && single ? <Sparkline values={ser.points.map((p) => p.value)} max={ser.max} /> : null}
              <Text style={s.chev}>›</Text>
            </Pressable>
          );
        })}
        <Btn kind="secondary" label={t.testsOpen} onPress={() => router.push('/tests')} />
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.xl,
    padding: space.lg,
  },
  heroTitle: { fontFamily: fonts.black, fontSize: font.lg, color: colors.heading },
  seg: { flexDirection: 'row', backgroundColor: colors.dotOff, borderRadius: radius.pill, padding: 4 },
  segItem: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  segOn: { backgroundColor: colors.card },
  segText: { fontFamily: fonts.bold, fontSize: font.md, color: colors.muted },
  segTextOn: { color: colors.primary, fontFamily: fonts.black },
  stats: { flexDirection: 'row', gap: space.sm },
  moodRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  moodEmoji: { fontSize: 26, width: 34, textAlign: 'center' },
  moodLabel: { fontFamily: fonts.bold, fontSize: font.md, color: colors.text },
  track: { height: 12, borderRadius: 6, backgroundColor: colors.dotOff, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 6 },
  count: { width: 28, textAlign: 'right', fontFamily: fonts.black, fontSize: font.md, color: colors.heading },
  testRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingVertical: space.xs, borderBottomWidth: 1, borderBottomColor: colors.border },
  testName: { fontFamily: fonts.black, fontSize: font.md, color: colors.heading },
  testMeta: { fontFamily: fonts.body, fontSize: font.sm, color: colors.muted },
  chev: { fontFamily: fonts.black, fontSize: font.xl, color: colors.muted },
});
