import { scoreTest } from '../_review/src/psych/scoring';
import type { ExerciseSession, MoodEntry, TestRecord } from '../src/db/types';
import { exerciseImpact, lastDays, latestRecord, moodCounts, stressSeries, testSeries } from '../src/psych/growth';
import { dayKey } from '../src/psych/habit';
import { fill, test_ } from './helpers';

const at = (d: number, h = 12) => new Date(2026, 11, d, h, 0).toISOString();
const mood = (d: number, moodId: string, stress: number | null): MoodEntry => ({
  id: `m${d}${moodId}${stress}`,
  at: at(d),
  moodId,
  sleep: null,
  stress,
  note: '',
});
const session = (d: number, before: number | null, after: number | null, helped: boolean | null): ExerciseSession => ({
  id: `e${d}${before}${after}`,
  at: at(d),
  moodId: 'tugshij',
  moodEntryId: null,
  exerciseId: 'x',
  before,
  after,
  helped,
  completedAt: at(d),
});
function record(testId: string, d: number, v: number): TestRecord {
  const t = test_(testId);
  const answers = fill(t, v);
  return { id: `${testId}-${d}`, at: at(d), testId, answers, result: scoreTest(t, answers), risk: false };
}

describe('lastDays', () => {
  it('өнөөдрийг оролцуулсан n өдөр, хуучнаас шинэ рүү', () => {
    const keys = lastDays(new Date(2026, 11, 13, 12), 7);
    expect(keys).toHaveLength(7);
    expect(keys[6]).toBe(dayKey(new Date(2026, 11, 13, 12)));
    expect(keys[0]).toBe('2026-12-07');
  });
});

describe('stressSeries', () => {
  it('өдрийн дундаж, тэмдэглээгүй өдөр null', () => {
    const keys = lastDays(new Date(2026, 11, 13, 12), 3);
    const s = stressSeries([mood(12, 'taivan', 2), mood(12, 'taivan', 3), mood(13, 'taivan', null)], keys);
    expect(s.map((x) => x.value)).toEqual([null, 2.5, null]);
  });
});

describe('exerciseImpact', () => {
  const keys = lastDays(new Date(2026, 11, 13, 12), 7);
  it('өмнө/дараа дундаж ба өөрчлөлт', () => {
    const r = exerciseImpact([session(12, 4, 2, true), session(13, 3, 3, false), session(11, 2, 3, null)], keys);
    expect(r.rated).toBe(3);
    expect(r.avgBefore).toBe(3);
    expect(r.avgAfter).toBe(2.7);
    expect(r.lower).toBe(1);
    expect(r.same).toBe(1);
    expect(r.higher).toBe(1);
    expect(r.helpedYes).toBe(1);
  });
  it('үнэлгээгүй бол дундаж null, тоолол хэвээр', () => {
    const r = exerciseImpact([session(12, null, null, null)], keys);
    expect(r.rated).toBe(0);
    expect(r.avgChange).toBeNull();
    expect(r.completed).toBe(1);
  });
  it('хугацааны гаднах дасгалыг тооцохгүй', () => {
    expect(exerciseImpact([session(1, 4, 2, true)], keys).completed).toBe(0);
  });
});

describe('moodCounts', () => {
  it('олноор нь эрэмбэлнэ', () => {
    const keys = lastDays(new Date(2026, 11, 13, 12), 7);
    const c = moodCounts([mood(12, 'taivan', 1), mood(13, 'taivan', 1), mood(13, 'uur', 1)], keys);
    expect(c[0]).toEqual({ moodId: 'taivan', count: 2 });
  });
});

describe('testSeries', () => {
  it('GAD-7: нэг цуваа, хуучнаас шинэ рүү, дээд хязгаар 21', () => {
    const [s] = testSeries([record('gad7', 12, 2), record('gad7', 5, 1)], 'gad7');
    expect(s?.max).toBe(21);
    expect(s?.points.map((p) => p.value)).toEqual([7, 14]);
  });
  it('DASS-21: 3 дэд хэмжүүр', () => {
    expect(testSeries([record('dass21', 5, 1)], 'dass21').map((s) => s.key).sort()).toEqual([
      'gutral',
      'stress',
      'tugshuur',
    ]);
  });
  it('CBI: 2 хэсэг', () => {
    expect(testSeries([record('cbi', 5, 50)], 'cbi')).toHaveLength(2);
  });
  it('өөр тестийн мөрийг оруулахгүй, түүх хоосон бол []', () => {
    expect(testSeries([record('gad7', 5, 1)], 'rosenberg')).toEqual([]);
  });
  it('latestRecord сүүлийнхийг буцаана', () => {
    expect(latestRecord([record('gad7', 5, 1), record('gad7', 9, 2)], 'gad7')?.id).toBe('gad7-9');
  });
});
