// Нэг асуулт = нэг дэлгэц. Эрсдэлтэй хариулт илэрвэл тэр даруй дэмжлэгийн карт + 1800-2000.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';

import { Btn, Card, H2, Label, P, Screen, SupportCard } from '../../src/components/ui';
import { getTest, ui } from '../../src/content';
import { newId } from '../../src/db';
import { assessSafety, isRiskyAnswer, questionsOf, scoreTest } from '../../_review/src/psych/scoring';
import { useApp } from '../../src/state/store';

export default function TestRun() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const addTest = useApp((s) => s.addTest);
  const test = id ? getTest(id) : undefined;
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | undefined)[]>([]);
  const [interrupted, setInterrupted] = useState(false);
  const submitting = useRef(false);
  const t = ui.tests;

  if (!test || !test.enabled) {
    return (
      <Screen title={t.title}>
        <Btn label={ui.common.back} onPress={() => router.replace('/tests')} />
      </Screen>
    );
  }

  const questions = questionsOf(test);
  const q = questions[index];

  const finish = async (final: (number | undefined)[]) => {
    const complete = final.filter((v): v is number => v !== undefined);
    if (complete.length !== questions.length || submitting.current) return;
    submitting.current = true;
    const result = scoreTest(test, complete);
    const safety = assessSafety(test, complete, result);
    const recordId = newId();
    await addTest({
      id: recordId,
      at: new Date().toISOString(),
      testId: test.id,
      answers: complete,
      result,
      risk: safety.risk,
    });
    router.replace(`/tests/result?id=${recordId}`);
  };

  const advance = (final: (number | undefined)[]) => {
    setInterrupted(false);
    if (index + 1 >= questions.length) void finish(final);
    else setIndex(index + 1);
  };

  if (!started) {
    return (
      <Screen title={test.name} draft>
        <P>{test.instruction}</P>
        {test.period ? <P muted>{test.period}</P> : null}
        <P muted small>
          {questions.length} {t.questions} · {ui.common.notDiagnosis}
        </P>
        {test.id === 'dass21' ? (
          <P muted small>
            {t.dassLink}
          </P>
        ) : null}
        <Btn testID="test-start" label={t.start} onPress={() => setStarted(true)} />
      </Screen>
    );
  }

  if (interrupted) {
    return (
      <Screen title={test.name}>
        <SupportCard onContinue={() => advance(answers)} />
      </Screen>
    );
  }

  if (!q) return null;
  const showSection = q.sectionTitle && (index === 0 || questions[index - 1]?.section !== q.section);

  return (
    <Screen title={test.name} draft>
      <P muted small>
        {index + 1}/{questions.length} {t.progress}
      </P>
      {showSection ? <Label>{q.sectionTitle}</Label> : null}
      <Card>
        <H2>{q.text}</H2>
      </Card>
      {test.options.map((o) => (
        <Btn
          key={o.v}
          testID={`option-${o.v}`}
          kind={answers[index] === o.v ? 'primary' : 'secondary'}
          label={o.t}
          onPress={() => {
            const next = [...answers];
            next[index] = o.v;
            setAnswers(next);
            if (isRiskyAnswer(test.id, q, o.v)) setInterrupted(true);
            else advance(next);
          }}
        />
      ))}
      {index > 0 ? <Btn kind="ghost" label={ui.common.prev} onPress={() => setIndex(index - 1)} /> : null}
    </Screen>
  );
}
