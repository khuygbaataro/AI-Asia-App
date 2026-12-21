// Нэг асуулт = нэг дэлгэц. Хариулт дармагц дараагийн асуулт руу шууд шилжинэ. Эрсдэлтэй хариулт илэрвэл тэр даруй дэмжлэгийн карт + 1800-2000.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { SlideIn } from '../../src/components/motion';
import { Btn, Card, H1, H2, Label, LessonScreen, P, Screen, SupportCard, Tile } from '../../src/components/ui';
import { getTest, ui } from '../../src/content';
import { newId } from '../../src/db';
import { answerNumber } from '../../src/psych/display';
import { questionsOf, scoreTest } from '../../_review/src/psych/scoring';
import { assessTest, riskyAnswer } from '../../src/psych/customSafety';
import { signalCrisisIf } from '../../src/state/crisisSignal';
import { useApp } from '../../src/state/store';
import { space } from '../../src/theme';

/** Сонголт тодорч харагдах хугацаа, дараа нь шилжинэ. */
const GO_MS = 160;

export default function TestRun() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const addTest = useApp((s) => s.addTest);
  // Эхэлсэн хувилбараараа дуусна: дундуур нь админ шинэ хувилбар нийтэлсэн ч асуулт, хариулт зөрөхгүй.
  const [test] = useState(() => (id ? getTest(id) : undefined));
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | undefined)[]>([]);
  const [interrupted, setInterrupted] = useState(false);
  const [back, setBack] = useState(false);
  const submitting = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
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
    const safety = assessTest(test, complete, result);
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

  const advance = (all: (number | undefined)[]) => {
    setInterrupted(false);
    setBack(false);
    if (index + 1 >= questions.length) void finish(all);
    else setIndex(index + 1);
  };

  const choose = (v: number) => {
    // Шилжиж байх зуур дахин дарсныг тооцохгүй.
    if (!q || timer.current) return;
    const next = [...answers];
    next[index] = v;
    setAnswers(next);
    if (riskyAnswer(test, q, v)) {
      signalCrisisIf(true);
      setInterrupted(true);
      return;
    }
    timer.current = setTimeout(() => {
      timer.current = null;
      advance(next);
    }, GO_MS);
  };

  if (!started) {
    return (
      <LessonScreen
        progress={0}
        onClose={close}
        footer={<Btn testID="test-start" label={t.start} onPress={() => setStarted(true)} />}
      >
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
        <SupportCard onContinue={() => advance(answers)} />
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
        index > 0 ? (
          <Btn
            testID="test-prev"
            kind="ghost"
            label={ui.common.prev}
            onPress={() => {
              if (timer.current) return;
              setBack(true);
              setIndex(index - 1);
            }}
          />
        ) : undefined
      }
    >
      <P muted small>
        {t.questionOf.replace('{n}', String(index + 1)).replace('{total}', String(questions.length))}
      </P>
      <SlideIn key={index} back={back} style={{ gap: space.md }}>
        {showSection ? <Label>{q.sectionTitle}</Label> : null}
        <H2>{q.text}</H2>
        {test.options.map((o) => (
          <Tile
            key={o.v}
            testID={`option-${o.v}`}
            number={answerNumber(test.id, o.v)}
            label={o.t}
            selected={selected === o.v}
            onPress={() => choose(o.v)}
          />
        ))}
      </SlideIn>
    </LessonScreen>
  );
}
