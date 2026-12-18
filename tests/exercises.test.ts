import { exercises, exercisesFile, getExercise, moods, moodsFile } from '../src/content';
import { doneToday, exerciseIdsForMood, lastHelpedFor, nextExercise } from '../src/psych/exercises';
import { stepLines } from '../src/psych/steps';

describe('контент: xlsx → JSON', () => {
  it('ноорог гэж тэмдэглэгдсэн', () => {
    expect(moodsFile.draft).toBe(true);
    expect(exercisesFile.draft).toBe(true);
  });
  it('10 мэдрэмж xlsx-ийн дарааллаар', () => {
    expect(moods.map((m) => m.label)).toEqual([
      'Баяртай байна',
      'Тайван байна',
      'Гунигтай байна',
      'Ганцаардаж байна',
      'Уур хүрч байна',
      'Түгшиж байна',
      'Ичиж байна',
      'Холимог мэдрэмжтэй байна',
      'Мэдэхгүй байна',
      'Юу ч мэдрэгдэхгүй байна',
    ]);
  });
  it('мэдрэмж бүрт яг 3 дасгал, бүгд «Апп дээр оруулах хувилбар» хуудаснаас', () => {
    for (const m of moods) {
      expect(m.exercises).toHaveLength(3);
      for (const id of m.exercises) expect(getExercise(id)?.origin.sheet).toBe('Апп дээр оруулах хувилбар');
    }
    expect(new Set(moods.flatMap((m) => m.exercises)).size).toBe(30);
  });
  it('нэмэлт дасгал санд байгаа, гэхдээ мэдрэмжийн жагсаалтад ороогүй', () => {
    for (const m of moods) {
      for (const id of m.extraExercises) {
        expect(getExercise(id)).toBeDefined();
        expect(m.exercises).not.toContain(id);
      }
    }
  });
  it('дасгал бүр гарчиг, минут, алхамтай; апп дээр гарах бүр «яагаад тустай»-тай', () => {
    for (const e of exercises) {
      expect(e.title).toBeTruthy();
      expect([1, 2, 5]).toContain(e.minutes);
      expect(e.steps.length).toBeGreaterThan(10);
    }
    for (const id of moods.flatMap((m) => m.exercises)) expect(getExercise(id)?.method.length).toBeGreaterThan(10);
  });
  it('текст үг үсгээр нь хуулагдсан (жишээ)', () => {
    const e = getExercise('app-08');
    expect(e?.title).toBe('Сайн мэдээний нэвтрүүлэг');
    expect(e?.steps).toBe(
      'Юу таныг өнөөдөр баяртай болгосныг бодоод дараах өгүүлбэрийг нөхөж бичээд, мэдээний хөтлөгч шиг өөртөө уншиж өгөөрэй. «Өнөөдрийн сайн мэдээ гэвэл…»',
    );
    expect(e?.method).toBe('Таатай сайхан мөчөө үгээр эргэн санах нь эерэг мэдрэмжийг дахин мэдрүүлдэг.');
    expect(getExercise('app-10')?.sources).toEqual([1, 4]);
  });
});

describe('алхмын бичвэрийг мөрөөр харуулах', () => {
  it('«-» мөр цэг болно, хоосон мөр алга болно', () => {
    expect(stepLines('Эхлээд.\n\n- нэг\n-хоёр')).toEqual([
      { text: 'Эхлээд.', bullet: false },
      { text: 'нэг', bullet: true },
      { text: 'хоёр', bullet: true },
    ]);
  });
  it('үг хасагдахгүй, нэмэгдэхгүй', () => {
    const squash = (x: string) => x.replace(/[-\s]/g, '');
    for (const e of exercises) expect(squash(stepLines(e.steps).map((l) => l.text).join(''))).toBe(squash(e.steps));
  });
});

describe('өнөөдөр хийсэн дасгал', () => {
  const now = new Date('2026-12-19T15:00:00');
  const done = (exerciseId: string, completedAt: string | null = '2026-12-19T10:00:00') => ({ moodId: 'taivan', exerciseId, completedAt });
  it('өнөөдөр дуусгасныг алгасна, өчигдрийнх ба дуусгаагүй нь хамаарахгүй', () => {
    expect(doneToday('taivan', [done('app-11'), done('app-12', null), done('app-13', '2026-12-18T10:00:00')], now)).toEqual(['app-11']);
  });
  it('бүгдийг хийсэн бол эхнээс нь', () => {
    expect(doneToday('taivan', ['app-11', 'app-12', 'app-13'].map((x) => done(x)), now)).toEqual([]);
  });
});

describe('мэдрэмж → дасгал (xlsx-ийн дарааллаар)', () => {
  it('3 дасгал, xlsx-ийн мөрийн дараалал', () => {
    expect(exerciseIdsForMood('taivan')).toEqual(['app-11', 'app-12', 'app-13']);
    expect(exerciseIdsForMood('uur')).toEqual(['app-20', 'app-21', 'app-22']);
    expect(exerciseIdsForMood('ichij')).toEqual(['app-26', 'app-27', 'app-28']);
  });
  it('ижил нэртэй дасгал давхар гарахгүй', () => {
    for (const m of moods) {
      const titles = exerciseIdsForMood(m.id).map((id) => getExercise(id)?.title);
      expect(new Set(titles).size).toBe(titles.length);
    }
  });
  it('байхгүй мэдрэмж → хоосон', () => {
    expect(exerciseIdsForMood('nope')).toEqual([]);
  });
  it('"Өөр дасгал" → дараагийн дасгал, бүгдийг оролдвол null', () => {
    expect(nextExercise('taivan', [])?.id).toBe('app-11');
    expect(nextExercise('taivan', ['app-11'])?.id).toBe('app-12');
    expect(nextExercise('taivan', ['app-11', 'app-12', 'app-13'])).toBeNull();
  });
  it('сүүлд тусалсан дасгал эхэнд', () => {
    expect(exerciseIdsForMood('taivan', 'app-13')).toEqual(['app-13', 'app-11', 'app-12']);
    expect(exerciseIdsForMood('taivan', 'app-99')).toEqual(['app-11', 'app-12', 'app-13']);
    const sessions = [
      { moodId: 'taivan', exerciseId: 'app-12', helped: true, at: '2026-12-01T10:00:00Z' },
      { moodId: 'taivan', exerciseId: 'app-13', helped: true, at: '2026-12-05T10:00:00Z' },
      { moodId: 'taivan', exerciseId: 'app-11', helped: false, at: '2026-12-06T10:00:00Z' },
      { moodId: 'uur', exerciseId: 'app-20', helped: true, at: '2026-12-07T10:00:00Z' },
    ];
    expect(lastHelpedFor('taivan', sessions)).toBe('app-13');
    expect(lastHelpedFor('ichij', sessions)).toBeNull();
  });
});
