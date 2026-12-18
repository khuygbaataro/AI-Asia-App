// Мэдрэмжийн царай: манай Amar дүр (brand book v1, 3-р шатны бие) 10 мэдрэмжийг үзүүлнэ.
// Бие, навч, өнгө нь src/amar/art.ts-ийн эх зураг хэвээр. Зөвхөн нүд, хөмсөг, ам, хацар, гарын байрлал, жижиг тэмдэг солигдоно.
// Дүр уйлахгүй (brand book): гунигтай царай нулимсгүй.
import { scopeIds } from './compose';
import { ART_DEFS, STAGE_ART } from './art';

const INK = '#3A2E22';
const BLUSH = '#F9A9A4';
const WATER = '#6FC3F0';
const GOLD = '#F6C445';

interface Face {
  eyes: string;
  mouth: string;
  /** Хацрын тод байдал (эх зурагт 0.6). */
  blush?: number;
  /** Гарын навчны эргэлт, байрлал: [зүүн, баруун]. Байхгүй бол эх зургийнх. */
  arms?: [string, string];
  /** Толгойн навчийг доош унжуулах өнцөг (эх зурагт 56). */
  leaf?: number;
  /** Биеийн өмнө нэмэгдэх жижиг тэмдэг. */
  front?: string;
}

const line = (d: string, w = 6.5) =>
  `<path d="${d}" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** Нээлттэй нүд: бараан зууван + цагаан гялбаа. dx, dy нь харцны чиглэл. */
const eye = (cx: number, dx = 0, dy = 0, ry = 13) =>
  `<ellipse cx="${cx + dx}" cy="${262 + dy}" rx="10" ry="${ry}" fill="${INK}"/><circle cx="${cx + dx + 3.5}" cy="${257 + dy}" r="3.6" fill="#fff"/>`;
const openEyes = (dx = 0, dy = 0) => eye(162, dx, dy) + eye(238, dx, dy);
const star = (x: number, y: number, k: number) =>
  `<path transform="translate(${x} ${y}) scale(${k})" d="M0 -14C2 -4 4 -2 14 0C4 2 2 4 0 14C-2 4 -4 2 -14 0C-4 -2 -2 -4 0 -14Z" fill="${GOLD}"/>`;
const drop = (x: number, y: number, k: number) =>
  `<path transform="translate(${x} ${y}) scale(${k})" d="M0 -20c9 13 14 19 14 26a14 14 0 0 1-28 0c0-7 5-13 14-26Z" fill="${WATER}"/>`;

const HAPPY_EYES = line('M146 266q16-20 32 0M222 266q16-20 32 0');
const ARMS_UP: [string, string] = ['translate(78 262) rotate(-42)', 'translate(322 262) rotate(42)'];
const ARMS_IN: [string, string] = ['translate(84 330) rotate(78)', 'translate(316 330) rotate(-78)'];

const FACES: Record<string, Face> = {
  bayartai: {
    eyes: HAPPY_EYES,
    mouth: `<path d="M182 280q18 28 36 0Z" fill="#EE8C86" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`,
    arms: ARMS_UP,
    front: star(56, 150, 1.3) + star(346, 130, 1.5) + star(322, 76, 0.9),
  },
  taivan: {
    eyes: line('M146 260q16 14 32 0M222 260q16 14 32 0'),
    mouth: line('M188 284q12 12 24 0', 5),
  },
  gunigtai: {
    eyes: openEyes(0, 4) + line('M144 240q14-4 26-14M256 240q-14-4-26-14', 5.5),
    mouth: line('M187 294q13-12 26 0', 5),
    leaf: 92,
    blush: 0.45,
  },
  gantsaardaj: {
    eyes: openEyes(-7, 5),
    mouth: line('M190 290q10-5 20 0', 5),
    arms: ARMS_IN,
    leaf: 78,
    blush: 0.45,
  },
  uur: {
    eyes: eye(162, 2, 4, 11) + eye(238, -2, 4, 11) + line('M142 232l34 14M258 232l-34 14', 8),
    mouth: line('M184 294q8-9 16 0q8-9 16 0', 5.5),
    blush: 0.95,
    leaf: 40,
    front: `<path d="M62 150c-14-10 4-20-8-34M96 124c-12-9 3-18-7-30M338 150c14-10-4-20 8-34M304 124c12-9-3-18 7-30" stroke="#E08A5B" stroke-width="7" stroke-linecap="round"/>`,
  },
  tugshij: {
    eyes:
      `<ellipse cx="162" cy="262" rx="15" ry="17" fill="#fff" stroke="${INK}" stroke-width="4.5"/><circle cx="163" cy="264" r="6" fill="${INK}"/>` +
      `<ellipse cx="238" cy="262" rx="15" ry="17" fill="#fff" stroke="${INK}" stroke-width="4.5"/><circle cx="237" cy="264" r="6" fill="${INK}"/>` +
      line('M142 234q12-4 24-12M258 234q-12-4-24-12', 5),
    mouth: line('M180 296q6-9 12 0t12 0t12 0', 5),
    arms: ARMS_IN,
    blush: 0.4,
    front: drop(306, 196, 1) + drop(338, 238, 0.7),
  },
  ichij: {
    eyes: line('M146 258q16 12 32 0M222 258q16 12 32 0') + line('M148 236l20-5M252 236l-20-5', 4.5),
    mouth: line('M192 286q8 6 16 0', 5),
    blush: 1,
    arms: ['translate(96 330) rotate(24)', 'translate(304 330) rotate(-24)'],
  },
  holimog: {
    eyes: line('M146 266q16-20 32 0') + eye(238, 0, 4) + line('M256 238q-14-4-26-13', 5.5),
    mouth: line('M180 282q10 14 20 5t20 3', 5),
    front: star(60, 148, 1.3) + drop(340, 150, 0.95),
  },
  medehgui: {
    eyes: openEyes(5, -5) + line('M146 238q14-8 30-2M224 226q16-9 30 3', 5.5),
    mouth: line('M190 290q10-1 18-7', 5),
    front:
      `<path d="M318 118c-2-34 46-32 42-2c-2 16-20 16-20 34" stroke="#5E8E78" stroke-width="10" stroke-linecap="round"/><circle cx="340" cy="172" r="6.5" fill="#5E8E78"/>` +
      `<path d="M50 150c-1-20 27-19 25-1c-1 9-12 10-12 20" stroke="#5E8E78" stroke-width="6.5" stroke-linecap="round" opacity=".6"/><circle cx="63" cy="184" r="4.4" fill="#5E8E78" opacity=".6"/>`,
  },
  'yuch-medregdehgui': {
    eyes: line('M147 262h30M223 262h30'),
    mouth: line('M188 288h24', 5),
    blush: 0.2,
    leaf: 74,
  },
};

/** Тэгш дөрвөлжин хүрээ: бие, навч, тэмдэг бүгд багтана (эх зургийн масштабаас өмнөх координат). */
const VIEW_BOX = '4 34 392 392';

const ARM_L = 'translate(88 322) rotate(-104)';
const ARM_R = 'translate(312 322) rotate(104)';
const EYES = /<path d="M146 266q16-20 32 0M222 266q16-20 32 0"[^>]*\/>/;
const MOUTH = /<path d="M186 282q14 22 28 0Z"[^>]*\/>/;
const CHEEK = new RegExp(`fill="${BLUSH}" opacity="\\.6"`, 'g');

function swap(xml: string, from: string | RegExp, to: string): string {
  const out = xml.replace(from, to);
  // Brand book-ийн зураг шинэчлэгдээд хэсэг нь олдохгүй бол чимээгүй буруу зураг гаргахгүй (тест барина).
  if (out === xml && !xml.includes(to)) throw new Error('Amar art changed: face part not found');
  return out;
}

/** Жижиг хавтан дээр уншигдахаар нүд, амыг 1.16 дахин томруулна (нүүрний төвөөс). */
const big = (xml: string) => `<g transform="translate(-32 -43.5) scale(1.16)">${xml}</g>`;

export const FACE_IDS = Object.keys(FACES);

export function moodFaceSvg(moodId: string, uid: string): string {
  const f = FACES[moodId] ?? FACES.taivan;
  const art = STAGE_ART[2];
  if (!f || !art) throw new Error('Amar art missing');
  // Гаднах <g transform="translate(60 120) scale(0.7)"> ба сүүдрийг салгаж, бүтэн хэмжээгээр нь авна.
  let body = art.replace(/^<ellipse[^>]*\/><g transform="translate\(60 120\) scale\(0\.7\)">/, '').replace(/<\/g>$/, '');
  body = swap(body, EYES, big(f.eyes));
  body = swap(body, MOUTH, big(f.mouth));
  if (f.blush !== undefined) body = swap(body, CHEEK, `fill="${BLUSH}" opacity="${f.blush}"`);
  if (f.leaf !== undefined) {
    body = swap(body, 'translate(200 120) rotate(-56)', `translate(200 120) rotate(-${f.leaf})`);
    body = swap(body, 'translate(200 120) rotate(56)', `translate(200 120) rotate(${f.leaf})`);
  }
  let front = f.front ?? '';
  if (f.arms) {
    // Гарыг биеийн өмнө гаргахын тулд эх байрлалаас нь авч, хамгийн сүүлд зурна (дээш өргөсөн гар ард нь үлдэнэ).
    const up = f.arms === ARMS_UP;
    const arm = (t: string) => {
      const i = body.indexOf(`<g transform="${t}">`);
      if (i < 0) throw new Error('Amar art changed: arm not found');
      const end = body.indexOf('</g>', i) + 4;
      const g = body.slice(i, end);
      body = body.slice(0, i) + body.slice(end);
      return g;
    };
    const arms = arm(ARM_L).replace(ARM_L, f.arms[0]) + arm(ARM_R).replace(ARM_R, f.arms[1]);
    if (up) body = arms + body;
    else front = arms + front;
  }
  const shadow = '<ellipse cx="200" cy="404" rx="112" ry="11" fill="#2F6B4F" opacity=".13"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW_BOX}" fill="none">${scopeIds(
    ART_DEFS + shadow + body + front,
    uid,
  )}</svg>`;
}
