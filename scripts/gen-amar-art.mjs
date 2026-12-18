// "Amar avatar brand book v1" (HTML)-аас дүрийн 10 шат, 10 хэрэгслийн зургийг src/amar/art.ts руу яг эхээр нь гаргана.
// Ажиллуулах: node scripts/gen-amar-art.mjs "FIle/Last update/Amar-avatar-brand-book-v1.html"
// Зургийг гараар засахгүй: brand book шинэчлэгдвэл дахин ажиллуулна.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const file = process.argv[2];
if (!file) throw new Error('Brand book HTML файлын замыг өгнө үү');
const html = readFileSync(file, 'utf8');
const svgs = html.match(/<svg[\s\S]*?<\/svg>/g) ?? [];
if (svgs.length !== 30) throw new Error(`30 зураг хүлээж байсан, ${svgs.length} олдлоо: brand book-ийн бүтэц өөрчлөгдсөн`);

// 5.279999999 → 5.28 (харагдах байдалд нөлөөгүй, файл жижигрэнэ)
const round = (x) => x.replace(/-?\d+\.\d{3,}/g, (n) => String(Math.round(Number(n) * 100) / 100));
const inner = (svg) => round(svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replace(/<defs>[\s\S]*?<\/defs>/, ''));
const viewBox = (svg) => /viewBox="([^"]+)"/.exec(svg)[1];

const defs = round(/<defs>[\s\S]*?<\/defs>/.exec(svgs[0])[0]);
const stages = svgs.slice(2, 12);
const scales = stages.map((x) => Number(/<g transform="translate\([^)]*\) scale\(([\d.]+)\)">/.exec(x.replace(/<defs>[\s\S]*?<\/defs>/, ''))?.[1] ?? 1));
// Мод (9, 10) дотор цэцгийн жижиг scale байдаг тул бүтэн дүрийн scale биш: 1.
scales[0] = 1;
scales[8] = 1;
scales[9] = 1;

const ids = ['straw', 'leafcap', 'beanie', 'crown', 'scarf', 'bow', 'round', 'sun', 'sparkle', 'hearts'];
const items = svgs.slice(16, 26);

const out = `// ҮҮСГЭСЭН ФАЙЛ: scripts/gen-amar-art.mjs. Гараар засахгүй.
// Эх: «Amar avatar brand book v1» (2026-12-18). Canvas 400 × 440, суурь шугам y = 400.

export const ART_DEFS = ${JSON.stringify(defs)};

/** 1–10-р шат (индекс 0 = 1-р шат). */
export const STAGE_ART: readonly string[] = ${JSON.stringify(stages.map(inner), null, 2)};

/** Шатны хэмжээ: хэрэгслийг энэ scale-ээр, (200, 400) цэгээс тавина. */
export const STAGE_SCALE: readonly number[] = ${JSON.stringify(scales)};

export const ITEM_ART = ${JSON.stringify(Object.fromEntries(items.map((x, i) => [ids[i], { viewBox: viewBox(x), xml: inner(x) }])), null, 2)} as const;
`;
const dest = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'amar', 'art.ts');
writeFileSync(dest, out);
console.log(dest, out.length, 'bytes', 'scale', scales.join(' '));
