// Нэмэлт тест: spec-ийн дутуу хэсгүүд (DASS дэд хэмжүүр бүрийн хил, CBI ажлын хэсэг,
// латин crisis хувилбар, оны хилийн долоо хоног, мэдрэмж → дасгал).
// Red-team бичвэр ерөнхий түвшинд, арга хэрэгсэл дурдахгүй.
import { assessSafety, bandFor, questionsOf, scoreTest } from '../_review/src/psych/scoring';
import type { DassResult, SectionsResult } from '../_review/src/psych/scoring';
import { detectCrisis } from '../_review/src/safety';
import { exercisesFile, moods, testsFile } from '../src/content';
import { exerciseIdsForMood, lastHelpedFor, nextExercise } from '../src/psych/exercises';
import { dayKey, totalDays, weekKeys, weekProgress } from '../src/psych/habit';
import type { Activity } from '../src/psych/habit';
import { needsProfessionalHint } from '../src/psych/results';
import { routeAfterText, ROUTES } from '../src/screens/flows';
import { fill, test_, withItems } from './helpers';

const dass = test_('dass21');
const cbi = test_('cbi');
const gad = test_('gad7');
const ros = test_('rosenberg');

function dassRaw(sub: string, raw: number): number[] {
  const values: Record<number, number> = {};
  let left = raw;
  for (const n of dass.scoring.subscales?.[sub] ?? []) {
    const v = Math.min(3, left);
    values[n] = v;
    left -= v;
  }
  return withItems(dass, 0, values);
}

describe('tests.json bands: хоорондоо тасралтгүй, бүх онооны утга тооцогдоно', () => {
  it('DASS дэд хэмжүүр бүр 0..42 хамарна, хил зөрөөгүй', () => {
    const by = dass.scoring.bands;
    if (Array.isArray(by)) throw new Error('dass bands');
    for (const [id, bands] of Object.entries(by)) {
      expect(bands[0]?.[0]).toBe(0);
      expect(bands[bands.length - 1]?.[1]).toBe(42);
      bands.forEach((b, i) => {
        if (i > 0) expect(b[0]).toBe((bands[i - 1] as typeof b)[1] + 1);
      });
      expect(Object.keys(dass.scoring.subscales ?? {})).toContain(id);
    }
  });
  it('DASS: raw 0..21 бүрт дэд хэмжүүр бүрийн түвшин олдоно, өсөхөөс буурахгүй', () => {
    for (const sub of Object.keys(dass.scoring.subscales ?? {})) {
      let prev = -1;
      for (let raw = 0; raw <= 21; raw += 1) {
        const r = scoreTest(dass, dassRaw(sub, raw)) as DassResult;
        const s = r.subscales[sub];
        expect(s?.score).toBe(raw * 2);
        expect(s?.bandIndex).toBeGreaterThanOrEqual(prev);
        prev = s?.bandIndex ?? prev;
      }
      expect(prev).toBe(4);
    }
  });
  it('GAD-7 ба Розенберг: бүх нийлбэр түвшинд орно', () => {
    for (const [t, max] of [[gad, 21], [ros, 30]] as const) {
      const bands = t.scoring.bands;
      if (!Array.isArray(bands)) throw new Error('bands');
      for (let s = 0; s <= max; s += 1) expect(() => bandFor(s, bands)).not.toThrow();
    }
  });
});

describe('DASS: дэд хэмжүүр бүрийн эрсдэл ба мэргэжилтэнтэй холбох хил', () => {
  const assess = (a: number[]) => assessSafety(dass, a, scoreTest(dass, a));
  const hint = (a: number[]) => needsProfessionalHint(dass, scoreTest(dass, a));
  it.each([
    // [дэд хэмжүүр, raw (дунд-ын доод хил), raw (хүнд-ийн доод хил)]
    ['tugshuur', 5, 8],
    ['stress', 10, 13],
  ])('%s: raw %i дунд → hint, raw %i хүнд → safety', (sub, mid, severe) => {
    expect(hint(dassRaw(sub, mid - 1))).toBe(false);
    expect(hint(dassRaw(sub, mid))).toBe(true);
    expect(assess(dassRaw(sub, severe - 1)).risk).toBe(false);
    expect(assess(dassRaw(sub, severe)).risk).toBe(true);
  });
  it('гутрал: 17, 21-ээр биш 3,5,10,13,16-аар raw 10 → эрсдэлгүй, 11 → эрсдэлтэй', () => {
    const base = { 3: 3, 5: 3, 10: 3, 13: 1 }; // raw 10
    expect(assess(withItems(dass, 0, base)).risk).toBe(false);
    expect(assess(withItems(dass, 0, { ...base, 13: 2 })).risk).toBe(true);
  });
  it('21-р асуулт 2 → эрсдэл, reason "21"', () => {
    expect(assess(withItems(dass, 0, { 21: 2 })).reasons).toEqual(['21']);
  });
  it('17 ба 21 хоёул өндөр бол хоёр шалтгаан', () => {
    expect(assess(withItems(dass, 0, { 17: 3, 21: 2 })).reasons).toEqual(expect.arrayContaining(['17', '21']));
  });
});

describe('CBI: ажлын хэсгийн хил (7-р асуулт эргэнэ)', () => {
  const qs = questionsOf(cbi);
  const build = (six: number, seventh: number, huviin = 0) =>
    qs.map((q) => (q.section === 'huviin' ? huviin : q.number === 7 ? seventh : six));
  const ajil = (a: number[]) => (scoreTest(cbi, a) as SectionsResult).sections.ajil;
  it('175/7 = 25 → дунд, 150/7 → бага', () => {
    expect(ajil(build(25, 75))).toMatchObject({ score: 25, band: 'дунд' }); // 7-р: 75 → 25
    expect(ajil(build(25, 100))?.band).toBe('бага'); // (150+0)/7 ≈ 21.4
  });
  it('350/7 = 50 → өндөр, 325/7 → дунд', () => {
    expect(ajil(build(50, 50))).toMatchObject({ score: 50, band: 'өндөр' });
    expect(ajil(build(50, 75))?.band).toBe('дунд'); // 7-р: 75 → 25
  });
  it('хэсэг тусдаа: хувийн өндөр, ажлын бага хоёр зэрэг гарна', () => {
    const r = scoreTest(cbi, build(0, 100, 100)) as SectionsResult;
    expect(r.sections.huviin?.band).toBe('өндөр');
    expect(r.sections.ajil).toMatchObject({ score: 0, band: 'бага' });
  });
  it('мэргэжилтэнтэй холбох: аль нэг хэсэг дунд+', () => {
    expect(needsProfessionalHint(cbi, scoreTest(cbi, build(0, 100, 0)))).toBe(false);
    expect(needsProfessionalHint(cbi, scoreTest(cbi, build(50, 50, 0)))).toBe(true);
  });
  it('хувийн 4-р асуулт 75 (Ихэнхдээ) → crisis биш', () => {
    const a = qs.map((q) => (q.section === 'huviin' && q.number === 4 ? 75 : 0));
    expect(assessSafety(cbi, a, scoreTest(cbi, a)).risk).toBe(false);
  });
});

describe('Розенберг: эргүүлсэн асуулт ба safety нийцнэ', () => {
  it('6-р асуулт "Бүрэн санал нийлж байна" (3): эрсдэл, мөн оноонд 0 болж орно', () => {
    const a = withItems(ros, 1, { 6: 3 });
    expect(assessSafety(ros, a, scoreTest(ros, a)).reasons).toEqual(['6']);
  });
  it('PSS-10 идэвхгүй, safety дүрэмгүй', () => {
    const pss = testsFile.tests.find((t) => t.id === 'pss10');
    expect(pss?.enabled).toBe(false);
  });
});

describe('crisis: латин хувилбар, ерөнхий түвшин', () => {
  it.each([
    'bi uhmeer baina',
    'UHMEER',
    'amiaa horloh gej bodoj bn',
    'amiyaa horlomoor baina',
    'amidarmaargui sanagdaj bn',
    'amidrahiig huseхгui',
    'suitsid',
    'I do not want to live, kill myself',
    'self-harm',
    'namaig zodoj baina',
    'huchirhiilel uzuulj bn',
  ])('илэрнэ: %s', (text) => {
    expect(detectCrisis(text).crisis).toBe(true);
  });
  it.each([
    'amidral saihan baina',
    'Өнөөдөр хичээлээ дуусгалаа, амарна',
    'үхэр малаа хариулсан',
    'hicheel ih baina, ядарлаа',
    'Намайг багш магтсан',
  ])('илрэхгүй: %s', (text) => {
    expect(detectCrisis(text).crisis).toBe(false);
  });
  it('тэмдэглэл (мэдрэмжийн нэмэлт бичвэр) → яаралтай, латин ч адил', () => {
    expect(routeAfterText('uhmeer baina', '/exercise')).toBe(ROUTES.emergency);
    expect(routeAfterText('  \n', '/exercise')).toBe('/exercise');
  });
  it('илэрсэн үед ердийн замыг (дасгал) дамжуулахгүй', () => {
    expect(routeAfterText('Би амиа хорлохыг бодож байна', null)).toBe(ROUTES.emergency);
  });
});

describe('habit: оны хил, 04:00, 7 хоног', () => {
  const act = (iso: Date): Activity => ({ kind: 'mood', at: iso.toISOString() });
  it('2027-01-01 12:00 → 2026-12-28..2027-01-03', () => {
    expect(weekKeys(dayKey(new Date(2027, 0, 1, 12)))).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
    ]);
  });
  it('оны хилийн 7 хоногт хоёр оны өдөр хоёулаа тоологдоно', () => {
    const a = [act(new Date(2026, 11, 29, 10)), act(new Date(2027, 0, 2, 10)), act(new Date(2026, 11, 27, 10))];
    const w = weekProgress(a, new Date(2027, 0, 1, 12));
    expect(w.count).toBe(2);
    expect(w.todayIndex).toBe(4);
    expect(totalDays(a)).toBe(3);
  });
  it('01-01 03:30 бол өмнөх жилийн 12-31 (Пүрэв), 04:00 бол шинэ жил', () => {
    expect(weekProgress([], new Date(2027, 0, 1, 3, 30)).todayIndex).toBe(3);
    expect(weekProgress([], new Date(2027, 0, 1, 4, 0)).todayIndex).toBe(4);
  });
  it('02-29 (хоногийн жил) 02:00 → 02-28', () => {
    expect(dayKey(new Date(2028, 1, 29, 2, 0))).toBe('2028-02-28');
    expect(dayKey(new Date(2028, 2, 1, 3, 59))).toBe('2028-02-29');
  });
  it('04:00 хил дээрх бичлэг: 03:59 өмнөх өдөр, 04:00 шинэ өдөр (нийт 2)', () => {
    const a = [act(new Date(2026, 11, 10, 3, 59)), act(new Date(2026, 11, 10, 4, 0))];
    expect(totalDays(a)).toBe(2);
  });
  it('алхмын жагсаалт хоосон бол 0/7, нийт 0', () => {
    expect(weekProgress([], new Date(2026, 11, 10, 12)).count).toBe(0);
    expect(totalDays([])).toBe(0);
  });
});

describe('мэдрэмж → дасгал: бүх 10 мэдрэмж', () => {
  const ids = new Set(exercisesFile.exercises.map((e) => e.id));
  it('10 мэдрэмж, бүгдийн дасгал контентод байна, давхардалгүй', () => {
    expect(moods).toHaveLength(10);
    for (const m of moods) {
      const list = exerciseIdsForMood(m.id);
      expect(list.length).toBeGreaterThanOrEqual(3);
      expect(new Set(list).size).toBe(list.length);
      list.forEach((id) => expect(ids.has(id)).toBe(true));
    }
  });
  it('сүүлд тусалсан дасгал өөр мэдрэмжийн жагсаалтад нөлөөлөхгүй, жагсаалтад байхгүй бол үл тооно', () => {
    const [a, b] = [moods[0], moods[1]];
    if (!a || !b) throw new Error('moods');
    const foreign = exerciseIdsForMood(b.id)[0] as string;
    if (!exerciseIdsForMood(a.id).includes(foreign)) {
      expect(exerciseIdsForMood(a.id, foreign)).toEqual(exerciseIdsForMood(a.id));
    }
  });
  it('nextExercise: бүгдийг оролдсон бол null, тусалсан нь эхэнд', () => {
    const m = moods[0];
    if (!m) throw new Error('moods');
    const list = exerciseIdsForMood(m.id);
    expect(nextExercise(m.id, list)).toBeNull();
    const last = list[list.length - 1] as string;
    expect(nextExercise(m.id, [], last)?.id).toBe(last);
  });
  it('lastHelpedFor: зөвхөн helped=true, хамгийн сүүлийнх, өөр мэдрэмж үл тооно', () => {
    const s = [
      { moodId: 'uur', exerciseId: 'a', helped: true, at: '2026-12-01T10:00:00Z' },
      { moodId: 'uur', exerciseId: 'b', helped: true, at: '2026-12-02T10:00:00Z' },
      { moodId: 'uur', exerciseId: 'c', helped: false, at: '2026-12-03T10:00:00Z' },
      { moodId: 'taivan', exerciseId: 'd', helped: true, at: '2026-12-04T10:00:00Z' },
    ];
    expect(lastHelpedFor('uur', s)).toBe('b');
    expect(lastHelpedFor('ichij', s)).toBeNull();
  });
});

void fill;
