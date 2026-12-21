// Үр дүнгийн дэлгэцийн дүрэм (оноо биш, харуулах): "Дунд ба түүнээс дээш түвшинд
// мэргэжилтэнтэй холбох товч" (psych-tests skill, 4-р хэсэг).

import type { TestResult } from '../../_review/src/psych/scoring/types';
import type { AppTest } from '../content';

/** Тест бүрийн "анхаарах" түвшин эхлэх шошго. Розенбергт бага өөрийн үнэлэмж анхаарах тал. */
const ATTENTION_FROM: Record<string, string> = {
  dass21: 'дунд',
  gad7: 'дунд зэрэг',
  cbi: 'дунд',
};

export function needsProfessionalHint(test: AppTest, result: TestResult): boolean {
  if (test.custom && result.kind === 'total') {
    const level = test.custom.levels[result.total.bandIndex]?.level;
    return level === 'mid' || level === 'high';
  }
  if (result.kind === 'dass') {
    const bandsBy = test.scoring.bands;
    if (Array.isArray(bandsBy)) return false;
    return Object.entries(result.subscales).some(([id, r]) => {
      const idx = (bandsBy[id] ?? []).findIndex((b) => b[2] === ATTENTION_FROM.dass21);
      return idx >= 0 && r.bandIndex >= idx;
    });
  }
  const bands = Array.isArray(test.scoring.bands) ? test.scoring.bands : [];
  if (test.id === 'rosenberg' && result.kind === 'total') return result.total.band === 'бага';
  const from = ATTENTION_FROM[test.id];
  if (!from) return false;
  const idx = bands.findIndex((b) => b[2] === from);
  if (idx < 0) return false;
  if (result.kind === 'total') return result.total.bandIndex >= idx;
  if (result.kind === 'sections') return Object.values(result.sections).some((s) => s.bandIndex >= idx);
  return false;
}
