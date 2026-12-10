import { createLocalStorageRepository, memoryStore, STORAGE_KEY } from '../src/db';
import { createAppStore } from '../src/state/store';

describe('localStorage хадгалалт', () => {
  it('нэмж, уншиж, бүгдийг устгана', async () => {
    const store = memoryStore();
    const repo = createLocalStorageRepository(store);
    await repo.addMood({ id: 'a', at: '2026-12-10T10:00:00Z', moodId: 'taivan', sleep: '7-8', stress: 2, note: '' });
    await repo.addJournal({ id: 'j', at: '2026-12-10T11:00:00Z', topic: null, text: 'сайн' });
    let d = await repo.load();
    expect(d.moods).toHaveLength(1);
    expect(d.journal).toHaveLength(1);
    await repo.clearAll();
    d = await repo.load();
    expect(d.moods).toHaveLength(0);
    expect(store.getItem(STORAGE_KEY)).toBeNull();
  });
  it('эвдэрсэн өгөгдөл → хоосон', async () => {
    const store = memoryStore();
    store.setItem(STORAGE_KEY, '{not json');
    expect((await createLocalStorageRepository(store).load()).moods).toEqual([]);
  });
  it('дасгалыг шинэчилнэ', async () => {
    const repo = createLocalStorageRepository(memoryStore());
    await repo.addExercise({
      id: 's', at: '2026-12-10T10:00:00Z', moodId: 'uur', moodEntryId: null, exerciseId: 'main-20',
      before: 4, after: null, helped: null, completedAt: null,
    });
    await repo.updateExercise('s', { after: 2, helped: true, completedAt: '2026-12-10T10:02:00Z' });
    expect((await repo.load()).exercises[0]).toMatchObject({ before: 4, after: 2, helped: true });
  });
});

describe('төлөв: бүх өгөгдөл устгах, жишээ өгөгдөл', () => {
  it('жишээ ачаалаад устгахад профайл хүртэл арилна', async () => {
    const useStore = createAppStore(createLocalStorageRepository(memoryStore()));
    await useStore.getState().setProfile({
      ageConfirmedAt: '2026-12-10T10:00:00Z',
      consent: { terms: true, privacy: true, sensitive: true, analytics: false, at: '2026-12-10T10:00:00Z' },
    });
    await useStore.getState().loadSample(new Date(2026, 11, 10, 21));
    const s = useStore.getState().data;
    expect(s.moods.length).toBeGreaterThan(15);
    expect(s.profile.ageConfirmedAt).not.toBeNull();
    await useStore.getState().clearAll();
    const c = useStore.getState().data;
    expect(c.moods).toHaveLength(0);
    expect(c.profile.ageConfirmedAt).toBeNull();
    expect(c.profile.consent).toBeNull();
  });
});
