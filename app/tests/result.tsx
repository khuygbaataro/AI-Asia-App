// 08 Тестийн үр дүн: онош биш. DASS-21-д зөвхөн түвшний үг. Эрсдэлтэй бол дэмжлэгийн карт.
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Btn, Card, H2, HotlineCard, P, Screen, SupportCard } from '../../src/components/ui';
import { getTest, ui } from '../../src/content';
import { needsProfessionalHint } from '../../src/psych/results';
import { useApp } from '../../src/state/store';

export default function TestResultScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const record = useApp((s) => s.data.tests.find((r) => r.id === id));
  const test = record ? getTest(record.testId) : undefined;
  const t = ui.result;

  if (!record || !test) {
    return (
      <Screen title={t.title}>
        <Btn label={ui.common.back} onPress={() => router.replace('/tests')} />
      </Screen>
    );
  }

  const r = record.result;
  const hint = needsProfessionalHint(test, r);
  const labels: Record<string, string> = r.kind === 'dass' ? t.dassSubscales : t.cbiSections;

  return (
    <Screen title={test.name} draft>
      <P>{t.notDiagnosis}</P>
      {record.risk ? <SupportCard /> : null}

      <Card>
        {r.kind === 'dass'
          ? Object.entries(r.subscales).map(([key, v]) => (
              <P key={key}>
                {labels[key] ?? key}: {v.band}
              </P>
            ))
          : null}
        {r.kind === 'total' ? (
          <>
            <H2>
              {t.level}: {r.total.band}
            </H2>
            <P muted>
              {t.total}: {r.total.score}
            </P>
          </>
        ) : null}
        {r.kind === 'sections'
          ? Object.entries(r.sections).map(([key, v]) => (
              <P key={key}>
                {labels[key] ?? key}: {v.band} ({Math.round(v.score)}/100)
              </P>
            ))
          : null}
        <P muted small>
          {t.levelPlaceholder}
        </P>
      </Card>

      {hint && !record.risk ? (
        <>
          <P>{t.moderateHint}</P>
          <HotlineCard />
        </>
      ) : null}

      {test.id === 'dass21' ? (
        <P muted small>
          {ui.tests.dassLink}
        </P>
      ) : null}
      <Btn label={t.done} onPress={() => router.replace('/today')} />
    </Screen>
  );
}
