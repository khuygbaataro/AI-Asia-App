// 2D дүрийн зураг (react-native-svg давхарга). Зөвхөн цэвэр зурах функцүүд: төлөв, анимейшн энд байхгүй.
// Хэв маяг: бөөрөнхий, чибигийн харьцаа (том толгой), зөөлөн градиент, нимгэн сүүдэр.
// Бүх өнгө src/theme/avatar.ts, бүх хэлбэр catalog.json-ийн layers2d-ээс.

import type { ReactElement } from 'react';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import { clothingColors, eyeColors, hairColors, skinColors } from '../theme/avatar';
import { lighten, luma, mix, shade } from './color';
import type { AvatarConfig, CatalogItem, HairStyle } from './types';

export const VIEW_W = 200;
export const VIEW_H = 300;

const INK = '#2A1A20';
const GOLD = '#E8B43A';
const RED = '#C8463C';

// ---------- Биеийн геометр ----------

export interface Geo {
  /** Мөрний хагас өргөн. */
  w: number;
  /** Бэлхүүсийн хагас өргөн. */
  ww: number;
  /** Duguйны хагас өргөн. */
  hw: number;
  /** Хөлийн төвийн хазайлт. */
  lx: number;
  legW: number;
  armW: number;
  female: boolean;
}

export function geoOf(cfg: AvatarConfig): Geo {
  const female = cfg.gender === 'female';
  const base = cfg.body === 'slim' ? 31 : cfg.body === 'broad' ? 43 : 36;
  const w = base + (female ? -1 : 2);
  const ww = w * (female ? 0.76 : 0.9);
  const hw = w * (female ? 1.0 : 0.94);
  const legW = cfg.body === 'slim' ? 15 : cfg.body === 'broad' ? 20 : 17.5;
  return { w, ww, hw, lx: hw * 0.5, legW, armW: cfg.body === 'broad' ? 15.5 : cfg.body === 'slim' ? 12.5 : 14, female };
}

type Pt = [number, number];

/** Мөр → хуруу. Wave = гараа өргөсөн (frame 0/1: гар хөдөлнө). */
function armPoints(g: Geo, side: -1 | 1, wave: 0 | 1 | null): Pt[] {
  const sx = 100 + side * (g.w - 3);
  if (wave !== null && side === 1) {
    const dx = wave === 0 ? 0 : 7;
    return [
      [sx, 157],
      [sx + 15, 172],
      [sx + 22 + dx, 126],
    ];
  }
  return [
    [sx, 157],
    [100 + side * (g.w + 5), 210],
  ];
}

function polyLength(pts: Pt[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1] as Pt;
    const b = pts[i] as Pt;
    len += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return len;
}

/** Шугамын эхнээс frac хэсгийг буцаана. */
function polyUpTo(pts: Pt[], frac: number): Pt[] {
  const total = polyLength(pts) * frac;
  const out: Pt[] = [pts[0] as Pt];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1] as Pt;
    const b = pts[i] as Pt;
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (acc + seg >= total) {
      const t = seg === 0 ? 0 : (total - acc) / seg;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      return out;
    }
    out.push(b);
    acc += seg;
  }
  return out;
}

function polyPath(pts: Pt[]): string {
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
}

function torsoPath(g: Geo, grow: number, hemY: number, hemHalf?: number): string {
  const sx = g.w + grow;
  const wx = g.ww + grow;
  const hx = (hemHalf ?? g.hw) + grow;
  const t = 148 - grow;
  const wy = 190;
  const hy = hemY + grow * 0.5;
  const c1 = wy + (hy - wy) * 0.35;
  const c2 = wy + (hy - wy) * 0.8;
  const L = (n: number) => (100 - n).toFixed(1);
  const R = (n: number) => (100 + n).toFixed(1);
  return [
    `M${L(sx - 13)} ${t}`,
    `Q${L(sx)} ${t} ${L(sx)} ${t + 16}`,
    `C${L(sx)} ${t + 32} ${L(wx)} ${wy - 14} ${L(wx)} ${wy}`,
    `C${L(wx)} ${c1} ${L(hx)} ${c2} ${L(hx)} ${hy - 4}`,
    `Q${L(hx)} ${hy} ${L(hx - 6)} ${hy}`,
    `L${R(hx - 6)} ${hy}`,
    `Q${R(hx)} ${hy} ${R(hx)} ${hy - 4}`,
    `C${R(hx)} ${c2} ${R(wx)} ${c1} ${R(wx)} ${wy}`,
    `C${R(wx)} ${wy - 14} ${R(sx)} ${t + 32} ${R(sx)} ${t + 16}`,
    `Q${R(sx)} ${t} ${R(sx - 13)} ${t}`,
    'Z',
  ].join(' ');
}

// ---------- Контекст ----------

export interface Ctx {
  uid: string;
  cfg: AvatarConfig;
  g: Geo;
  defs: ReactElement[];
  skin: string;
  hair: string;
  grad(name: string, color: string): string;
}

export function makeCtx(uid: string, cfg: AvatarConfig): Ctx {
  const defs: ReactElement[] = [];
  const seen = new Set<string>();
  const skin = skinColors[cfg.skin];
  const ctx: Ctx = {
    uid,
    cfg,
    g: geoOf(cfg),
    defs,
    skin,
    hair: hairColors[cfg.hairColor],
    grad(name, color) {
      const id = `${uid}-${name}`;
      if (!seen.has(id)) {
        seen.add(id);
        defs.push(
          <LinearGradient key={id} id={id} x1="0" y1="0" x2="0.35" y2="1">
            <Stop offset="0" stopColor={lighten(color, 0.2)} />
            <Stop offset="0.55" stopColor={color} />
            <Stop offset="1" stopColor={shade(color, 0.16)} />
          </LinearGradient>,
        );
      }
      return `url(#${id})`;
    },
  };
  return ctx;
}

function clothColor(item: CatalogItem): string {
  return clothingColors[item.colorId] ?? '#999999';
}

function edge(color: string): string {
  return shade(color, 0.3);
}

function has(layers: string[], id: string): boolean {
  return layers.includes(id);
}

// ---------- Бие ----------

function Legs({ c }: { c: Ctx }): ReactElement {
  const { g } = c;
  const sk = c.grad('skinB', c.skin);
  return (
    <G>
      {[-1, 1].map((s) => (
        <Path
          key={s}
          d={`M${100 + s * g.lx} 206 L${100 + s * g.lx} 270`}
          stroke={sk}
          strokeWidth={g.legW}
          strokeLinecap="butt"
        />
      ))}
    </G>
  );
}

function Neck({ c }: { c: Ctx }): ReactElement {
  return (
    <G>
      <Path d="M89 126 L89 152 Q100 160 111 152 L111 126 Z" fill={c.grad('skinB', c.skin)} />
      <Ellipse cx={100} cy={139} rx={20} ry={8} fill={shade(c.skin, 0.3)} opacity={0.4} />
    </G>
  );
}

function ArmSkin({ c, side, wave }: { c: Ctx; side: -1 | 1; wave: 0 | 1 | null }): ReactElement {
  const pts = armPoints(c.g, side, wave);
  const end = pts[pts.length - 1] as Pt;
  const sk = c.grad('skinB', c.skin);
  return (
    <G>
      <Path d={polyPath(pts)} stroke={sk} strokeWidth={c.g.armW} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Circle cx={end[0]} cy={end[1] + 2} r={c.g.armW * 0.62} fill={sk} />
    </G>
  );
}

// ---------- Эхний (хувцасгүй үеийн) суурь хувцас ----------

function BaseTop({ c }: { c: Ctx }): ReactElement {
  const col = '#E9E3D9';
  return (
    <G>
      <Path d={torsoPath(c.g, 1.5, 204, c.g.ww + 3)} fill={c.grad('baseTop', col)} stroke={edge(col)} strokeWidth={1.2} />
      <Path d="M88 147 Q100 164 112 147" stroke={edge(col)} strokeWidth={1.2} fill="none" />
    </G>
  );
}

function BaseShorts({ c }: { c: Ctx }): ReactElement {
  const { g } = c;
  const col = '#D9D2C6';
  return (
    <G>
      <Path
        d={`M${100 - g.ww - 1} 196 L${100 + g.ww + 1} 196 L${100 + g.hw + 3} 232 L103 232 L100 224 L97 232 L${100 - g.hw - 3} 232 Z`}
        fill={c.grad('baseShorts', col)}
        stroke={edge(col)}
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
    </G>
  );
}

// ---------- Цамц ----------

function sleeveSet(c: Ctx, wave: 0 | 1 | null, frac: number, extra: number, color: string, cuffFrac = 0): ReactElement {
  const { g } = c;
  const grad = c.grad(`s${color}`, color);
  return (
    <G>
      {([-1, 1] as const).map((side) => {
        const pts = armPoints(g, side, side === 1 ? wave : null);
        const part = polyUpTo(pts, frac);
        const start = part[0] as Pt;
        const cuff = cuffFrac > 0 ? polyUpTo(pts, frac) : null;
        const cuffStart = cuff ? polyUpTo(pts, frac - cuffFrac) : null;
        return (
          <G key={side}>
            <Circle cx={start[0]} cy={start[1] + 1} r={(g.armW + extra) / 2 + 1} fill={grad} />
            <Path d={polyPath(part)} stroke={edge(color)} strokeWidth={g.armW + extra + 1.6} strokeLinecap="butt" strokeLinejoin="round" fill="none" />
            <Path d={polyPath(part)} stroke={grad} strokeWidth={g.armW + extra} strokeLinecap="butt" strokeLinejoin="round" fill="none" />
            {cuff && cuffStart ? (
              <Path
                d={polyPath([cuffStart[cuffStart.length - 1] as Pt, cuff[cuff.length - 1] as Pt])}
                stroke={shade(color, 0.16)}
                strokeWidth={g.armW + extra + 0.6}
                strokeLinecap="butt"
                fill="none"
              />
            ) : null}
          </G>
        );
      })}
    </G>
  );
}

function Neckline({ c, color, depth, rim }: { c: Ctx; color: string; depth: number; rim: number }): ReactElement {
  return (
    <G>
      <Path d={`M${100 - 12} 147 Q100 ${147 + depth} ${100 + 12} 147 Z`} fill={c.grad('skinB', c.skin)} />
      <Path
        d={`M${100 - 12} 147 Q100 ${147 + depth} ${100 + 12} 147`}
        stroke={rim > 0 ? lighten(color, 0.12) : edge(color)}
        strokeWidth={rim > 0 ? rim : 1.4}
        strokeLinecap="round"
        fill="none"
      />
    </G>
  );
}

function TopBody({ c, item, wave }: { c: Ctx; item: CatalogItem; wave: 0 | 1 | null }): ReactElement {
  const { g } = c;
  const color = clothColor(item);
  const grad = c.grad(`t${color}`, color);
  const ls = item.layers2d;
  const hemHalf = g.ww + (g.hw - g.ww) * 0.65;

  if (has(ls, 'top_tshirt')) {
    return (
      <G>
        <Path d={torsoPath(g, 2, 205, hemHalf)} fill={grad} stroke={edge(color)} strokeWidth={1.3} strokeLinejoin="round" />
        <Path d={`M${100 - hemHalf - 1} 203 Q100 208 ${100 + hemHalf + 1} 203`} stroke={shade(color, 0.2)} strokeWidth={1.2} fill="none" opacity={0.6} />
        <Path d={`M${100 - g.ww + 4} 170 Q${100 - g.ww + 12} 182 ${100 - g.ww + 8} 196`} stroke={shade(color, 0.3)} strokeWidth={1.6} fill="none" opacity={0.18} strokeLinecap="round" />
        {sleeveSet(c, wave, 0.44, 3, color)}
        <Neckline c={c} color={color} depth={13} rim={0} />
      </G>
    );
  }
  if (has(ls, 'top_hoodie')) {
    const pocket = shade(color, 0.1);
    return (
      <G>
        <Path d={torsoPath(g, 3, 210, hemHalf + 2)} fill={grad} stroke={edge(color)} strokeWidth={1.3} strokeLinejoin="round" />
        <Path d={`M${100 - hemHalf} 207 L${100 + hemHalf} 207`} stroke={shade(color, 0.22)} strokeWidth={5} opacity={0.55} strokeLinecap="round" />
        <Path d="M78 190 L122 190 L126 206 L74 206 Z" fill={pocket} stroke={edge(color)} strokeWidth={1.1} strokeLinejoin="round" opacity={0.95} />
        {sleeveSet(c, wave, 0.94, 4, color, 0.1)}
        <Neckline c={c} color={color} depth={12} rim={7} />
        <Path d="M93 156 L92 176" stroke={lighten(color, 0.55)} strokeWidth={1.8} strokeLinecap="round" />
        <Path d="M107 156 L108 176" stroke={lighten(color, 0.55)} strokeWidth={1.8} strokeLinecap="round" />
      </G>
    );
  }
  if (has(ls, 'top_shirt')) {
    return (
      <G>
        <Path d={torsoPath(g, 2, 206, hemHalf + 1)} fill={grad} stroke={edge(color)} strokeWidth={1.3} strokeLinejoin="round" />
        <Path d="M100 152 L100 205" stroke={shade(color, 0.28)} strokeWidth={1.3} opacity={0.7} />
        {[162, 175, 188, 200].map((y) => (
          <Circle key={y} cx={100} cy={y} r={1.7} fill={lighten(color, 0.7)} stroke={edge(color)} strokeWidth={0.6} />
        ))}
        {sleeveSet(c, wave, 0.94, 2.5, color, 0.08)}
        <Neckline c={c} color={color} depth={7} rim={0} />
        {has(ls, 'top_shirt_collar') ? (
          <G>
            <Path d="M86 144 L100 160 L96 146 Z" fill={lighten(color, 0.4)} stroke={edge(color)} strokeWidth={1} strokeLinejoin="round" />
            <Path d="M114 144 L100 160 L104 146 Z" fill={lighten(color, 0.4)} stroke={edge(color)} strokeWidth={1} strokeLinejoin="round" />
          </G>
        ) : null}
      </G>
    );
  }
  // sweater
  const band = shade(color, 0.14);
  return (
    <G>
      <Path d={torsoPath(g, 4, 211, hemHalf + 3)} fill={grad} stroke={edge(color)} strokeWidth={1.3} strokeLinejoin="round" />
      <Path d={`M${100 - hemHalf - 3} 206 Q100 212 ${100 + hemHalf + 3} 206 L${100 + hemHalf + 3} 210 Q100 216 ${100 - hemHalf - 3} 210 Z`} fill={band} opacity={0.85} />
      {[-18, -9, 0, 9, 18].map((x) => (
        <Path key={x} d={`M${100 + x} 150 L${100 + x} 168`} stroke={shade(color, 0.2)} strokeWidth={1.2} opacity={0.13} strokeLinecap="round" />
      ))}
      {sleeveSet(c, wave, 0.95, 4, color, 0.1)}
      <Neckline c={c} color={color} depth={9} rim={6} />
    </G>
  );
}

/** Малгайтай цамцны хүзүүнд ардаас харагдах хоолой. Толгойн ард зурна. */
function HoodBack({ c, item }: { c: Ctx; item: CatalogItem }): ReactElement | null {
  if (!has(item.layers2d, 'top_hoodie_hood')) return null;
  const color = clothColor(item);
  return (
    <Path
      d="M64 148 Q62 128 82 124 L118 124 Q138 128 136 148 Q100 168 64 148 Z"
      fill={c.grad(`hd${color}`, shade(color, 0.08))}
      stroke={edge(color)}
      strokeWidth={1.2}
    />
  );
}

// ---------- Өмд, банзал ----------

function BottomBody({ c, item }: { c: Ctx; item: CatalogItem }): ReactElement {
  const { g } = c;
  const color = clothColor(item);
  const grad = c.grad(`b${color}`, color);
  const ls = item.layers2d;

  if (has(ls, 'bottom_skirt')) {
    const hem = 246;
    const flare = g.hw + 15;
    return (
      <G>
        <Path
          d={`M${100 - g.ww - 1} 196 L${100 + g.ww + 1} 196 C${100 + g.hw + 4} 210 ${100 + flare - 2} 232 ${100 + flare} ${hem} Q100 ${hem + 8} ${100 - flare} ${hem} C${100 - flare + 2} 232 ${100 - g.hw - 4} 210 ${100 - g.ww - 1} 196 Z`}
          fill={grad}
          stroke={edge(color)}
          strokeWidth={1.3}
          strokeLinejoin="round"
        />
        <Path d={`M${100 - g.ww - 1} 196 L${100 + g.ww + 1} 196 L${100 + g.ww + 2} 203 L${100 - g.ww - 2} 203 Z`} fill={shade(color, 0.14)} opacity={0.75} />
        {[-26, -13, 0, 13, 26].map((x) => (
          <Path key={x} d={`M${100 + x * 0.55} 206 Q${100 + x * 0.9} 228 ${100 + x * 1.18} ${hem + 3}`} stroke={shade(color, 0.3)} strokeWidth={1.4} opacity={0.2} fill="none" strokeLinecap="round" />
        ))}
      </G>
    );
  }

  const jeans = has(ls, 'bottom_jeans');
  const legCol = grad;
  return (
    <G>
      {[-1, 1].map((s) => (
        <G key={s}>
          <Path d={`M${100 + s * g.lx} 212 L${100 + s * g.lx} 262`} stroke={edge(color)} strokeWidth={g.legW + 4.6} strokeLinecap="butt" />
          <Path d={`M${100 + s * g.lx} 212 L${100 + s * g.lx} 262`} stroke={legCol} strokeWidth={g.legW + 3} strokeLinecap="butt" />
          <Path d={`M${100 + s * g.lx} 256 L${100 + s * g.lx} 262`} stroke={shade(color, 0.2)} strokeWidth={g.legW + 3} strokeLinecap="butt" opacity={0.5} />
          {jeans ? (
            <Path d={`M${100 + s * g.lx - 3} 232 L${100 + s * g.lx - 1} 244`} stroke={lighten(color, 0.4)} strokeWidth={2.4} opacity={0.35} strokeLinecap="round" />
          ) : null}
        </G>
      ))}
      <Path
        d={`M${100 - g.ww - 1.5} 195 L${100 + g.ww + 1.5} 195 C${100 + g.hw + 3} 205 ${100 + g.hw + 3} 214 ${100 + g.hw + 3} 224 L${100 - g.hw - 3} 224 C${100 - g.hw - 3} 214 ${100 - g.hw - 3} 205 ${100 - g.ww - 1.5} 195 Z`}
        fill={grad}
        stroke={edge(color)}
        strokeWidth={1.3}
        strokeLinejoin="round"
      />
      <Path d="M100 206 L100 230" stroke={shade(color, 0.3)} strokeWidth={1.3} opacity={0.5} />
      <Path d={`M${100 - g.ww - 1} 199 L${100 + g.ww + 1} 199`} stroke={shade(color, 0.3)} strokeWidth={jeans ? 1.6 : 1.1} opacity={0.5} strokeDasharray={jeans ? '3 2' : undefined} />
      {jeans ? (
        <G>
          <Path d={`M${100 - g.hw + 3} 203 Q${100 - g.hw + 12} 212 ${100 - g.hw + 18} 205`} stroke={lighten(color, 0.45)} strokeWidth={1.2} fill="none" opacity={0.6} strokeDasharray="2.5 2" />
          <Path d={`M${100 + g.hw - 3} 203 Q${100 + g.hw - 12} 212 ${100 + g.hw - 18} 205`} stroke={lighten(color, 0.45)} strokeWidth={1.2} fill="none" opacity={0.6} strokeDasharray="2.5 2" />
        </G>
      ) : null}
    </G>
  );
}

// ---------- Дээл ----------

function sashColorFor(body: string, silk: boolean): string {
  if (silk) return luma(body) > 0.7 ? RED : GOLD;
  const dark = luma(body);
  if (body === clothingColors.red || body === clothingColors.maroon) return GOLD;
  return dark < 0.2 ? GOLD : RED;
}

function DeelBody({ c, item, wave }: { c: Ctx; item: CatalogItem; wave: 0 | 1 | null }): ReactElement {
  const { g } = c;
  const color = clothColor(item);
  const grad = c.grad(`d${color}`, color);
  const silk = has(item.layers2d, 'deel_silk_body');
  const trim = silk ? (luma(color) > 0.75 ? RED : GOLD) : mix(color, '#ffffff', 0.45);
  const sash = sashColorFor(color, silk);
  const hemHalf = g.hw + 13;
  const wx = g.ww + 3;
  return (
    <G>
      <Path d={torsoPath(g, 3, 258, hemHalf)} fill={grad} stroke={edge(color)} strokeWidth={1.3} strokeLinejoin="round" />
      {silk
        ? [
            [78, 226],
            [122, 226],
            [100, 238],
            [70, 246],
            [130, 246],
            [100, 214],
          ].map(([x, y], i) => (
            <G key={i} opacity={0.2}>
              <Circle cx={x} cy={y} r={5.5} stroke={lighten(color, 0.6)} strokeWidth={1.4} fill="none" />
              <Circle cx={x} cy={y} r={1.8} fill={lighten(color, 0.6)} />
            </G>
          ))
        : null}
      {/* гэдрэг: нэг талдаа хөндлөн давхарласан угалз */}
      <Path
        d={`M97 150 C100 168 ${100 - wx - 1} 172 ${100 - wx - 2} 192 L${100 - hemHalf + 3} 256`}
        stroke={trim}
        strokeWidth={silk ? 3.4 : 2.6}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {[164, 174, 183].map((y, i) => (
        <Circle key={y} cx={100 - (2 + i * 6) - 3} cy={y} r={1.9} fill={silk ? GOLD : lighten(color, 0.6)} stroke={edge(color)} strokeWidth={0.5} />
      ))}
      {/* хормой */}
      <Path
        d={`M${100 - hemHalf + 1} 252 Q100 262 ${100 + hemHalf - 1} 252`}
        stroke={trim}
        strokeWidth={silk ? 4 : 3}
        fill="none"
        strokeLinecap="round"
      />
      {/* бүс */}
      <Path
        d={`M${100 - wx - 3} 191 L${100 + wx + 3} 191 L${100 + wx + 3} 203 L${100 - wx - 3} 203 Z`}
        fill={c.grad(`sash${sash}`, sash)}
        stroke={edge(sash)}
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
      <Path d="M107 201 L112 226 L106 223 L103 228 L103 203 Z" fill={shade(sash, 0.12)} stroke={edge(sash)} strokeWidth={0.9} strokeLinejoin="round" />
      {/* ханцуй */}
      {sleeveSet(c, wave, 0.96, 6, color, 0.14)}
      {/* зах */}
      <Path
        d="M84 143 Q100 156 116 143 L116 150 Q100 163 84 150 Z"
        fill={silk ? lighten(color, 0.05) : lighten(color, 0.1)}
        stroke={trim}
        strokeWidth={silk ? 2.4 : 1.8}
        strokeLinejoin="round"
      />
    </G>
  );
}

// ---------- Гутал ----------

function footPath(cx: number, dir: -1 | 1): string {
  const x = (n: number) => (cx + dir * n).toFixed(1);
  return [
    `M${x(-10)} 266`,
    `L${x(7)} 266`,
    `C${x(17)} 266 ${x(21)} 273 ${x(20)} 278`,
    `Q${x(20)} 283 ${x(15)} 283`,
    `L${x(-8)} 283`,
    `Q${x(-12)} 283 ${x(-12)} 279`,
    'Z',
  ].join(' ');
}

function Shoes({ c, item }: { c: Ctx; item: CatalogItem }): ReactElement {
  const { g } = c;
  const color = clothColor(item);
  const grad = c.grad(`sh${color}`, color);
  const ls = item.layers2d;
  return (
    <G>
      {([-1, 1] as const).map((s) => {
        const cx = 100 + s * g.lx;
        const x = (n: number) => (cx + s * n).toFixed(1);
        if (has(ls, 'shoes_sneakers')) {
          return (
            <G key={s}>
              <Path d={footPath(cx, s)} fill={grad} stroke={edge(color)} strokeWidth={1.3} strokeLinejoin="round" />
              <Path d={`M${x(-12)} 279 L${x(20)} 279 Q${x(20)} 284 ${x(15)} 284 L${x(-8)} 284 Q${x(-12)} 284 ${x(-12)} 280 Z`} fill={luma(color) > 0.8 ? '#E4E1DA' : '#F5F3EE'} stroke={edge('#D8D4CC')} strokeWidth={1} strokeLinejoin="round" />
              <Path d={`M${x(8)} 269 Q${x(15)} 270 ${x(18)} 277`} stroke={lighten(color, 0.55)} strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.7} />
              {[-3, 2].map((o) => (
                <Path key={o} d={`M${x(o - 1)} 268 L${x(o + 2)} 271`} stroke={luma(color) > 0.8 ? '#B9B4AA' : '#F5F3EE'} strokeWidth={1.4} strokeLinecap="round" />
              ))}
            </G>
          );
        }
        if (has(ls, 'shoes_boots')) {
          return (
            <G key={s}>
              <Path
                d={`M${x(-9)} 252 L${x(9)} 252 L${x(9)} 266 C${x(18)} 267 ${x(22)} 273 ${x(21)} 279 Q${x(21)} 284 ${x(16)} 284 L${x(-9)} 284 Q${x(-13)} 284 ${x(-13)} 280 L${x(-13)} 266 Z`}
                fill={grad}
                stroke={edge(color)}
                strokeWidth={1.3}
                strokeLinejoin="round"
              />
              <Path d={`M${x(-9.5)} 252 L${x(9.5)} 252`} stroke={shade(color, 0.25)} strokeWidth={4} strokeLinecap="round" opacity={0.7} />
              <Path d={`M${x(-13)} 280 L${x(21)} 280 Q${x(21)} 285 ${x(16)} 285 L${x(-9)} 285 Q${x(-13)} 285 ${x(-13)} 281 Z`} fill={shade(color, 0.42)} />
              <Path d={`M${x(-7)} 262 L${x(7)} 262`} stroke={lighten(color, 0.35)} strokeWidth={1.4} opacity={0.55} strokeLinecap="round" />
            </G>
          );
        }
        // монгол гутал: өндөр, хөл нь дээш мурийсан
        const trim = has(ls, 'shoes_gutal_trim');
        const tc = luma(color) > 0.55 ? RED : GOLD;
        return (
          <G key={s}>
            <Path
              d={`M${x(-10)} 243 L${x(10)} 243 L${x(10.5)} 266 C${x(17)} 267 ${x(22)} 271 ${x(24)} 267 C${x(25)} 275 ${x(23)} 283 ${x(15)} 283 L${x(-9)} 283 Q${x(-13)} 283 ${x(-13)} 279 L${x(-12)} 266 Z`}
              fill={grad}
              stroke={edge(color)}
              strokeWidth={1.3}
              strokeLinejoin="round"
            />
            <Path d={`M${x(-10.5)} 243 L${x(10.5)} 243`} stroke={trim ? tc : shade(color, 0.25)} strokeWidth={4} strokeLinecap="round" />
            <Path d={`M${x(-12)} 279 L${x(23)} 279 Q${x(23)} 284 ${x(16)} 284 L${x(-9)} 284 Q${x(-13)} 284 ${x(-13)} 280 Z`} fill={shade(color, 0.4)} />
            {trim ? (
              <G>
                <Path d={`M${x(11)} 271 C${x(16)} 268 ${x(20)} 271 ${x(20)} 275`} stroke={tc} strokeWidth={1.8} fill="none" strokeLinecap="round" />
                <Path d={`M${x(-9)} 256 Q${x(0)} 252 ${x(9)} 256`} stroke={tc} strokeWidth={1.6} fill="none" strokeLinecap="round" />
                <Circle cx={Number(x(-1))} cy={266} r={2} fill={tc} />
              </G>
            ) : null}
          </G>
        );
      })}
    </G>
  );
}

function BareFeet({ c }: { c: Ctx }): ReactElement {
  const { g } = c;
  const sk = c.grad('skinB', c.skin);
  return (
    <G>
      {([-1, 1] as const).map((s) => (
        <Path key={s} d={footPath(100 + s * g.lx, s)} fill={sk} stroke={shade(c.skin, 0.2)} strokeWidth={0.8} strokeLinejoin="round" />
      ))}
    </G>
  );
}

// ---------- Үс ----------

interface HairParts {
  back: ReactElement[];
  mid: ReactElement[];
  front: ReactElement[];
}

function hairParts(c: Ctx, style: HairStyle): HairParts {
  const hc = c.hair;
  const gr = c.grad('hair', hc);
  const e = edge(hc);
  const sheen = lighten(hc, 0.4);
  const shine = (d: string) => <Path key={`sh${d.length}`} d={d} stroke={sheen} strokeWidth={4.5} strokeLinecap="round" fill="none" opacity={0.3} />;
  const P = (key: string, d: string) => <Path key={key} d={d} fill={gr} stroke={e} strokeWidth={1.2} strokeLinejoin="round" />;
  const back: ReactElement[] = [];
  const mid: ReactElement[] = [];
  const front: ReactElement[] = [];

  switch (style) {
    case 'hair1':
      front.push(
        P('f', 'M49 95 C42 56 66 31 100 31 C134 31 158 56 151 95 C149 82 145 73 138 68 C128 78 108 74 96 62 C90 72 72 78 62 70 C55 76 51 85 49 95 Z'),
        shine('M66 52 Q84 40 106 42'),
      );
      break;
    case 'hair2':
      front.push(
        P('f', 'M48 106 C40 56 66 29 100 29 C134 29 160 56 152 106 C151 90 148 78 141 68 C122 68 104 60 92 50 C88 66 72 76 58 78 C53 86 50 96 48 106 Z'),
        shine('M64 50 Q84 36 108 38'),
      );
      break;
    case 'hair3':
      back.push(P('b', 'M42 108 C36 56 66 30 100 30 C134 30 164 56 158 108 L160 146 Q150 158 136 152 L64 152 Q50 158 40 146 Z'));
      front.push(
        P('f', 'M48 100 C44 56 68 32 100 32 C132 32 156 56 152 100 C146 86 132 80 100 78 C68 80 54 86 48 100 Z'),
        shine('M62 52 Q82 40 104 42'),
      );
      break;
    case 'hair4':
      back.push(P('b', 'M41 106 C35 56 66 30 100 30 C134 30 165 56 159 106 L164 190 Q162 208 148 206 L52 206 Q38 208 36 190 Z'));
      front.push(
        P('f', 'M47 112 C40 56 66 29 100 29 C134 29 160 56 153 112 C152 92 148 78 141 68 C122 68 104 60 92 50 C88 66 72 76 58 78 C53 88 49 100 47 112 Z'),
        shine('M64 50 Q84 36 108 38'),
      );
      break;
    case 'hair5': {
      back.push(P('t', 'M132 60 C168 52 184 96 168 134 C164 146 158 154 154 164 C150 140 154 112 138 88 Z'));
      front.push(
        P('f', 'M49 96 C42 56 66 30 100 30 C134 30 158 56 151 96 C148 82 142 72 134 66 C122 76 106 72 98 60 C90 72 72 78 62 70 C55 76 51 86 49 96 Z'),
        <Circle key="tie" cx={140} cy={68} r={5.5} fill={RED} stroke={edge(RED)} strokeWidth={1} />,
        shine('M66 50 Q84 38 106 40'),
      );
      break;
    }
    case 'hair6': {
      const braid = (side: -1 | 1) => {
        const out: ReactElement[] = [];
        const x0 = 100 + side * 53;
        for (let i = 0; i < 6; i++) {
          const y = 112 + i * 15;
          const off = (i % 2 === 0 ? -1 : 1) * 2.5;
          out.push(<Ellipse key={`${side}${i}`} cx={x0 + side * (i * 1.4) + off} cy={y} rx={9 - i * 0.5} ry={8.5} fill={gr} stroke={e} strokeWidth={1} />);
        }
        out.push(<Circle key={`tie${side}`} cx={x0 + side * 8.4} cy={202} r={4.6} fill={RED} stroke={edge(RED)} strokeWidth={1} />);
        return out;
      };
      mid.push(...braid(-1), ...braid(1));
      front.push(
        P('f', 'M48 102 C40 56 66 29 100 29 C134 29 160 56 152 102 C148 84 130 62 100 56 C70 62 52 84 48 102 Z'),
        <Path key="part" d="M100 56 L100 33" stroke={e} strokeWidth={1.3} opacity={0.5} />,
        shine('M64 50 Q84 38 106 40'),
      );
      break;
    }
    case 'hair7': {
      const dots: [number, number, number][] = [
        [56, 72, 20],
        [76, 48, 21],
        [102, 40, 22],
        [128, 48, 21],
        [146, 72, 20],
        [48, 98, 14],
        [152, 98, 14],
      ];
      back.push(...dots.map(([x, y, r], i) => <Circle key={`b${i}`} cx={x} cy={y} r={r} fill={gr} stroke={e} strokeWidth={1.1} />));
      const fringe: [number, number][] = [
        [66, 64],
        [82, 58],
        [100, 56],
        [118, 58],
        [134, 64],
      ];
      front.push(
        ...fringe.map(([x, y], i) => <Circle key={`c${i}`} cx={x} cy={y} r={11.5} fill={gr} stroke={e} strokeWidth={1} />),
        shine('M70 44 Q92 34 118 40'),
      );
      break;
    }
    case 'hair8':
    default:
      back.push(
        <Circle key="bun" cx={100} cy={24} r={17} fill={gr} stroke={e} strokeWidth={1.2} />,
        <Path key="bunl" d="M90 18 Q100 12 110 18" stroke={sheen} strokeWidth={3} fill="none" opacity={0.35} strokeLinecap="round" />,
      );
      front.push(
        P('f', 'M49 98 C42 56 66 32 100 32 C134 32 158 56 151 98 C147 78 128 58 100 56 C72 58 53 78 49 98 Z'),
        <Path key="band" d="M80 38 Q100 31 120 38" stroke={RED} strokeWidth={4} fill="none" strokeLinecap="round" />,
        shine('M64 52 Q82 42 104 44'),
      );
      break;
  }
  return { back, mid, front };
}

// ---------- Нүүр ----------

function Face({ c, happy }: { c: Ctx; happy: boolean }): ReactElement {
  const { cfg } = c;
  const sk = c.grad('skinF', c.skin);
  const young = cfg.age === 'young';
  const mature = cfg.age === 'mature';
  const er = young ? 8.6 : mature ? 7 : 7.8;
  const eh = er * 1.28;
  const iris = eyeColors[cfg.eyes];
  const brow = shade(c.hair, 0.3);
  const lashW = young ? 2.6 : 2.9;
  const fem = c.g.female;

  const eye = (cx: number, side: -1 | 1) => {
    const cy = 100;
    return (
      <G key={cx}>
        <Ellipse cx={cx} cy={cy} rx={er} ry={eh} fill={`url(#${c.uid}-iris)`} />
        <Ellipse cx={cx} cy={cy + 1.5} rx={er * 0.55} ry={eh * 0.58} fill={shade(iris, 0.45)} opacity={0.85} />
        <Circle cx={cx - er * 0.32} cy={cy - eh * 0.34} r={er * 0.34} fill="#FFFFFF" />
        <Circle cx={cx + er * 0.34} cy={cy + eh * 0.32} r={er * 0.17} fill="#FFFFFF" opacity={0.9} />
        <Path
          d={`M${cx - er - 1.2} ${cy - eh * 0.55} Q${cx} ${cy - eh - 3.6} ${cx + er + 1.2} ${cy - eh * 0.55}`}
          stroke={INK}
          strokeWidth={lashW}
          strokeLinecap="round"
          fill="none"
        />
        {fem ? (
          <Path
            d={`M${cx + side * (er + 0.6)} ${cy - eh * 0.6} L${cx + side * (er + 4.4)} ${cy - eh * 0.9}`}
            stroke={INK}
            strokeWidth={1.9}
            strokeLinecap="round"
          />
        ) : null}
        <Path
          d={`M${cx - 10} ${cy - eh - 9} Q${cx} ${cy - eh - 13 + (side === -1 ? 0 : 0)} ${cx + 10} ${cy - eh - 8.5}`}
          stroke={brow}
          strokeWidth={mature ? 3.8 : fem ? 2.6 : 3.4}
          strokeLinecap="round"
          fill="none"
        />
      </G>
    );
  };

  return (
    <G>
      {/* чих */}
      <Ellipse cx={53} cy={99} rx={7.5} ry={10} fill={sk} stroke={shade(c.skin, 0.2)} strokeWidth={0.9} />
      <Ellipse cx={147} cy={99} rx={7.5} ry={10} fill={sk} stroke={shade(c.skin, 0.2)} strokeWidth={0.9} />
      <Ellipse cx={53.5} cy={100} rx={3} ry={5} fill={shade(c.skin, 0.2)} opacity={0.3} />
      <Ellipse cx={146.5} cy={100} rx={3} ry={5} fill={shade(c.skin, 0.2)} opacity={0.3} />
      {/* нүүр */}
      <Path
        d="M52 92 C52 56 74 44 100 44 C126 44 148 56 148 92 C148 118 128 138 100 138 C72 138 52 118 52 92 Z"
        fill={sk}
        stroke={shade(c.skin, 0.16)}
        strokeWidth={0.9}
      />
      <Ellipse cx={100} cy={132} rx={26} ry={6.5} fill={shade(c.skin, 0.25)} opacity={0.18} />
      {/* хацны улаан */}
      <Ellipse cx={71} cy={113} rx={9.5} ry={5.5} fill="#F2748C" opacity={young ? 0.38 : 0.28} />
      <Ellipse cx={129} cy={113} rx={9.5} ry={5.5} fill="#F2748C" opacity={young ? 0.38 : 0.28} />
      {eye(78, -1)}
      {eye(122, 1)}
      {/* хамар */}
      <Path d="M97.5 112 Q100 115 102.5 112" stroke={shade(c.skin, 0.34)} strokeWidth={1.9} strokeLinecap="round" fill="none" />
      {/* ам */}
      {happy ? (
        <G>
          <Path d="M87 118 Q100 136 113 118 Q100 122 87 118 Z" fill="#8E3A3F" stroke="#7A2C34" strokeWidth={1.4} strokeLinejoin="round" />
          <Path d="M92 126 Q100 131 108 126 Q100 124 92 126 Z" fill="#E98A93" />
        </G>
      ) : (
        <Path d="M90 118.5 Q100 127 110 118.5" stroke="#9A4750" strokeWidth={2.7} strokeLinecap="round" fill="none" />
      )}
      {mature ? (
        <G opacity={0.22}>
          <Path d="M82 112 Q80 120 84 126" stroke={shade(c.skin, 0.5)} strokeWidth={1.4} fill="none" strokeLinecap="round" />
          <Path d="M118 112 Q120 120 116 126" stroke={shade(c.skin, 0.5)} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        </G>
      ) : null}
    </G>
  );
}

// ---------- Бүхэл дүр ----------

export function avatarDefs(c: Ctx): ReactElement {
  const iris = eyeColors[c.cfg.eyes];
  const sk = c.skin;
  return (
    <Defs>
      <LinearGradient id={`${c.uid}-skinB`} x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor={lighten(sk, 0.1)} />
        <Stop offset="1" stopColor={shade(sk, 0.1)} />
      </LinearGradient>
      <RadialGradient id={`${c.uid}-skinF`} cx="0.45" cy="0.38" rx="0.7" ry="0.7">
        <Stop offset="0" stopColor={lighten(sk, 0.22)} />
        <Stop offset="0.6" stopColor={sk} />
        <Stop offset="1" stopColor={shade(sk, 0.14)} />
      </RadialGradient>
      <LinearGradient id={`${c.uid}-iris`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={shade(iris, 0.3)} />
        <Stop offset="1" stopColor={lighten(iris, 0.28)} />
      </LinearGradient>
      <RadialGradient id={`${c.uid}-ground`} cx="0.5" cy="0.5" rx="0.5" ry="0.5">
        <Stop offset="0" stopColor="#3C4A48" stopOpacity={0.22} />
        <Stop offset="1" stopColor="#3C4A48" stopOpacity={0} />
      </RadialGradient>
      {c.defs}
    </Defs>
  );
}

export interface DrawOptions {
  items: CatalogItem[];
  wave: 0 | 1 | null;
  happy: boolean;
}

/** Бүх давхаргыг доороос дээш дарааллаар. Gradient-ийг өмнө нь `ctx.grad`-аар бүртгэнэ, тиймээс defs-ийг сүүлд авна. */
export function drawAvatar(c: Ctx, o: DrawOptions): { body: ReactElement; defs: ReactElement } {
  const byCat = (cat: CatalogItem['category']) => o.items.find((i) => i.category === cat);
  const deel = byCat('deel');
  const top = byCat('top');
  const bottom = byCat('bottom');
  const shoes = byCat('shoes');
  const hair = hairParts(c, c.cfg.hairStyle);

  // Gradient-ийг defs-д бүртгэхийн тулд хэсэг бүрийг шууд дуудна (JSX-ээр хойш нь зурагдахгүй).
  const parts: ReactElement[] = [
    <Ellipse key="gr" cx={100} cy={282} rx={62} ry={9} fill={`url(#${c.uid}-ground)`} />,
    <G key="hb">{hair.back}</G>,
    Legs({ c }),
    shoes ? Shoes({ c, item: shoes }) : BareFeet({ c }),
    deel ? <G key="nb" /> : bottom ? BottomBody({ c, item: bottom }) : BaseShorts({ c }),
    Neck({ c }),
  ];
  if (top) {
    const hood = HoodBack({ c, item: top });
    if (hood) parts.push(hood);
  }
  if (deel) parts.push(DeelBody({ c, item: deel, wave: o.wave }));
  else if (top) parts.push(TopBody({ c, item: top, wave: o.wave }));
  else parts.push(BaseTop({ c }), ArmSkin({ c, side: -1, wave: null }), ArmSkin({ c, side: 1, wave: o.wave }));
  if (deel || top) parts.push(HandsOnly({ c, wave: o.wave }));
  parts.push(<G key="hm">{hair.mid}</G>, Face({ c, happy: o.happy }), <G key="hf">{hair.front}</G>);
  const body = (
    <G>
      {parts.map((part, i) => (
        <G key={i}>{part}</G>
      ))}
    </G>
  );
  return { body, defs: avatarDefs(c) };
}

/** Гарыг ханцуйн дор нуугдсан хэсэгтэй нь хамт: ханцуйн төгсгөлд гарын алга. */
function HandsOnly({ c, wave }: { c: Ctx; wave: 0 | 1 | null }): ReactElement {
  const sk = c.grad('skinB', c.skin);
  return (
    <G>
      {([-1, 1] as const).map((side) => {
        const pts = armPoints(c.g, side, side === 1 ? wave : null);
        const end = pts[pts.length - 1] as Pt;
        return <Circle key={side} cx={end[0]} cy={end[1] + 2} r={c.g.armW * 0.62} fill={sk} stroke={shade(c.skin, 0.18)} strokeWidth={0.7} />;
      })}
    </G>
  );
}

// ---------- Барааны дүрс (дэлгүүрийн карт) ----------

const ICON_BOX: Record<CatalogItem['category'], string> = {
  deel: '20 134 160 134',
  top: '28 138 144 84',
  bottom: '40 188 120 90',
  shoes: '34 238 132 52',
};

export function iconViewBox(cat: CatalogItem['category']): string {
  return ICON_BOX[cat];
}

/** Барааг дангаар нь (нүүр, биегүй) зурна. */
export function drawItemIcon(uid: string, item: CatalogItem): { body: ReactElement; defs: ReactElement } {
  const cfg: AvatarConfig = {
    version: 1,
    gender: 'male',
    age: 'adult',
    body: 'medium',
    skin: 'skin2',
    hairStyle: 'hair1',
    hairColor: 'black',
    eyes: 'dark',
  };
  const c = makeCtx(uid, cfg);
  let body: ReactElement;
  switch (item.category) {
    case 'deel':
      body = DeelBody({ c, item, wave: null });
      break;
    case 'top':
      body = (
        <G>
          {HoodBack({ c, item })}
          {TopBody({ c, item, wave: null })}
        </G>
      );
      break;
    case 'bottom':
      body = BottomBody({ c, item });
      break;
    default:
      body = Shoes({ c, item });
  }
  return { body, defs: avatarDefs(c) };
}
