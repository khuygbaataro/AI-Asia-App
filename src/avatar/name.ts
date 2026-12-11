// Дүрийн нэр шалгах. Мессежийг UI / setgel-hamgaalagch шийднэ, энд зөвхөн шалтгаан буцаана.
// Дараалал: crisis → хоосон → холбоо барих мэдээлэл → хориотой үг → урт → тэмдэгт.
// Crisis эсвэл хориотой үг илэрвэл нэрийг хадгалахгүй, сервер рүү илгээхгүй, лог бичихгүй (энэ функц юу ч илгээдэггүй;
// дуудагч `ok: true` үед л saveProfile дуудна). Шалгалт бүхэлдээ утсан дээр, сүлжээгүй ажиллана.
// Урт, тэмдэгтийн дүрэм SQL-ийн amar_private.valid_name-тэй ижил.

import { detectCrisis } from '../../_review/src/safety/crisis';
import type { CrisisCategory } from '../../_review/src/safety/crisis';

import { isBlockedName, looksLikeContact } from './nameFilter';

export const NAME_MIN = 2;
export const NAME_MAX = 16;

/** Кирилл (ө, ү, ё орно), латин үсэг, тоо, зай, зураас, доогуур зураас. */
export const NAME_PATTERN = /^[A-Za-zА-Яа-яЁёӨөҮү0-9 _-]+$/;

export type NameError = 'empty' | 'tooShort' | 'tooLong' | 'charset' | 'contact' | 'notAllowed' | 'crisis';

export type NameCheck =
  | { ok: true; name: string }
  | { ok: false; error: Exclude<NameError, 'crisis'> }
  | { ok: false; error: 'crisis'; categories: CrisisCategory[] };

/**
 * Алдаа бүрийн текстийн түлхүүр: content/draft/avatar.json → onboarding.nameValidation.*
 * 'crisis' → onboarding.nameSupport самбар (1800-2000 товч эхэнд).
 */
export const NAME_ERROR_TEXT_KEY: Record<Exclude<NameError, 'crisis'>, string> = {
  empty: 'empty',
  tooShort: 'tooShort',
  tooLong: 'tooLong',
  charset: 'badChars',
  contact: 'looksLikeContact',
  notAllowed: 'notAllowed',
};

export function normalizeName(raw: string): string {
  return raw.normalize('NFC').replace(/\s+/g, ' ').trim();
}

export function validateAvatarName(raw: string | null | undefined): NameCheck {
  const name = normalizeName(raw ?? '');
  const crisis = detectCrisis(name);
  if (crisis.crisis) return { ok: false, error: 'crisis', categories: crisis.categories };
  if (name.length === 0) return { ok: false, error: 'empty' };
  if (looksLikeContact(name)) return { ok: false, error: 'contact' };
  if (isBlockedName(name)) return { ok: false, error: 'notAllowed' };
  const len = Array.from(name).length;
  if (len < NAME_MIN) return { ok: false, error: 'tooShort' };
  if (len > NAME_MAX) return { ok: false, error: 'tooLong' };
  if (!NAME_PATTERN.test(name)) return { ok: false, error: 'charset' };
  return { ok: true, name };
}
