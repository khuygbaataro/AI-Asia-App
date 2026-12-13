import { heightBandOf, parseFigureInfo } from '../src/pro/avatarInfo';
import { orderUrl, proCatalog, validateProItem } from '../src/pro/catalog';
import type { ProItem } from '../src/pro/catalog';
import {
  MEASUREMENTS_KEY,
  clearMeasurements,
  emptyMeasurements,
  loadMeasurements,
  parseMeasurements,
  saveMeasurements,
  suggestSize,
} from '../src/pro/measurements';
import type { Measurements } from '../src/pro/measurements';
import { PHOTO_KEYS, createPhotoStore, fitWithin } from '../src/pro/photo';
import { createPoseStore, defaultPose, figureKey } from '../src/pro/pose';
import { memoryStore } from '../src/db/localStorage';

const m = (p: Partial<Measurements>): Measurements => ({ ...emptyMeasurements(), ...p });

const top: ProItem = {
  id: 'test-top', title: 'x', category: 'tops', priceCny: 99,
  imageUrl: 'https://img.example.com/a.jpg', sourceUrl: 'https://item.taobao.com/item.htm?id=1',
  sizes: [
    { label: 'S', chestCm: 96 },
    { label: 'M', chestCm: 102 },
    { label: 'L', chestCm: 108 },
    { label: 'XL', chestCm: 114 },
  ],
};
const jeans: ProItem = {
  id: 'test-jeans', title: 'x', category: 'bottoms', priceCny: 120,
  imageUrl: 'https://img.example.com/b.jpg', sourceUrl: 'https://detail.tmall.com/item.htm?id=2',
  sizes: [
    { label: '28', waistCm: 72, hipCm: 94 },
    { label: '30', waistCm: 77, hipCm: 99 },
    { label: '32', waistCm: 82, hipCm: 104 },
  ],
};

describe('Pro каталог', () => {
  it('бүх бараа хүчинтэй, id давтагдахгүй', () => {
    const ids = proCatalog.items.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of proCatalog.items) expect([item.id, validateProItem(item)]).toEqual([item.id, []]);
  });

  it('жишээ бараа бодит мэт холбоосгүй, захиалах холбоосгүй', () => {
    for (const item of proCatalog.items.filter((i) => i.placeholder)) {
      expect(item.sourceUrl).toBe('');
      expect(item.title).toMatch(/PLACEHOLDER/);
      expect(orderUrl(item)).toBeNull();
    }
  });

  it('жинхэнэ бараанд Taobao/Tmall холбоос, https зураг шаардана', () => {
    expect(validateProItem(top)).toEqual([]);
    expect(validateProItem({ ...top, sourceUrl: 'https://evil.example.com/taobao.com' })).toContain('sourceUrl');
    expect(validateProItem({ ...top, imageUrl: 'http://x/a.jpg' })).toContain('imageUrl');
    expect(validateProItem({ ...top, sizes: [{ label: 'M' }, { label: 'M' }] })).toContain('sizes.label');
    expect(orderUrl({ ...top, agentUrl: 'https://agent.example.mn/p/1' })).toBe('https://agent.example.mn/p/1');
    expect(orderUrl(top)).toBe(top.sourceUrl);
  });
});

describe('suggestSize', () => {
  it('цээжээр хамгийн ойр размер (regular)', () => {
    expect(suggestSize(m({ chestCm: 94 }), top)).toEqual({ label: 'M', basis: 'measurements' });
    expect(suggestSize(m({ chestCm: 100 }), top)).toEqual({ label: 'L', basis: 'measurements' });
  });

  it('fit сонголт нөлөөлнө', () => {
    expect(suggestSize(m({ chestCm: 94, fit: 'slim' }), top)?.label).toBe('S');
    expect(suggestSize(m({ chestCm: 94, fit: 'loose' }), top)?.label).toBe('L');
  });

  it('давчуу размерыг сонгохгүй', () => {
    expect(suggestSize(m({ chestCm: 101, fit: 'slim' }), top)?.label).not.toBe('S');
    // хамгийн том нь ч бага бол хамгийн томыг л санал болгоно
    expect(suggestSize(m({ chestCm: 130 }), top)?.label).toBe('XL');
  });

  it('өмдөнд бүсэлхий + ташаа', () => {
    expect(suggestSize(m({ waistCm: 75, hipCm: 95 }), jeans)?.label).toBe('30');
  });

  it('хэмжээ байхгүй бол ихэвчлэн өмсдөг размер', () => {
    expect(suggestSize(m({ usualSize: ' m ' }), top)).toEqual({ label: 'M', basis: 'usualSize' });
    // цамцанд цээж хэрэгтэй, ташаа хамаагүй
    expect(suggestSize(m({ hipCm: 100, usualSize: 'L' }), top)).toEqual({ label: 'L', basis: 'usualSize' });
  });

  it('мэдэхгүй бол null', () => {
    expect(suggestSize(emptyMeasurements(), top)).toBeNull();
    expect(suggestSize(m({ usualSize: 'XXS' }), top)).toBeNull();
    expect(suggestSize(m({ heightCm: 170 }), top)).toBeNull();
  });

  it('хуучин weightKg-г хаяна, хэзээ ч хадгалахгүй', () => {
    expect(parseMeasurements({ version: 1, heightCm: 170, weightKg: 60 })).toEqual({ version: 1, heightCm: 170, fit: 'regular' });
  });

  it('буцаах утга зөвхөн размер: биеийн дүгнэлт, оноо байхгүй', () => {
    const r = suggestSize(m({ chestCm: 94 }), top);
    expect(Object.keys(r ?? {}).sort()).toEqual(['basis', 'label']);
  });
});

describe('биеийн хэмжээ (зөвхөн утсан дээр)', () => {
  it('хадгалах, унших, устгах', () => {
    const kv = memoryStore();
    saveMeasurements({ heightCm: 170, chestCm: 92, fit: 'loose' }, kv);
    expect(loadMeasurements(kv)).toEqual({ version: 1, heightCm: 170, chestCm: 92, fit: 'loose' });
    clearMeasurements(kv);
    expect(kv.getItem(MEASUREMENTS_KEY)).toBeNull();
    expect(loadMeasurements(kv)).toEqual(emptyMeasurements());
  });

  it('migration: хувилбаргүй хуучин өгөгдөл, string тоо, илүү түлхүүр', () => {
    expect(parseMeasurements({ heightCm: '172,5', chestCm: '95', bmi: 22, fit: 'x', usualSize: 'L' })).toEqual({
      version: 1, heightCm: 172.5, chestCm: 95, usualSize: 'L', fit: 'regular',
    });
    expect(parseMeasurements({ version: 2, heightCm: 170 })).toEqual(emptyMeasurements());
    expect(parseMeasurements({ heightCm: 5000, waistCm: -3 })).toEqual(emptyMeasurements());
  });

  it('эвдэрсэн JSON-оос унахгүй', () => {
    const kv = memoryStore();
    kv.setItem(MEASUREMENTS_KEY, '{oops');
    expect(loadMeasurements(kv)).toEqual(emptyMeasurements());
  });
});

describe('AI дүрийн мэдээлэл', () => {
  it('өндрийг бүлэг болгоно, тоо гарахгүй', () => {
    expect(heightBandOf(150, 'female')).toBe('short');
    expect(heightBandOf(163, 'female')).toBe('average');
    expect(heightBandOf(175, 'female')).toBe('tall');
    expect(heightBandOf(175, 'male')).toBe('average');
    expect(heightBandOf(undefined)).toBeUndefined();
    expect(heightBandOf(20)).toBeUndefined();
  });

  it('зөвхөн whitelisted enum үлдэнэ', () => {
    expect(parseFigureInfo({ gender: 'female', build: 'broad', heightBand: 'tall', weightKg: 80, heightCm: 180, prompt: 'x' })).toEqual({
      gender: 'female', build: 'broad', heightBand: 'tall',
    });
    expect(parseFigureInfo({ gender: 'other', build: 'thin' })).toEqual({});
    expect(parseFigureInfo(null)).toEqual({});
  });
});

describe('зургийн сан', () => {
  const uri = 'data:image/jpeg;base64,AAAA';

  it('өгөгдмөлөөр зөвхөн санах ойд', () => {
    const kv = memoryStore();
    const s = createPhotoStore(kv);
    s.set('body', uri);
    expect(s.get('body')).toBe(uri);
    expect(kv.getItem(PHOTO_KEYS.body)).toBeNull();
    expect(createPhotoStore(kv).get('body')).toBeNull();
  });

  it('"энэ утсан дээр хадгалах" асаавал хадгална, унтраавал устгана', () => {
    const kv = memoryStore();
    const s = createPhotoStore(kv);
    s.set('figure', uri);
    s.setSaveOnDevice(true);
    expect(createPhotoStore(kv).get('figure')).toBe(uri);
    s.setSaveOnDevice(false);
    expect(kv.getItem(PHOTO_KEYS.figure)).toBeNull();
    expect(s.get('figure')).toBe(uri);
  });

  it('устгах товч бүгдийг арилгана', () => {
    const kv = memoryStore();
    const s = createPhotoStore(kv);
    s.setSaveOnDevice(true);
    s.set('body', uri);
    s.set('face', uri);
    s.clear();
    expect(s.get('body')).toBeNull();
    expect(s.get('face')).toBeNull();
    expect(kv.getItem(PHOTO_KEYS.saveOnDevice)).toBeNull();
    expect(kv.getItem(PHOTO_KEYS.body)).toBeNull();
  });

  it('хадгалахыг унтраахад дүрийн цэгүүд (amar.pro.pose) мөн устна', () => {
    const kv = memoryStore();
    const s = createPhotoStore(kv);
    s.setSaveOnDevice(true);
    kv.setItem(PHOTO_KEYS.pose, '{"aspect":0.75}');
    s.setSaveOnDevice(false);
    expect(kv.getItem(PHOTO_KEYS.pose)).toBeNull();
    kv.setItem(PHOTO_KEYS.pose, '{"aspect":0.75}');
    s.clear();
    expect(kv.getItem(PHOTO_KEYS.pose)).toBeNull();
  });

  it('pose store: зураг солигдвол хуучин цэгийг буцаахгүй (figureKey)', () => {
    const kv = memoryStore();
    const store = createPoseStore(kv, () => true);
    const a = figureKey('data:image/jpeg;base64,AAAA');
    const b = figureKey('data:image/jpeg;base64,BBBBBB');
    expect(a).not.toBe(b);
    store.set(defaultPose(0.75), a);
    expect(store.get(a)?.key).toBe(a);
    expect(store.get(b)).toBeNull();
    expect(createPoseStore(kv, () => true).get(b)).toBeNull();
    expect(createPoseStore(kv, () => true).get(a)).not.toBeNull();
  });

  it('fitWithin: ≤1024 px, харьцаа хадгална', () => {
    expect(fitWithin(3000, 4000)).toEqual({ width: 768, height: 1024 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe('Pro горимын флаг', () => {
  it('өгөгдмөлөөр унтраалттай, /pro зам танигдана', () => {
    const { PRO_ENABLED, isProRoute } = require('../src/pro/flag');
    expect(PRO_ENABLED).toBe(false);
    expect(isProRoute('/pro')).toBe(true);
    expect(isProRoute('/pro/flow')).toBe(true);
    expect(isProRoute('/profile')).toBe(false);
    expect(isProRoute('/today')).toBe(false);
  });
});
