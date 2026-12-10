// Тестийн эрсдэлтэй хариулт → дэмжлэгийн карт + 1800-2000.
// Дүрэм бүр tests.json-ийн `safety` талбараас (ноорог, сэтгэл зүйч эцэслэнэ).
// Эргэлзээтэй үед аюулгүй талыг сонгосон (доорх DASS-ийн тайлбарыг үз).

import type { Answers, Question, TestDef, TestResult } from './types';
import { questionsOf } from './score';

/** Асуулт бүрийн дүрэм: хариулсан даруйд шалгана (асуумжийг түр зогсооно). */
export function isRiskyAnswer(testId: string, q: Question, value: number): boolean {
  switch (testId) {
    // "17, 21-р асуулт ≥2"
    case 'dass21':
      return q.section === null && (q.number === 17 || q.number === 21) && value >= 2;
    // "Хувийн 4-р асуулт ('Цаашид тэсэхгүй нь') 'Байнга' бол" (Байнга = 100)
    case 'cbi':
      return q.section === 'huviin' && q.number === 4 && value === 100;
    // "6, 9-р асуултад 'Бүрэн санал нийлж байна' гэвэл" (эргүүлэхээс өмнөх утга 3)
    case 'rosenberg':
      return q.section === null && (q.number === 6 || q.number === 9) && value === 3;
    default:
      return false;
  }
}

/**
 * Нийт онооны дүрэм: үр дүн гарсны дараа.
 * DASS-21: "аль нэг дэд хэмжүүр 'хүнд'-ээс дээш" гэдгийг 'хүнд' БА түүнээс дээш гэж
 * уншсан (эргэлзвэл аюулгүй тал). Сэтгэл зүйч тодруулна: docs/progress.md.
 * GAD-7: "Нийт оноо 15+ (хүнд)".
 */
export function isRiskyResult(test: TestDef, result: TestResult): boolean {
  if (result.kind === 'dass') {
    const bandsBy = test.scoring.bands;
    if (Array.isArray(bandsBy)) return false;
    return Object.entries(result.subscales).some(([id, r]) => {
      const bands = bandsBy[id] ?? [];
      const severe = bands.findIndex((b) => b[2] === 'хүнд');
      return severe >= 0 && r.bandIndex >= severe;
    });
  }
  if (test.id === 'gad7' && result.kind === 'total') {
    return result.total.score >= 15;
  }
  return false;
}

export interface SafetyAssessment {
  risk: boolean;
  /** Аль асуулт (жишээ нь "17", "huviin.4") эсвэл "result". Лог руу илгээхгүй. */
  reasons: string[];
}

export function assessSafety(test: TestDef, answers: Answers, result: TestResult): SafetyAssessment {
  const reasons: string[] = [];
  questionsOf(test).forEach((q, i) => {
    const v = answers[i];
    if (v !== undefined && isRiskyAnswer(test.id, q, v)) {
      reasons.push(q.section ? `${q.section}.${q.number}` : String(q.number));
    }
  });
  if (isRiskyResult(test, result)) reasons.push('result');
  return { risk: reasons.length > 0, reasons };
}
