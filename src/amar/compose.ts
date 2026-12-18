// Brand book-ийн зургаас нэг SVG угсарна: шат + өмссөн хэрэгсэл. Зургийг өөрчлөхгүй, зөвхөн давхарлана.
import { ART_DEFS, ITEM_ART, STAGE_ART, STAGE_SCALE } from './art';
import type { ItemId, Worn } from './rules';
import { MAX_LEVEL, SLOTS, slotVisible } from './rules';

export const CANVAS = { w: 400, h: 440 } as const;

/** Жижиг хэмжээнд дүрийг дүүргэж харуулах дөрвөлжин хүрээний тал (шат бүрт). */
const CROP_SIDE = [300, 215, 260, 325, 360, 395, 410, 430, 400, 424] as const;

const SMILE = /<path d="M1(?:88 284q12 12 24 0|92 286q8 6 16 0)"[^>]*\/>/;
const HAPPY_MOUTH = '<path d="M186 282q14 22 28 0Z" fill="#EE8C86" stroke="#3A2E22" stroke-width="5" stroke-linejoin="round"/>';

/** Gradient id-г давтагдашгүй болгоно: нэг хуудсанд олон дүр байхад вэб дээр мөргөлдөхөөс сэргийлнэ. */
export function scopeIds(xml: string, uid: string): string {
  return xml.replace(/id="(g\w+)"/g, `id="${uid}$1"`).replace(/url\(#(g\w+)\)/g, `url(#${uid}$1)`);
}

export function clampLevel(level: number): number {
  return Math.min(MAX_LEVEL, Math.max(1, Math.round(level)));
}

export function cropBox(level: number): string {
  const side = CROP_SIDE[clampLevel(level) - 1] ?? CANVAS.w;
  const bottom = level >= MAX_LEVEL ? 436 : 420;
  return `${200 - side / 2} ${bottom - side} ${side} ${side}`;
}

export function amarSvg(opts: { level: number; worn?: Worn; happy?: boolean; uid: string; crop?: boolean }): string {
  const level = clampLevel(opts.level);
  let stage = STAGE_ART[level - 1] ?? '';
  // Унтаж буй үр баярлахгүй (brand book 5: «Унтаж буй: зөвхөн 1-р шат»).
  if (opts.happy && level > 1) stage = stage.replace(SMILE, HAPPY_MOUTH);
  const k = STAGE_SCALE[level - 1] ?? 1;
  const items = SLOTS.map((slot) => {
    const id = opts.worn?.[slot];
    // Layer-ийн дараалал: neck → hat → eyes → fx (brand book 2).
    return id && slotVisible(slot, level) ? { order: ['neck', 'hat', 'eyes', 'fx'].indexOf(slot), xml: ITEM_ART[id].xml } : null;
  })
    .filter((x) => x !== null)
    .sort((a, b) => a.order - b.order)
    .map((x) => x.xml)
    .join('');
  const worn = items ? `<g transform="translate(${200 * (1 - k)} ${400 * (1 - k)}) scale(${k})">${items}</g>` : '';
  const box = opts.crop ? cropBox(level) : `0 0 ${CANVAS.w} ${CANVAS.h}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" fill="none">${scopeIds(ART_DEFS + stage + worn, opts.uid)}</svg>`;
}

export function itemSvg(id: ItemId, uid: string): string {
  const art = ITEM_ART[id];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${art.viewBox}" fill="none">${scopeIds(art.xml, uid)}</svg>`;
}
