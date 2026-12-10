import { assessSafety, isRiskyAnswer, questionsOf, scoreTest } from '../_review/src/psych/scoring';
import type { Question } from '../_review/src/psych/scoring';
import { PRIMARY_HOTLINE, HOTLINES } from '../_review/src/safety';
import { needsProfessionalHint } from '../src/psych/results';
import { fill, test_, withItems } from './helpers';

const dass = test_('dass21');
const gad = test_('gad7');
const cbi = test_('cbi');
const ros = test_('rosenberg');

const q = (number: number, section: string | null = null): Question => ({
  section,
  sectionTitle: null,
  number,
  text: '',
});

function assess(t: ReturnType<typeof test_>, answers: number[]) {
  return assessSafety(t, answers, scoreTest(t, answers));
}

describe('тусламжийн утас', () => {
  it('зөвхөн 1800-2000', () => {
    expect(HOTLINES).toHaveLength(1);
    expect(PRIMARY_HOTLINE.display).toBe('1800-2000');
    expect(PRIMARY_HOTLINE.tel).toBe('tel:18002000');
  });
});

describe('DASS-21 safety: 17, 21-р асуулт ≥2, эсвэл дэд хэмжүүр хүнд+', () => {
  it.each([
    [17, 1, false],
    [17, 2, true],
    [17, 3, true],
    [21, 1, false],
    [21, 2, true],
    [3, 3, false],
  ])('асуулт %i = %i → %s', (n, v, risky) => {
    expect(isRiskyAnswer('dass21', q(n), v)).toBe(risky);
  });
  it('бүгд 0 → эрсдэлгүй', () => {
    expect(assess(dass, fill(dass, 0)).risk).toBe(false);
  });
  it('17-р асуулт 2 → эрсдэлтэй (нийт оноо бага байсан ч)', () => {
    const r = assess(dass, withItems(dass, 0, { 17: 2 }));
    expect(r.risk).toBe(true);
    expect(r.reasons).toContain('17');
  });
  it('гутрал "хүнд" (22) → эрсдэлтэй', () => {
    // гутралын асуултууд: 3,5,10,13,16,17,21. 17, 21-ийг 0 үлдээж raw 11 болгоно
    const r = assess(dass, withItems(dass, 0, { 3: 3, 5: 3, 10: 3, 13: 2 }));
    expect(r.reasons).toEqual(['result']);
  });
  it('гутрал "дунд" (16) → эрсдэлгүй', () => {
    expect(assess(dass, withItems(dass, 0, { 3: 3, 5: 3, 10: 2 })).risk).toBe(false);
  });
  it('түгшүүр "хүнд" (16) → эрсдэлтэй', () => {
    expect(assess(dass, withItems(dass, 0, { 2: 3, 4: 3, 7: 2 })).risk).toBe(true);
  });
});

describe('GAD-7 safety: 15+', () => {
  it('14 → эрсдэлгүй, 15 → эрсдэлтэй', () => {
    expect(assess(gad, [3, 3, 3, 3, 2, 0, 0]).risk).toBe(false);
    expect(assess(gad, [3, 3, 3, 3, 3, 0, 0]).risk).toBe(true);
  });
  it('асуулт тус бүрийн дүрэм байхгүй', () => {
    expect(isRiskyAnswer('gad7', q(1), 3)).toBe(false);
  });
});

describe('CBI safety: хувийн 4-р асуулт "Байнга"', () => {
  it.each([
    ['huviin', 4, 100, true],
    ['huviin', 4, 75, false],
    ['huviin', 1, 100, false],
    ['ajil', 4, 100, false],
  ])('%s.%i = %i → %s', (section, n, v, risky) => {
    expect(isRiskyAnswer('cbi', q(n, section), v)).toBe(risky);
  });
  it('бүрэн хариулт дээр', () => {
    const answers = questionsOf(cbi).map((x) => (x.section === 'huviin' && x.number === 4 ? 100 : 0));
    expect(assess(cbi, answers)).toEqual({ risk: true, reasons: ['huviin.4'] });
  });
});

describe('Розенберг safety: 6, 9-р асуултад "Бүрэн санал нийлж байна"', () => {
  it.each([
    [6, 3, true],
    [9, 3, true],
    [6, 2, false],
    [9, 2, false],
    [1, 3, false],
    [2, 3, false],
  ])('асуулт %i = %i → %s', (n, v, risky) => {
    expect(isRiskyAnswer('rosenberg', q(n), v)).toBe(risky);
  });
  it('бүрэн хариулт дээр', () => {
    expect(assess(ros, withItems(ros, 1, { 9: 3 })).reasons).toEqual(['9']);
  });
});

describe('мэргэжилтэнтэй холбох зөвлөмж (дунд ба түүнээс дээш)', () => {
  it('GAD-7: 9 үгүй, 10 тийм', () => {
    expect(needsProfessionalHint(gad, scoreTest(gad, [3, 3, 3, 0, 0, 0, 0]))).toBe(false);
    expect(needsProfessionalHint(gad, scoreTest(gad, [3, 3, 3, 1, 0, 0, 0]))).toBe(true);
  });
  it('DASS-21: бүгд хэвийн үгүй, гутрал дунд тийм', () => {
    expect(needsProfessionalHint(dass, scoreTest(dass, fill(dass, 0)))).toBe(false);
    expect(needsProfessionalHint(dass, scoreTest(dass, withItems(dass, 0, { 3: 3, 5: 3, 10: 1 })))).toBe(true);
  });
  it('Розенберг: бага өөрийн үнэлэмж тийм', () => {
    expect(needsProfessionalHint(ros, scoreTest(ros, withItems(ros, 0, { 2: 1 })))).toBe(true);
    expect(needsProfessionalHint(ros, scoreTest(ros, fill(ros, 0)))).toBe(false);
  });
});
