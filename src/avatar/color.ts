// Өнгө холих туслах функц (дүрийн сүүдэр, гэрэлд). Цэвэр функц.

function clamp(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const p = (v: number) => clamp(v).toString(16).padStart(2, '0');
  return `#${p(r)}${p(g)}${p(b)}`;
}

/** a-аас b рүү t (0..1) хэмжээгээр холино. */
export function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}

/** Бараанаар хөнгөн сүүдэр (сүүдрийг бага зэрэг хүйтэн, ханасан болгоно). */
export function shade(hex: string, t: number): string {
  return mix(hex, '#2a1a24', t);
}

export function lighten(hex: string, t: number): string {
  return mix(hex, '#ffffff', t);
}

/** Өнгийн гэрэлтэлт 0..1. */
export function luma(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
