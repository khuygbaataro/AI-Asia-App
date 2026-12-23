import { amarText, avatarText, getTest, legal, ui } from '../src/content';

describe('нөхцөл, бодлого', () => {
  it('хоёр баримт бүх гол хэсэгтэй', () => {
    for (const d of [legal.docs.terms, legal.docs.privacy]) {
      expect(d.title).toContain('Амар');
      expect(d.blocks.filter((b) => b.type === 'h1').length).toBeGreaterThanOrEqual(9);
      for (const b of d.blocks) expect(b.text.trim()).not.toBe('');
    }
  });
  it('тусламжийн утас зөвхөн 1800-2000 (1800-1008 бол эх файлын алдаа)', () => {
    const all = JSON.stringify(legal);
    expect(all).toContain('1800-2000');
    expect(all).not.toContain('1800-1008');
  });
  it('бодлогод AI руу дамжих хоёр урсгал хоёулаа бий', () => {
    const p = JSON.stringify(legal.docs.privacy);
    expect(p).toContain('Anthropic');
    expect(p).toContain('OpenAI');
    expect(p).toContain('Дуут тэмдэглэлийн бичлэг');
  });
});

describe('насны хаалга нөхцөлтэй таарна (16+)', () => {
  it('нөхцөл, бодлого, тавтай морил дэлгэц бүгд 16', () => {
    expect(JSON.stringify(legal.docs.terms)).toContain('нь 16 нас байна');
    expect(JSON.stringify(legal.docs.privacy)).toContain('16-аас дээш');
    const w = ui.welcome;
    for (const s of [w.ageQuestion, w.ageNo, w.underageTitle, w.underageText]) {
      expect(s).toContain('16');
      expect(s).not.toContain('18');
    }
    expect(w.ageTeenNote).toContain('асран хамгаалагч');
  });
});

describe('«Бүх өгөгдлөө устгах» товч хасагдсан (D11-09)', () => {
  it('Тохиргоонд байхгүй, имэйлээр хүсэлт гаргах зам бий', () => {
    const { readText } = jest.requireActual<{ readText: (rel: string) => string }>('./readText.js');
    const screen = readText('app/(tabs)/settings.tsx');
    expect(screen).not.toContain('deleteAllMyData');
    expect(JSON.stringify(ui.settings)).not.toContain('Бүх өгөгдлөө');
    expect(ui.settings.dataText).toContain('{email}');
    expect(legal.contactEmail).toMatch(/@/);
  });
});

describe('DASS-21 (Word, 2026-12-18)', () => {
  const items = getTest('dass21')?.items ?? [];
  it('21 асуулт шинэ эхээр', () => {
    expect(items).toHaveLength(21);
    expect(items[1]).toBe('Ам хатдаг болсон');
    // Эх Word-ын үсгийн алдаа зассан (5, 7, 16).
    expect(items.join(' ')).not.toMatch(/пэгэн|Үе гар|зуйл/);
    // Түгжээтэй safety дүрэм 17, 21-р асуултад тулгуурладаг: дараалал өөрчлөгдвөл тест унана.
    expect(items[16]).toBe('Би тийм ч үнэ цэнтэй хүн биш юм шиг санагдах болсон');
    expect(items[20]).toBe('Амьдрал утгагүй мэт санагдаж байсан');
  });
});

describe('хэрэглэгчид «та» гэж хандана (12/19)', () => {
  it('аппын бичвэрт «чи» хэлбэр үлдээгүй', () => {
    const all = JSON.stringify([ui, avatarText, amarText]);
    expect(all.match(/(^|[^\p{L}])(чи|чиний|чинийх|чинь|чамд|чамайг|чамаас|чамтай)(?=[^\p{L}]|$)/giu)).toBeNull();
  });
});
