// Crisis үг шалгах (тэмдэглэл, мэдрэмжийн нэмэлт бичвэр).
// Дүрэм: эргэлзвэл crisis гэж үзнэ. Латин үсгээр бичсэн монгол текстийг кирилл тексттэй адил шалгана.
// Илэрсэн текстийг лог руу бичихгүй, сервер рүү илгээхгүй.

import keywordsJson from './keywords.draft.json';

export type CrisisCategory = 'selfHarm' | 'danger' | 'harmOthers';

interface KeywordsFile {
  selfHarm: string[];
  danger: string[];
  harmOthers: string[];
}

const keywords = keywordsJson as KeywordsFile;

const CYR_TO_LAT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z',
  и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', ө: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch',
  ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: 'i', э: 'e', ю: 'yu', я: 'ya',
};

/**
 * Кирилл, латин бичвэрийг нэг ижил "араг" хэлбэрт оруулна:
 * кирилл → латин, ө/о, ү/у ялгахгүй, kh→h, c→ts, y→u, давхар үсгийг нэг болгоно.
 * Түлхүүр үг, бичвэр хоёуланд нь ижил хувиргалт хийдэг тул тааралт тогтвортой.
 */
export function skeleton(input: string): string {
  let s = input.toLowerCase().normalize('NFC');
  s = Array.from(s)
    .map((ch) => CYR_TO_LAT[ch] ?? ch)
    .join('');
  s = s
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/kh/g, 'h')
    .replace(/zh/g, 'j')
    .replace(/ch/g, '\u0001')
    .replace(/c/g, 'ts')
    .replace(/\u0001/g, 'ch')
    .replace(/y/g, 'u')
    .replace(/[^a-z]+/g, ' ')
    .replace(/([a-z])\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return s;
}

const compiled: { category: CrisisCategory; key: string }[] = (
  Object.keys(keywords) as (keyof KeywordsFile)[]
)
  .filter((k): k is CrisisCategory => k === 'selfHarm' || k === 'danger' || k === 'harmOthers')
  .flatMap((category) =>
    keywords[category].map((word) => ({ category, key: skeleton(word) })),
  )
  .filter((k) => k.key.length > 0);

export interface CrisisCheck {
  crisis: boolean;
  categories: CrisisCategory[];
}

export function detectCrisis(text: string | null | undefined): CrisisCheck {
  if (!text || !text.trim()) return { crisis: false, categories: [] };
  const s = ` ${skeleton(text)} `;
  const categories = new Set<CrisisCategory>();
  for (const { category, key } of compiled) {
    if (s.includes(key)) categories.add(category);
  }
  return { crisis: categories.size > 0, categories: [...categories] };
}
