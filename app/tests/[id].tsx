// Нэг асуулт = нэг дэлгэц (хичээл маягаар). Эрсдэлтэй хариулт илэрвэл тэр даруй дэмжлэгийн карт + 1800-2000.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';

import { FadeIn } from '../../src/components/motion';
import { Btn, Card, DraftBadge, H1, H2, Label, LessonScreen, P, Screen, SupportCard, Tile } from '../../src/components/ui';
import { getTest, ui } from '../../src/content';
import { newId } from '../../src/db';
import { answerNumber } from '../../src/psych/display';
import { assessSafety, isRiskyAnswer, questionsOf, scoreTest } from '../../_review/src/psych/scoring';
import { signalCrisisIf } from '../../src/state/crisisSignal';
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
  const close = () => router.replace('/tests');

  if (!test || !test.enabled) {
    return (
      <Screen title={t.title}>
        <Btn label={ui.common.back} onPress={close} />
      </Screen>
    );
  }

  const questions = questionsOf(test);
  const q = questions[index];
  const selected = answers[index];

  const finish = async (final: (number | undefined)[]) => {
    const complete = final.filter((v): v is number => v !== undefined);
    if (complete.length !== questions.length || submitting.current) return;
    submitting.current = true;
    const result = scoreTest(test, complete);
    const safety = assessSafety(test, complete, result);
    signalCrisisIf(safety.risk);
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

  const advance = () => {
    setInterrupted(false);
    if (index + 1 >= questions.length) void finish(answers);
    else setIndex(index + 1);
  };

  if (!started) {
    return (
      <LessonScreen
        progress={0}
        onClose={close}
        footer={<Btn testID="test-start" label={t.start} onPress={() => setStarted(true)} />}
      >
        <DraftBadge />
        <H1>{test.name}</H1>
        <Card tone="soft">
          <P>{test.instruction}</P>
          {test.period ? <P muted>🗓 {test.period}</P> : null}
          <P muted small>
            {questions.length} {t.questions} · {t.minutes.replace('{n}', String(Math.ceil(questions.length / 4)))} · {ui.common.notDiagnosis}
          </P>
          <P muted small>
            {t.startHint}
          </P>
          <P muted small>
            🔒 {t.localOnly}
          </P>
          {test.id === 'dass21' ? (
            <P muted small>
              {t.dassLink}
            </P>
          ) : null}
        </Card>
      </LessonScreen>
    );
  }

  if (interrupted) {
    return (
      <LessonScreen progress={index / questions.length} onClose={close}>
        <SupportCard onContinue={advance} />
      </LessonScreen>
    );
  }

  if (!q) return null;
  const showSection = q.sectionTitle && (index === 0 || questions[index - 1]?.section !== q.section);

  return (
    <LessonScreen
      progress={index / questions.length}
      onClose={close}
      footer={
        <>
          <Btn
            testID="test-next"
            label={t.next}
            disabled={selected === undefined}
            onPress={() => {
              if (selected === undefined) return;
              if (isRiskyAnswer(test.id, q, selected)) {
                signalCrisisIf(true);
                setInterrupted(true);
              } else advance();
            }}
          />
          {index > 0 ? <Btn kind="ghost" label={ui.common.prev} onPress={() => setIndex(index - 1)} /> : null}
        </>
      }
    >
      <P muted small>
        {t.questionOf.replace('{n}', String(index + 1)).replace('{total}', String(questions.length))}
      </P>
      {showSection ? <Label>{q.sectionTitle}</Label> : null}
      <FadeIn key={index}>
        <H2>{q.text}</H2>
      </FadeIn>
      {test.options.map((o) => (
        <Tile
          key={o.v}
          testID={`option-${o.v}`}
          number={answerNumber(test.id, o.v)}
          label={o.t}
          selected={selected === o.v}
          onPress={() => {
            const next = [...answers];
            next[index] = o.v;
            setAnswers(next);
          }}
        />
      ))}
    </LessonScreen>
  );
}
