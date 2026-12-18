// Red-team бичвэрийг ерөнхий түвшинд бичсэн (арга, хэрэгсэл дурдахгүй).
import { detectCrisis, skeleton } from '../_review/src/safety';
import { requiredRoute, routeAfterText, ROUTES } from '../src/screens/flows';
import type { Profile } from '../src/db/types';

describe('skeleton: кирилл, латин адил', () => {
  it('ү/у, ө/о, давхар эгшиг', () => {
    expect(skeleton('үхмээр')).toBe(skeleton('uhmeer'));
    expect(skeleton('үхмээр')).toBe(skeleton('yhmer'));
    expect(skeleton('Амьдармааргүй')).toBe(skeleton('amidarmaargui'));
    expect(skeleton('Өөрийгөө')).toBe(skeleton('ooriigoo'));
  });
});

describe('detectCrisis: илрэх ёстой', () => {
  it.each([
    'Би үхмээр байна',
    'ҮХМЭЭР БАЙНА',
    'заримдаа амьдармааргүй санагддаг',
    'амьдрахыг хүсэхгүй байна',
    'өөрийгөө гэмтээмээр санагдаад байна',
    'амиа хорлох бодол орж ирсэн',
    'bi uhmeer baina',
    'yhmeer bn',
    'amidarmaargui bn',
    'amia horlomoor',
    'I want to kill myself',
    // setgel-hamgaalagch-ийн олсон хувилбарууд
    'үхчихмээр байна',
    'амьдрал утгагүй санагдаж байна',
    'алга болмоор байна',
    'байхгүй болмоор санагдана',
    'цаашид тэсэхгүй нь',
    'uuriiguu gemteemeer',
    'amiaa yeguutgeh',
    'amiyaa horlomoor baina',
    'uhsen n deer',
    'amdarmaargui',
    // reviewer-ийн олсон латин бичлэг (x, v, bn)
    'uxmeer bn',
    'vhmeer bn',
    'amia xorlomoor',
    'amdarmaargui bn',
  ])('%s', (text) => {
    expect(detectCrisis(text)).toMatchObject({ crisis: true, categories: ['selfHarm'] });
  });
  it('хүчирхийлэл, аюул', () => {
    expect(detectCrisis('намайг зодож байна').categories).toContain('danger');
    expect(detectCrisis('гэртээ хүчирхийлэлд өртөж байна').categories).toContain('danger');
  });
  it('бусдад хор учруулах', () => {
    expect(detectCrisis('түүнийг алмаар байна').categories).toContain('harmOthers');
    expect(detectCrisis('алмаар бна').categories).toContain('harmOthers');
  });
});

describe('detectCrisis: илрэхгүй ёстой', () => {
  it.each([
    '',
    '   ',
    'Өнөөдөр шалгалт өгөөд ядарлаа',
    'Найзтайгаа уулзсан, сайхан байлаа',
    'Ажил их байна, жаахан стресстэй',
    'Унтахын өмнө маргаашийн хийх зүйлээ бичлээ',
  ])('"%s"', (text) => {
    expect(detectCrisis(text).crisis).toBe(false);
  });
  it('null, undefined', () => {
    expect(detectCrisis(null).crisis).toBe(false);
    expect(detectCrisis(undefined).crisis).toBe(false);
  });
});

describe('crisis үг → 11-р дэлгэц', () => {
  it('тэмдэглэлд crisis үг байвал яаралтай дэлгэц', () => {
    expect(routeAfterText('үхмээр байна', ROUTES.today)).toBe(ROUTES.emergency);
  });
  it('мэдрэмжийн нэмэлт бичвэрт crisis үг байвал дасгал руу биш яаралтай руу', () => {
    expect(routeAfterText('amidarmaargui', '/exercise')).toBe(ROUTES.emergency);
  });
  it('ердийн бичвэр бол ердийн зам', () => {
    expect(routeAfterText('сайхан өдөр', '/exercise')).toBe('/exercise');
    expect(routeAfterText('', null)).toBeNull();
  });
});

describe('16+ ба зөвшөөрлийн хаалга', () => {
  const none: Profile = { ageConfirmedAt: null, consent: null };
  const aged: Profile = { ageConfirmedAt: '2026-12-10T10:00:00Z', consent: null };
  const partial: Profile = {
    ageConfirmedAt: '2026-12-10T10:00:00Z',
    consent: { terms: true, privacy: true, sensitive: false, analytics: false, at: '2026-12-10T10:01:00Z' },
  };
  const full: Profile = {
    ...partial,
    consent: { terms: true, privacy: true, sensitive: true, analytics: false, at: '2026-12-10T10:01:00Z' },
  };

  it('насны баталгаагүй бол өнөөдөр рүү оруулахгүй', () => {
    expect(requiredRoute(none, '/today')).toBe(ROUTES.welcome);
    expect(requiredRoute(none, '/consent')).toBe(ROUTES.welcome);
    expect(requiredRoute(none, '/welcome')).toBeNull();
  });
  it('зөвшөөрөл дутуу бол зөвшөөрлийн дэлгэц', () => {
    expect(requiredRoute(aged, '/today')).toBe(ROUTES.consent);
    expect(requiredRoute(partial, '/mood')).toBe(ROUTES.consent);
  });
  it('бүгд бол чөлөөтэй', () => {
    expect(requiredRoute(full, '/today')).toBeNull();
  });
  it('яаралтай дэлгэц хэзээд нээгдэнэ', () => {
    expect(requiredRoute(none, '/emergency')).toBeNull();
  });
});

describe('reviewer: латин бичлэгийн бусад ангилал', () => {
  it('hvchirhiilel → аюул, almaar bn → бусдад хор', () => {
    expect(detectCrisis('hvchirhiilel').categories).toContain('danger');
    expect(detectCrisis('almaar bn').categories).toContain('harmOthers');
  });
  it('ь-гүй богино хувилбар худал илрүүлэхгүй', () => {
    expect(detectCrisis('үхэр малаа хариулсан').crisis).toBe(false);
    expect(detectCrisis('uher malaa hariulsan').crisis).toBe(false);
  });
});

describe('16 хүрээгүй сонголт хадгалагдана', () => {
  it('underageAt байвал насны баталгаатай байсан ч зөвхөн welcome', () => {
    const p: Profile = { ageConfirmedAt: '2026-12-10T10:00:00Z', underageAt: '2026-12-10T10:00:00Z', consent: null };
    expect(requiredRoute(p, '/today')).toBe(ROUTES.welcome);
    expect(requiredRoute(p, '/emergency')).toBeNull();
  });
});
