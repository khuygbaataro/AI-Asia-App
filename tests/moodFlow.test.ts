// Мэдрэмж → дасгал → үнэлгээ → төгсгөлийн асуултуудын урсгал, царайнууд, «туршилт» тэмдэг байхгүй эсэх.
import { FACE_IDS, moodFaceSvg } from '../src/amar/faces';
import { avatarText, moods, ui } from '../src/content';
import { createLocalStorageRepository, memoryStore } from '../src/db/localStorage';
import { afterExerciseRoute, celebrateRoute, exerciseRoute, newMoodEntry } from '../src/screens/flows';
import { readText } from './readText';

describe('мэдрэмжийн царай', () => {
  it('10 мэдрэмж бүрт өөр өөр царай', () => {
    expect([...FACE_IDS].sort()).toEqual(moods.map((m) => m.id).sort());
    const all = moods.map((m) => moodFaceSvg(m.id, 'x'));
    expect(new Set(all).size).toBe(10);
  });
  it('нэг дэлгэцэд олон царай: градиентийн id давхцахгүй', () => {
    const ids = (xml: string) => [...xml.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    const a = ids(moodFaceSvg('taivan', 'a'));
    const b = ids(moodFaceSvg('taivan', 'b'));
    expect(a.length).toBeGreaterThan(0);
    expect(a.filter((x) => b.includes(x))).toEqual([]);
  });
});

describe('урсгал', () => {
  it('мэдрэмж сонгоход нойр, стресс, бичвэр асуухгүй (хоосон хадгална)', () => {
    const e = newMoodEntry('uur', new Date('2026-12-19T10:00:00Z'));
    expect(e).toMatchObject({ moodId: 'uur', sleep: null, stress: null, note: '', at: '2026-12-19T10:00:00.000Z' });
    expect(exerciseRoute('uur', e.id)).toBe(`/exercise?moodId=uur&entryId=${e.id}`);
  });
  it('үнэлгээний дараа асуултууд нэг л удаа; 1–2 үнэлгээ төгсгөлд дагана', () => {
    const e = newMoodEntry('uur');
    expect(afterExerciseRoute(e, false)).toBe(`/reflect?entryId=${e.id}`);
    expect(afterExerciseRoute(e, true)).toBe(`/reflect?entryId=${e.id}&low=1`);
    expect(afterExerciseRoute({ ...e, stress: 2 }, true)).toBe('/celebrate?step=exercise&low=1');
    expect(afterExerciseRoute(undefined, false)).toBe(celebrateRoute('exercise'));
  });
  it('хариулт ижил тэмдэглэлд нэмэгдэнэ (шинэ мөр үүсэхгүй)', async () => {
    const repo = createLocalStorageRepository(memoryStore());
    const e = newMoodEntry('uur');
    await repo.addMood(e);
    await repo.updateMood(e.id, { sleep: '7-8' });
    await repo.updateMood(e.id, { stress: 3 });
    await repo.updateMood('өөр', { stress: 5 });
    expect((await repo.load()).moods).toEqual([{ ...e, sleep: '7-8', stress: 3 }]);
  });
});

describe('текст', () => {
  it('хэрэглэгчид «туршилтын хувилбар» гэж харагдахгүй', () => {
    const { _note, ...shown } = ui as typeof ui & { _note?: string };
    expect(JSON.stringify(shown)).not.toMatch(/туршилт/i);
    expect(JSON.stringify([avatarText.signin, avatarText.consent, avatarText.inAppBrowser])).not.toMatch(/туршилт/i);
    expect(_note).toBeDefined();
  });
  it('төгсгөлд нойр, стресс хоёрыг л асууна', () => {
    expect(ui.mood.stepTitles).toHaveLength(2);
    expect(readText('app/reflect.tsx')).not.toContain('TextInput');
  });
  it('дасгалын дараа ганц үнэлгээ', () => {
    expect(ui.exercise.helpedQuestion).toBe('Энэ дасгал тусалсан уу?');
    expect(Object.keys(ui.exercise)).not.toContain('beforeLabel');
  });
  it('дасгалын нэр дэлгэц дээр гарахгүй', () => {
    expect(readText('app/exercise.tsx')).not.toMatch(/current\.title/);
  });
  it('мэдрэмж сонгосны дараа «солих» байхгүй', () => {
    expect(Object.keys(ui.exercise)).not.toContain('changeMood');
  });
  it('«Өнөөдөр», «Дүр» таб дээр ус, бусад таб дээр яаралтай товч; «Өнөөдөр»-т 1800-2000 карт үлдэнэ', () => {
    const layout = readText('app/(tabs)/_layout.tsx');
    const tab = (name: string) => layout.split('\n').find((l) => l.includes(`<Tabs.Screen name="${name}"`)) ?? '';
    expect(layout).toContain('headerRight: () => <EmergencyHeaderButton />');
    for (const name of ['today', 'avatar']) expect(tab(name)).toContain('<HeaderWater');
    for (const name of ['week', 'tests', 'settings']) {
      expect(tab(name)).toContain(name);
      expect(tab(name)).not.toContain('headerRight');
    }
    expect(readText('app/(tabs)/today.tsx')).toContain('onPress={callHotline}');
  });
});
