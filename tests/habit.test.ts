import {
  dayKey,
  doneDays,
  stepsOn,
  totalDays,
  weekKeys,
  weekProgress,
} from '../src/psych/habit';
import type { Activity } from '../src/psych/habit';
import { weekSummary } from '../src/psych/week';
import { activitiesOf } from '../src/state/store';
import { emptyData } from '../src/db/types';

// Орон нутгийн цаг: new Date(жил, сар-1, өдөр, цаг, минут)
const at = (d: number, h = 12, m = 0, month = 12) => new Date(2026, month - 1, d, h, m).toISOString();
const act = (kind: Activity['kind'], d: number, h = 12, m = 0): Activity => ({ kind, at: at(d, h, m) });

describe('04:00-ийн өдрийн хил', () => {
  it.each([
    [10, 0, 0, '2026-12-09'],
    [10, 3, 59, '2026-12-09'],
    [10, 4, 0, '2026-12-10'],
    [10, 23, 59, '2026-12-10'],
    [1, 2, 0, '2026-11-30'],
  ])('12/%i %i:%i → %s', (d, h, m, key) => {
    expect(dayKey(new Date(2026, 11, d, h, m))).toBe(key);
  });
  it('оны хил', () => {
    expect(dayKey(new Date(2027, 0, 1, 3, 0))).toBe('2026-12-31');
  });
});

describe('7 хоног: Даваа–Ням', () => {
  it('2026-12-10 (Пүрэв)', () => {
    expect(weekKeys('2026-12-10')).toEqual([
      '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13',
    ]);
  });
  it('Ням гараг өмнөх Даваанаас', () => {
    expect(weekKeys('2026-12-13')[0]).toBe('2026-12-07');
  });
  it('Даваа гараг шинэ долоо хоног', () => {
    expect(weekKeys('2026-12-14')[0]).toBe('2026-12-14');
    expect(weekKeys('2026-12-14')[6]).toBe('2026-12-20');
  });
});

describe('3 алхмаас 1 = өдөр тоологдоно', () => {
  it('зөвхөн мэдрэмж тэмдэглэсэн өдөр тоологдоно', () => {
    expect(doneDays([act('mood', 8)]).has('2026-12-08')).toBe(true);
  });
  it('зөвхөн тэмдэглэл бичсэн өдөр ч тоологдоно', () => {
    expect(doneDays([act('journal', 9)]).has('2026-12-09')).toBe(true);
  });
  it('нэг өдөр 3 алхам → 3, өдөр 1 удаа', () => {
    const a = [act('mood', 10), act('exercise', 10, 13), act('journal', 10, 22)];
    expect(stepsOn(a, '2026-12-10').size).toBe(3);
    expect(totalDays(a)).toBe(1);
  });
  it('шөнийн 02:00-ийн тэмдэглэл өмнөх өдөрт', () => {
    const a = [act('mood', 10, 21), act('journal', 11, 2)];
    expect(stepsOn(a, '2026-12-10').size).toBe(2);
    expect(totalDays(a)).toBe(1);
  });
});

describe('энэ 7 хоногт хэдэн өдөр', () => {
  it('Даваа, Лхагва, Бямба (Ням 03:00) → 3/7', () => {
    const a = [act('mood', 7), act('mood', 9), act('exercise', 9, 18), act('journal', 13, 3)];
    const w = weekProgress(a, new Date(2026, 11, 13, 10, 0));
    expect(w.count).toBe(3);
    expect(w.done).toEqual([true, false, true, false, false, true, false]);
    expect(w.todayIndex).toBe(6);
  });
  it('өмнөх долоо хоногийнх энэ долоо хоногт орохгүй', () => {
    const a = [act('mood', 6), act('mood', 7)];
    expect(weekProgress(a, new Date(2026, 11, 10, 10)).count).toBe(1);
  });
  it('Даваа 03:00 бол өмнөх долоо хоногийн Ням', () => {
    const w = weekProgress([act('mood', 14, 3)], new Date(2026, 11, 14, 3, 30));
    expect(w.keys[0]).toBe('2026-12-07');
    expect(w.done[6]).toBe(true);
  });
});

describe('нийт өдөр, оноо хасахгүй', () => {
  it('алгассан өдөр нийтийг бууруулахгүй', () => {
    const a = [act('mood', 1), act('mood', 2), act('mood', 5)];
    expect(totalDays(a)).toBe(3);
    // 10 хоног алгассны дараа ч 3 хэвээр (огноо нийтэд нөлөөлөхгүй)
    expect(totalDays([...a])).toBe(3);
  });
  it('шинэ өдөр нэмэхэд зөвхөн өснө', () => {
    const a = [act('mood', 1), act('mood', 2)];
    const before = totalDays(a);
    const after = totalDays([...a, act('journal', 20)]);
    expect(after).toBe(before + 1);
  });
  it('7 хоног солигдоход нийт хадгалагдана', () => {
    const a = [act('mood', 1), act('mood', 8), act('mood', 15)];
    expect(totalDays(a)).toBe(3);
    expect(weekProgress(a, new Date(2026, 11, 22, 12)).count).toBe(0);
  });
});

describe('activitiesOf: дуусгаагүй дасгал алхамд тоологдохгүй', () => {
  it('completedAt байхгүй бол тоологдохгүй', () => {
    const data = emptyData();
    data.exercises.push({
      id: 'x', at: at(10), moodId: 'uur', moodEntryId: null, exerciseId: 'main-20',
      before: 3, after: null, helped: null, completedAt: null,
    });
    expect(activitiesOf(data)).toHaveLength(0);
    data.exercises[0] = { ...data.exercises[0]!, completedAt: at(10, 12, 3) };
    expect(activitiesOf(data)).toEqual([{ kind: 'exercise', at: at(10, 12, 3) }]);
  });
});

describe('долоо хоногийн тойм', () => {
  const sleepHours = { '<5': 4.5, '5-6': 5.5, '7-8': 7.5, '9+': 9.5 };
  it('дундаж нойр, стресс, өдрийн сүүлчийн мэдрэмж', () => {
    const moods = [
      { at: at(7, 9), moodId: 'tugshij', sleep: '<5', stress: 4 },
      { at: at(7, 20), moodId: 'taivan', sleep: '7-8', stress: 2 },
      { at: at(9, 20), moodId: 'gunigtai', sleep: '5-6', stress: 3 },
      { at: at(1, 20), moodId: 'uur', sleep: '9+', stress: 5 }, // өмнөх долоо хоног
    ];
    const s = weekSummary(moods, new Date(2026, 11, 10, 12), sleepHours);
    expect(s.entries).toBe(3);
    expect(s.avgSleepHours).toBe(5.8); // (4.5+7.5+5.5)/3 = 5.83
    expect(s.avgStress).toBe(3);
    expect(s.days[0]).toEqual({ key: '2026-12-07', moodId: 'taivan', stress: 3 });
    expect(s.days[1]).toEqual({ key: '2026-12-08', moodId: null, stress: null });
  });
  it('өгөгдөлгүй бол null', () => {
    const s = weekSummary([], new Date(2026, 11, 10), sleepHours);
    expect(s.avgSleepHours).toBeNull();
    expect(s.avgStress).toBeNull();
  });
});
