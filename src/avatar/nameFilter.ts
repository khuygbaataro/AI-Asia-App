// Дүрийн нэрийн хараал, доромжлолын жижиг жагсаалт. Crisis илрүүлэлтээс (src/safety) тусдаа.
// НООРОГ: setgel-hamgaalagch / баг өргөтгөнө. Кирилл, латин бичлэгийг skeleton()-оор нэг хэлбэрт оруулж шалгана.
// Богино үгийг зөвхөн бүтэн үгээр, урт үгийг үгийн дотор ч хайна (хуурамч тааралтыг багасгах).

import { skeleton } from '../../_review/src/safety/crisis';

const BLOCKED: readonly string[] = [
  // монгол / орос гаралтай хараал
  'новш',
  'гичий',
  'пизда',
  'пзда',
  'блядь',
  'бляд',
  'сука',
  'хуй',
  'ёбан',
  'ёб',
  'шээс',
  'баас',
  'дэмий амьтан',
  'муу заяатан',
  'золиг',
  // доромжлол
  'тэнэг',
  'балай',
  'хөгийн',
  'гөлөг',
  'араатан',
  // англи
  'fuck',
  'shit',
  'bitch',
  'cunt',
  'dick',
  'ass',
  'whore',
  'slut',
];

/** Энэ уртаас богино араг үгийг зөвхөн бүтэн үгээр тааруулна. */
const WHOLE_WORD_BELOW = 5;

const compiled = BLOCKED.map((w) => skeleton(w)).filter((k) => k.length > 0);

export function isBlockedName(name: string): boolean {
  const s = skeleton(name);
  if (!s) return false;
  const padded = ` ${s} `;
  const joined = s.replace(/ /g, '');
  return compiled.some((k) =>
    k.length < WHOLE_WORD_BELOW ? padded.includes(` ${k} `) : padded.includes(k) || joined.includes(k.replace(/ /g, '')),
  );
}

/** Утасны дугаар, имэйл шиг харагдах эсэх (хувийн мэдээлэл хамгаалах). */
export function looksLikeContact(name: string): boolean {
  if (name.includes('@')) return true;
  const digits = name.replace(/\D/g, '');
  return digits.length >= 6;
}
