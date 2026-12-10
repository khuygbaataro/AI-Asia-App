import { exercises, exercisesFile, getExercise, moods, moodsFile } from '../src/content';
import { exerciseIdsForMood, lastHelpedFor, nextExercise } from '../src/psych/exercises';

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
  it('мэдрэмж бүрт дор хаяж 3 дасгал, бүгд байгаа', () => {
    for (const m of moods) {
      expect(m.exercises.length).toBeGreaterThanOrEqual(3);
      for (const id of m.exercises) expect(getExercise(id)).toBeDefined();
    }
  });
  it('дасгал бүр гарчиг, минут, алхамтай', () => {
    for (const e of exercises) {
      expect(e.title).toBeTruthy();
      expect([1, 2]).toContain(e.minutes);
      expect(e.steps.length).toBeGreaterThan(10);
    }
  });
  it('текст үг үсгээр нь хуулагдсан (жишээ)', () => {
    const e = getExercise('main-08');
    expect(e?.title).toBe('Сайн мэдээний нэвтрүүлэг');
    expect(e?.steps).toBe(
      '«Өнөөдрийн сайн мэдээ гэвэл…» гэж мэдээний хөтлөгч шиг дотроо хэл. Яагаад сайхан санагдсаныг нэг өгүүлбэрээр нэм.',
    );
    expect(e?.sources).toEqual([1]);
    expect(getExercise('main-10')?.sources).toEqual([1, 4]);
  });
});

describe('мэдрэмж → дасгал (xlsx-ийн дарааллаар)', () => {
  it('эхлээд үндсэн хуудасны 3, дараа нь мэдрэмжийн хуудас', () => {
    expect(exerciseIdsForMood('uur').slice(0, 4)).toEqual(['main-20', 'main-21', 'main-22', 'uur-08']);
    expect(exerciseIdsForMood('tugshij').slice(0, 4)).toEqual(['main-23', 'main-24', 'main-25', 'aidas-08']);
  });
  it('нэмэлт хуудасгүй мэдрэмж зөвхөн 3', () => {
    expect(exerciseIdsForMood('taivan')).toEqual(['main-11', 'main-12', 'main-13']);
    expect(exerciseIdsForMood('ichij')).toEqual(['main-26', 'main-27', 'main-28']);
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
  it('"Үгүй" → дараагийн дасгал, бүгдийг оролдвол null', () => {
    expect(nextExercise('taivan', [])?.id).toBe('main-11');
    expect(nextExercise('taivan', ['main-11'])?.id).toBe('main-12');
    expect(nextExercise('taivan', ['main-11', 'main-12', 'main-13'])).toBeNull();
  });
  it('сүүлд тусалсан дасгал эхэнд', () => {
    expect(exerciseIdsForMood('taivan', 'main-13')).toEqual(['main-13', 'main-11', 'main-12']);
    expect(exerciseIdsForMood('taivan', 'main-99')).toEqual(['main-11', 'main-12', 'main-13']);
    const sessions = [
      { moodId: 'taivan', exerciseId: 'main-12', helped: true, at: '2026-12-01T10:00:00Z' },
      { moodId: 'taivan', exerciseId: 'main-13', helped: true, at: '2026-12-05T10:00:00Z' },
      { moodId: 'taivan', exerciseId: 'main-11', helped: false, at: '2026-12-06T10:00:00Z' },
      { moodId: 'uur', exerciseId: 'main-20', helped: true, at: '2026-12-07T10:00:00Z' },
    ];
    expect(lastHelpedFor('taivan', sessions)).toBe('main-13');
    expect(lastHelpedFor('ichij', sessions)).toBeNull();
  });
});
