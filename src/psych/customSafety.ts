// Админ нэмсэн тестийн эрсдэлийн дүрэм. Түгжээтэй дүрмийг (scoring/safety.ts) орлохгүй, ЗӨВХӨН нэмнэ:
// анхны тестүүдийн хариу яг хэвээр.
import type { AppTest } from '../content';
import { assessSafety, isRiskyAnswer } from '../../_review/src/psych/scoring';
import type { Answers, Question, TestResult } from '../../_review/src/psych/scoring/types';
import type { SafetyAssessment } from '../../_review/src/psych/scoring/safety';

const customRisk = (test: AppTest, n: number, value: number | undefined) =>
  value !== undefined && (test.custom?.risky ?? []).some((r) => r.n === n && r.values.includes(value));

export function riskyAnswer(test: AppTest, q: Question, value: number): boolean {
  return isRiskyAnswer(test.id, q, value) || customRisk(test, q.number, value);
}

export function assessTest(test: AppTest, answers: Answers, result: TestResult): SafetyAssessment {
  const built = assessSafety(test, answers, result);
  const extra = answers.flatMap((v, i) => (customRisk(test, i + 1, v) ? [String(i + 1)] : []));
  const reasons = [...new Set([...built.reasons, ...extra])];
  return { risk: reasons.length > 0, reasons };
}
