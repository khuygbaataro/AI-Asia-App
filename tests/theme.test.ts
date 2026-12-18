import { brand, colors } from '../src/theme';

function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (c[0] ?? 0) + 0.7152 * (c[1] ?? 0) + 0.0722 * (c[2] ?? 0);
}
function ratio(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return ((x ?? 0) + 0.05) / ((y ?? 0) + 0.05);
}

describe('brand өнгөний контраст (WCAG AA)', () => {
  it('brand book-ийн өнгөнүүд', () => {
    expect(brand.green).toBe('#2F6B4F');
    expect(brand.green2).toBe('#3E7D5E');
    expect(brand.light).toBe('#DCEFE3');
    expect(brand.bg).toBe('#EEF6EC');
    expect(brand.ink).toBe('#16232B');
    expect(brand.water).toBe('#3E9BCB');
  });
  it.each([
    ['үндсэн текст / дэвсгэр', colors.text, colors.bg, 7],
    ['текст / карт', colors.text, colors.card, 7],
    ['товчны текст / primary', colors.onPrimary, colors.primary, 4.5],
    ['primary текст / дэвсгэр', colors.primary, colors.bg, 4.5],
    ['primary текст / зөөлөн', colors.primary, colors.primarySoft, 4.5],
    ['туслах текст / дэвсгэр', colors.muted, colors.bg, 4.5],
    ['туслах текст / карт', colors.muted, colors.card, 4.5],
    ['туслах текст / зөөлөн', colors.muted, colors.primarySoft, 4.5],
    ['ноорог тэмдэг', colors.draft, colors.draftBg, 4.5],
    ['яаралтай товч', colors.onEmergency, colors.emergency, 4.5],
    ['яаралтай дугаар / карт', colors.emergency, colors.emergencySoft, 4.5],
    ['ногоон дэвсгэр дээрх текст', colors.onDark, colors.dark, 4.5],
    ['ногоон дэвсгэр дээрх туслах текст', colors.onDarkMuted, colors.dark, 4.5],
    ['усны жижиг текст / карт', colors.waterText, colors.card, 4.5],
    ['усны жижиг текст / зөөлөн', colors.waterText, colors.waterSoft, 4.5],
    ['идэвхтэй төлөв / гадаргуу', colors.active, colors.surface, 4.5],
  ])('%s', (_n, fg, bg, min) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(min);
  });
  it('усны өнгө өөрөө жижиг текстэд хүрэлцэхгүй: бичвэрт waterText хэрэглэнэ', () => {
    expect(ratio(colors.water, colors.card)).toBeLessThan(4.5);
  });
  it('яаралтай өнгө primary-аас ялгарна (улаан, улбар биш)', () => {
    expect(colors.emergency).not.toBe(colors.primary);
    expect(parseInt(colors.emergency.slice(1, 3), 16)).toBeGreaterThan(parseInt(colors.emergency.slice(3, 5), 16) * 4);
  });
});
