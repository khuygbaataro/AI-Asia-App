// 08 Тестийн үр дүн: онош биш. Түвшин + сэтгэл зүйчийн тайлбар + хийж болох алхам.
// Эрсдэлтэй бол дэмжлэгийн карт хамгийн эхэнд. DASS-д "хүнд" гэх үг харуулахгүй (3 түвшин).
import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { LineChart } from '../../src/components/charts';
import { MascotSays, useMascotStage } from '../../src/components/Mascot';
import { Accordion, BulletList, Gauge, StepRow } from '../../src/components/ResultParts';
import { Btn, Card, DraftBadge, H1, H2, HotlineCard, P, Screen, SupportCard } from '../../src/components/ui';
import { getTest, ui } from '../../src/content';
import { shortDate, testSeries } from '../../src/psych/growth';
import { needsProfessionalHint } from '../../src/psych/results';
import type { StepAction } from '../../src/psych/resultText';
import {
  compareLines,
  gaugesFor,
  guideFor,
  guideSections,
  howScoredTexts,
  pendingSections,
  stepsFor,
  topLevel,
} from '../../src/psych/resultText';
import { signalCrisisIf } from '../../src/state/crisisSignal';
import { useApp } from '../../src/state/store';
import { colors, font, fonts, space } from '../../src/theme';

const GROUP_ICONS = ['💪', '🧠', '🧭'] as const;

function stepIcon(a: StepAction): string {
  if (a.kind === 'exercise') return '🌬️';
  if (a.kind === 'journal') return '📝';
  return '🌤️';
}

export default function TestResultScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tests = useApp((s) => s.data.tests);
  const stage = useMascotStage();
  const record = tests.find((r) => r.id === id);
  const test = record ? getTest(record.testId) : undefined;
  const t = ui.result;
  const risky = record?.risk === true;
  // Эрсдэлтэй үр дүн харагдвал crisis гэж тэмдэглэнэ (AI, гялбаа түр унтарна).
  useEffect(() => {
    signalCrisisIf(risky);
  }, [risky, id]);

  const gauges = record ? gaugesFor(record.result) : [];
  const series = record ? testSeries(tests, record.testId) : [];
  const prev = record
    ? tests
        .filter((r) => r.testId === record.testId && r.at < record.at)
        .sort((x, y) => (x.at < y.at ? 1 : -1))[0]
    : undefined;
  const prevLines = prev ? compareLines(gaugesFor(prev.result), gauges) : [];

  if (!record || !test) {
    return (
      <Screen title={t.title}>
        <Btn label={ui.common.back} onPress={() => router.replace('/tests')} />
      </Screen>
    );
  }

  const hint = needsProfessionalHint(test, record.result);
  const steps = stepsFor(test.id, topLevel(gauges));
  const pending = pendingSections(test.id);
  const how = howScoredTexts(test.id);
  const guide = guideFor(test.id);
  const sections = guideSections(test.id);
  const stepLabel = (a: StepAction): string => {
    if (a.kind === 'exercise') return t.actions[a.labelKey];
    return a.kind === 'journal' ? t.actions.journal : t.actions.mood;
  };
  const runStep = (a: StepAction) => {
    if (a.kind === 'exercise') router.push(`/exercise?moodId=${a.moodId}`);
    else router.push(a.kind === 'journal' ? '/journal' : '/mood');
  };

  return (
    <Screen>
      {record.risk ? <SupportCard /> : null}

      <DraftBadge />
      {record.risk ? null : <MascotSays stage={stage} text={t.mascotSays} size={88} />}
      <H1>{test.name}</H1>
      <P muted small>
        {ui.common.notDiagnosis}
      </P>

      <Card>
        {gauges.map((g, i) => (
          <View key={g.key} style={i > 0 ? s.gaugeGap : undefined}>
            <Gauge view={g} />
          </View>
        ))}
        {prevLines.map((l) => (
          <P key={l} muted small>
            {l}
          </P>
        ))}
      </Card>

      <Card>
        <H2>{t.trendTitle}</H2>
        {series.length > 0 && (series[0]?.points.length ?? 0) > 1 ? (
          series.map((ser) => {
            const g = gauges.find((x) => x.key === ser.key);
            return (
              <View key={ser.key} style={{ gap: space.xs }}>
                {g?.title ? <Text style={s.sub}>{g.title}</Text> : null}
                <LineChart
                  min={ser.min}
                  max={ser.max}
                  ticks={[ser.min, Math.round((ser.min + ser.max) / 2), ser.max]}
                  points={ser.points.map((p) => ({ value: p.value, label: shortDate(new Date(p.at).toISOString()) }))}
                  summary={`${test.name}${g?.title ? ` ${g.title}` : ''}: ${ser.points.map((p) => p.value).join(', ')}`}
                />
              </View>
            );
          })
        ) : (
          <P muted>{t.firstResult}</P>
        )}
        <P muted small>
          {t.trendNote}
        </P>
      </Card>

      <Card tone="soft">
        <H2>{t.meaningTitle}</H2>
        {gauges.map((g) => (
          <View key={g.key} style={{ gap: space.xs }}>
            {gauges.length > 1 && g.title ? <Text style={s.sub}>{g.title}</Text> : null}
            <P>{g.text}</P>
          </View>
        ))}
      </Card>

      <Card>
        <H2>{t.stepsTitle}</H2>
        <P muted small>
          {t.stepsIntro}
        </P>
        {steps.map((a) => (
          <StepRow key={stepLabel(a)} icon={stepIcon(a)} label={stepLabel(a)} onPress={() => runStep(a)} />
        ))}
      </Card>

      {hint && !record.risk ? (
        <>
          <H2>{t.proTitle}</H2>
          <P>{t.moderateHint}</P>
          <HotlineCard />
          <Btn testID="result-orgs" kind="secondary" label={ui.organizations.resultLink} onPress={() => router.push('/organizations')} />
        </>
      ) : null}

      {guide && sections.length > 0 ? (
        <Accordion icon={guide.icon} title={guide.title} testID={`${test.id}-guide`}>
          {/* Ганц хэсэгтэй бол давхар хавтангүй, бичвэрийг шууд харуулна. */}
          {sections.length === 1 && sections[0]?.text ? <P>{sections[0].text}</P> : null}
          {(sections.length === 1 && sections[0]?.text ? [] : sections).map((sec) => (
            <Accordion key={sec.title} title={sec.title} soft>
              {sec.author === 'agent-draft' ? <Text style={s.draftLabel}>{t.agentDraftLabel}</Text> : null}
              {sec.text ? <P>{sec.text}</P> : null}
              {sec.items ? <BulletList items={sec.items} /> : null}
              {sec.groups?.map((g, i) => (
                <Accordion key={g.title} icon={GROUP_ICONS[i] ?? '•'} title={g.title} soft>
                  <BulletList items={g.items} />
                </Accordion>
              ))}
            </Accordion>
          ))}
        </Accordion>
      ) : null}

      {pending.length > 0 ? (
        <Card tone="soft">
          <Text style={s.sub}>✍️ {t.pendingTitle}</Text>
          <BulletList items={pending} />
        </Card>
      ) : null}

      {how.length > 0 ? (
        <Accordion title={t.howTitle} soft>
          <P small muted>
            {t.howFixed}
          </P>
          {how.map((h) => (
            <P key={h} small muted>
              {h}
            </P>
          ))}
        </Accordion>
      ) : null}

      <Btn testID="result-done" label={t.finish} onPress={() => router.replace('/today')} />
      <Btn kind="secondary" testID="result-growth" label={t.toGrowth} onPress={() => router.replace('/week')} />
      <Btn kind="ghost" label={t.otherTests} onPress={() => router.replace('/tests')} />
    </Screen>
  );
}

const s = StyleSheet.create({
  gaugeGap: { marginTop: space.lg },
  draftLabel: { fontSize: font.sm, fontFamily: fonts.bold, color: colors.muted },
  sub: { fontSize: font.md, fontFamily: fonts.bold, color: colors.heading, lineHeight: 22 },
});
