// Интрогийн 2D дүрслэл: монгол гэрийн дотор (ger-design 2-р хэсэг) ба дээлтэй дүр.
// Давхаргууд (өрөө, гэрэл, бие, гар) нэг координатын системтэй (390 × 844) тул тус тусдаа хөдөлгөж болно.
import type { ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';

import { gerArt as g } from '../theme';

export const SCENE_W = 390;
export const SCENE_H = 844;

/** Сценийг (slice) дэлгэцэнд тааруулсан масштаб, шилжилт. Бөмбөлөг, цаасыг сценийн координатад холбоход. */
export function sceneFit(width: number, height: number): { k: number; ox: number; oy: number } {
  const k = Math.max(width / SCENE_W, height / SCENE_H);
  return { k, ox: (width - SCENE_W * k) / 2, oy: (height - SCENE_H * k) / 2 };
}

/** Дүрийн байрлал (хөл дундаа) ба масштаб. */
export const FIGURE = { x: 250, y: 690, scale: 1.05 } as const;
const FIG = `translate(${FIGURE.x} ${FIGURE.y}) scale(${FIGURE.scale})`;

function Layer({ children }: { children: ReactNode }) {
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} preserveAspectRatio="xMidYMid slice">
      {children}
    </Svg>
  );
}

const UNI_ENDS = [-30, 10, 50, 90, 130, 170, 210, 250, 290, 330, 370, 410, 450, 490];

/** Гэрийн дотор: тооно, унь, хана, хоёр багана, зуух, хоймор, хивс. Жижиг зүйлгүй, цэвэр. */
export function GerRoom() {
  const lattice: ReactNode[] = [];
  for (let i = -8; i < 12; i += 1) {
    const x = i * 48;
    lattice.push(
      <Line key={`a${i}`} x1={x} y1={318} x2={x + 150} y2={640} stroke={g.woodLight} strokeWidth={3} opacity={0.7} />,
      <Line key={`b${i}`} x1={x + 150} y1={318} x2={x} y2={640} stroke={g.woodLight} strokeWidth={3} opacity={0.7} />,
    );
  }
  return (
    <Layer>
      {/* дээвэр (эсгий) ба унь */}
      <Rect x={0} y={0} width={SCENE_W} height={330} fill={g.feltShade} />
      {UNI_ENDS.map((x) => (
        <Line key={x} x1={195} y1={110} x2={x} y2={322} stroke={g.woodLight} strokeWidth={4} />
      ))}
      {/* тооно: хорол, дундуур нь тэнгэр */}
      <Ellipse cx={195} cy={110} rx={74} ry={44} fill={g.wood} />
      <Ellipse cx={195} cy={110} rx={60} ry={34} fill={g.sky} />
      <Line x1={135} y1={110} x2={255} y2={110} stroke={g.wood} strokeWidth={6} />
      <Line x1={195} y1={76} x2={195} y2={144} stroke={g.wood} strokeWidth={6} />
      {/* хана: торон хана, улаан туузтай */}
      <Rect x={0} y={318} width={SCENE_W} height={322} fill={g.felt} />
      {lattice}
      <Rect x={0} y={312} width={SCENE_W} height={14} fill={g.red} />
      <Rect x={0} y={626} width={SCENE_W} height={14} fill={g.wood} />
      {/* хойморын хоёр авдар */}
      <Rect x={112} y={480} width={80} height={90} rx={6} fill={g.wood} stroke={g.gold} strokeWidth={4} />
      <Rect x={198} y={480} width={80} height={90} rx={6} fill={g.wood} stroke={g.gold} strokeWidth={4} />
      {/* үзэгчийн зүүн гар = гэрийн баруун тал: эрэгтэй тал (хөхүүр) */}
      <Path d="M24 566 C24 524 72 524 72 566 L72 604 L24 604 Z" fill={g.woodLight} />
      {/* үзэгчийн баруун гар = гэрийн зүүн тал: эмэгтэй тал (шүүгээ) */}
      <Rect x={318} y={510} width={54} height={100} rx={4} fill={g.wood} />
      {/* шал, улаан хивс */}
      <Rect x={0} y={640} width={SCENE_W} height={204} fill={g.woodLight} />
      <Path d="M52 664 L338 664 L390 844 L0 844 Z" fill={g.red} />
      <Path d="M66 676 L324 676 L368 844 L22 844 Z" fill="none" stroke={g.gold} strokeWidth={4} />
      {/* яндан: зуухнаас тооно руу */}
      <Rect x={192} y={150} width={6} height={460} fill={g.chimney} />
      {/* хоёр багана: тоонотой тулж, зуухны хоёр талд. Хөх, улаан туузтай */}
      {[150, 240].map((x) => (
        <G key={x}>
          <Rect x={x - 9} y={140} width={18} height={510} fill={g.wood} />
          <Rect x={x - 9} y={340} width={18} height={10} fill={g.blue} />
          <Rect x={x - 9} y={356} width={18} height={6} fill={g.red} />
        </G>
      ))}
      {/* зуух */}
      <Rect x={160} y={600} width={70} height={56} rx={6} fill={g.stove} />
      <Rect x={176} y={622} width={38} height={24} rx={4} fill={g.gold} />
    </Layer>
  );
}

/** Тооноос орж ирсэн зөөлөн гэрэл. */
export function ToonoLight() {
  return (
    <Layer>
      <Path d="M140 130 L250 130 L370 650 L20 650 Z" fill={g.gold} opacity={0.16} />
    </Layer>
  );
}

/** Дээл, бүс, малгай, толгой. Гараа тусад нь хөдөлгөнө. */
export function FigureBody() {
  return (
    <Layer>
      <G transform={FIG}>
        <Ellipse cx={-28} cy={5} rx={26} ry={10} fill={g.ink} />
        <Ellipse cx={28} cy={5} rx={26} ry={10} fill={g.ink} />
        <Path d="M-42 -250 L42 -250 L62 0 L-62 0 Z" fill={g.blue} />
        <Path d="M-14 -250 Q26 -226 46 -176 L54 0" stroke={g.gold} strokeWidth={5} fill="none" />
        <Rect x={-55} y={-138} width={110} height={24} fill={g.red} />
        <Rect x={-8} y={-135} width={16} height={18} fill={g.gold} />
        <Rect x={-9} y={-268} width={18} height={20} fill={g.skin} />
        <Circle cx={0} cy={-296} r={35} fill={g.skin} />
        <Path d="M-30 -324 Q-28 -352 0 -378 Q28 -352 30 -324 Z" fill={g.red} />
        <Circle cx={0} cy={-379} r={6} fill={g.gold} />
        <Path d="M-37 -324 Q-27 -304 0 -304 Q27 -304 37 -324 L32 -334 Q24 -320 0 -320 Q-24 -320 -32 -334 Z" fill={g.fur} />
        <Circle cx={-12} cy={-290} r={3} fill={g.ink} />
        <Circle cx={12} cy={-290} r={3} fill={g.ink} />
        <Path d="M-10 -276 Q0 -268 10 -276" stroke={g.ink} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      </G>
    </Layer>
  );
}

/**
 * Хөөрөг зөрүүлэх: баруун гар (зүүн талд) алга дээш хөөрөг барина,
 * зүүн гар (баруун талд) баруун тохойг түшнэ.
 */
export function FigureArms() {
  return (
    <Layer>
      <G transform={FIG}>
        <Path d="M40 -238 L58 -168 L-58 -158" stroke={g.blueLight} strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Circle cx={-66} cy={-152} r={13} fill={g.skin} />
        <Path d="M-40 -238 L-62 -176 L-138 -192" stroke={g.blueLight} strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Ellipse cx={-150} cy={-194} rx={24} ry={13} fill={g.skin} />
        <Ellipse cx={-146} cy={-208} rx={7} ry={11} fill={g.skin} />
        <Rect x={-158} y={-232} width={20} height={32} rx={9} fill={g.jade} />
        <Rect x={-153} y={-242} width={10} height={12} rx={3} fill={g.gold} />
      </G>
    </Layer>
  );
}

/** Хоёр гараараа цаас өргөх (хүндэтгэл): хоёр гар урд талд, алга дээш. Цаасыг тусад нь дүрсэлнэ. */
export function FigureArmsOffering() {
  return (
    <Layer>
      <G transform={FIG}>
        <Path d="M-40 -238 L-62 -176 L-22 -168" stroke={g.blueLight} strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M40 -238 L62 -176 L22 -168" stroke={g.blueLight} strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Ellipse cx={-14} cy={-166} rx={20} ry={11} fill={g.skin} />
        <Ellipse cx={14} cy={-166} rx={20} ry={11} fill={g.skin} />
      </G>
    </Layer>
  );
}

/** Цаасны эхлэх цэг (хоёр гарын дунд), сценийн координатаар. */
export const PAPER_ORIGIN = { x: FIGURE.x, y: FIGURE.y - 175 * FIGURE.scale } as const;
