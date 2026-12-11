// 08 Тестийн үр дүн: онош биш. Түвшин + сэтгэл зүйчийн тайлбар + хийж болох алхам.
// Эрсдэлтэй бол дэмжлэгийн карт хамгийн эхэнд. DASS-д "хүнд" гэх үг харуулахгүй (3 түвшин).
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { MascotSays, useMascotStage } from '../../src/components/Mascot';
import { Accordion, BulletList, Gauge, StepRow } from '../../src/components/ResultParts';
import { Btn, Card, DraftBadge, H1, H2, HotlineCard, P, Screen, SupportCard } from '../../src/components/ui';
import { getTest, resultsFile, ui } from '../../src/content';
import { needsProfessionalHint } from '../../src/psych/results';
import type { StepAction } from '../../src/psych/resultText';
import {
  compareLines,
  gaugesFor,
  howScoredTexts,
  pendingSections,
  stepsFor,
  topLevel,
} from '../../src/psych/resultText';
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

  const gauges = record ? gaugesFor(record.result) : [];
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
  const cbi = test.id === 'cbi' ? resultsFile.cbi.guide : null;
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
        </>
      ) : null}

      {cbi ? (
        <Accordion icon="🔋" title={t.guideCbiTitle} testID="cbi-guide">
          <P>{cbi.symptomsIntro}</P>
          <Text style={s.sub}>{cbi.symptomsTitle}</Text>
          {cbi.groups.map((g, i) => (
            <Accordion key={g.title} icon={GROUP_ICONS[i] ?? '•'} title={g.title} soft>
              <BulletList items={g.items} />
            </Accordion>
          ))}
          <Accordion icon="🌱" title={cbi.preventionTitle} soft>
            <P>{cbi.preventionIntro}</P>
            <BulletList items={cbi.prevention} />
          </Accordion>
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
      <Btn kind="ghost" label={t.otherTests} onPress={() => router.replace('/tests')} />
    </Screen>
  );
}

const s = StyleSheet.create({
  gaugeGap: { marginTop: space.lg },
  sub: { fontSize: font.md, fontFamily: fonts.bold, color: colors.heading, lineHeight: 22 },
});
