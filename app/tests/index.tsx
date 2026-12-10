// 07 Өөрийгөө шалгах: DASS-21, GAD-7, CBI, Розенберг. PSS-10 нуугдсан.
import { useRouter } from 'expo-router';

import { Btn, Card, H2, P, Screen } from '../../src/components/ui';
import { enabledTests, getTest, ui } from '../../src/content';
import { questionsOf } from '../../_review/src/psych/scoring';
import { useApp } from '../../src/state/store';

export default function TestsList() {
  const router = useRouter();
  const history = useApp((s) => s.data.tests);
  const t = ui.tests;

  return (
    <Screen title={t.title} draft>
      <P muted>{t.intro}</P>
      {enabledTests().map((test) => (
        <Card key={test.id}>
          <H2>{test.name}</H2>
          <P muted small>
            {questionsOf(test).length} {t.questions}
            {test.period ? ` · ${test.period}` : ''}
          </P>
          <Btn testID={`test-${test.id}`} label={t.start} onPress={() => router.push(`/tests/${test.id}`)} />
        </Card>
      ))}
      <Card>
        <H2>{t.history}</H2>
        {history.length === 0 ? <P muted>{t.noHistory}</P> : null}
        {[...history].reverse().map((r) => (
          <Btn
            key={r.id}
            kind="ghost"
            label={`${new Date(r.at).toLocaleDateString()} · ${getTest(r.testId)?.name ?? r.testId}`}
            onPress={() => router.push(`/tests/result?id=${r.id}`)}
          />
        ))}
      </Card>
    </Screen>
  );
}
