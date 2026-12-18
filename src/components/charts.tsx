// Энгийн, тайван графикууд (react-native-svg). Зөвхөн утсан дээрх өгөгдлөөс зурна.
// Цэг хоосон (null) бол шугам тасарна: "алдсан" гэж тэмдэглэхгүй.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';

import { colors, font, fonts, space } from '../theme';

export interface ChartPoint {
  value: number | null;
  /** Тэнхлэгийн шошго (заавал биш). */
  label?: string;
}

const PAD = { l: 30, r: 14, t: 12, b: 26 };

function segments(points: readonly ChartPoint[]): { i: number; v: number }[][] {
  const out: { i: number; v: number }[][] = [];
  let cur: { i: number; v: number }[] = [];
  points.forEach((p, i) => {
    if (p.value === null) {
      if (cur.length) out.push(cur);
      cur = [];
    } else {
      cur.push({ i, v: p.value });
    }
  });
  if (cur.length) out.push(cur);
  return out;
}

export function LineChart({
  points,
  min = 0,
  max,
  ticks,
  height = 150,
  color = colors.primary,
  summary,
  showLabels = 'ends',
}: {
  points: readonly ChartPoint[];
  min?: number;
  max: number;
  /** Y тэнхлэгийн шошгууд. */
  ticks?: readonly number[];
  height?: number;
  color?: string;
  /** Дэлгэц уншигчид. */
  summary: string;
  /** X шошго: зөвхөн эхний/сүүлийн, эсвэл бүгдийг. */
  showLabels?: 'ends' | 'all';
}) {
  const [w, setW] = useState(0);
  const yTicks = ticks ?? [min, (min + max) / 2, max];
  const innerW = Math.max(0, w - PAD.l - PAD.r);
  const innerH = height - PAD.t - PAD.b;
  const n = points.length;
  const x = (i: number): number => PAD.l + (n <= 1 ? innerW / 2 : (innerW * i) / (n - 1));
  const y = (v: number): number => PAD.t + innerH - ((Math.min(max, Math.max(min, v)) - min) / (max - min)) * innerH;
  const segs = segments(points);
  const lastIdx = points.reduce((acc, p, i) => (p.value === null ? acc : i), -1);

  return (
    <View
      style={{ height }}
      onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}
      accessible
      accessibilityRole="image"
      accessibilityLabel={summary}
    >
      {w > 0 ? (
        <Svg width={w} height={height}>
          {yTicks.map((t) => (
            <Line key={t} x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} stroke={colors.border} strokeWidth={1} />
          ))}
          {yTicks.map((t) => (
            <SvgText key={`l${t}`} x={PAD.l - 8} y={y(t) + 4} fontSize={11} fontFamily={fonts.regular} fill={colors.muted} textAnchor="end">
              {Number.isInteger(t) ? t : t.toFixed(1)}
            </SvgText>
          ))}
          {segs.map((seg) => {
            const first = seg[0];
            const last = seg[seg.length - 1];
            if (!first || !last) return null;
            const line = seg.map((p, k) => `${k === 0 ? 'M' : 'L'}${x(p.i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');
            const area = `${line} L${x(last.i).toFixed(1)} ${y(min)} L${x(first.i).toFixed(1)} ${y(min)} Z`;
            return seg.length > 1 ? (
              <G key={first.i}>
                <Path d={area} fill={colors.accent} opacity={0.22} />
                <Path d={line} stroke={color} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </G>
            ) : null;
          })}
          {points.map((p, i) =>
            p.value === null ? null : (
              <Circle
                key={`d${i}`}
                cx={x(i)}
                cy={y(p.value)}
                r={i === lastIdx ? 6 : 4}
                fill={i === lastIdx ? color : colors.card}
                stroke={color}
                strokeWidth={2.5}
              />
            ),
          )}
          {points.map((p, i) => {
            const show = showLabels === 'all' || i === 0 || i === n - 1;
            if (!p.label || !show) return null;
            const anchor = i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle';
            return (
              <SvgText
                key={`x${i}`}
                x={anchor === 'start' ? PAD.l - 6 : anchor === 'end' ? w - PAD.r + 6 : x(i)}
                y={height - 6}
                fontSize={11}
                fontFamily={fonts.regular}
                fill={colors.muted}
                textAnchor={anchor}
              >
                {p.label}
              </SvgText>
            );
          })}
        </Svg>
      ) : null}
    </View>
  );
}

/** Жижиг шугам (шошгогүй): тестийн картанд. */
export function Sparkline({ values, max, width = 84, height = 32 }: { values: readonly number[]; max: number; width?: number; height?: number }) {
  if (values.length < 2) return null;
  const px = 4;
  const x = (i: number): number => px + ((width - 2 * px) * i) / (values.length - 1);
  const y = (v: number): number => 4 + (height - 8) - (Math.min(max, Math.max(0, v)) / max) * (height - 8);
  const d = values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const lastV = values[values.length - 1] ?? 0;
  return (
    <Svg width={width} height={height} accessibilityElementsHidden>
      <Path d={d} stroke={colors.primary} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={x(values.length - 1)} cy={y(lastV)} r={4} fill={colors.primary} />
    </Svg>
  );
}

/** Өмнө / дараа гэсэн хоёр хэвтээ тулгуур (1–5). */
export function BeforeAfter({ before, after, beforeLabel, afterLabel }: { before: number; after: number; beforeLabel: string; afterLabel: string }) {
  const bar = (label: string, v: number, tone: string) => (
    <View style={s.baRow}>
      <Text style={s.baLabel}>{label}</Text>
      <View style={s.baTrack}>
        <View style={[s.baFill, { width: `${(v / 5) * 100}%`, backgroundColor: tone }]} />
      </View>
      <Text style={s.baValue}>{v}</Text>
    </View>
  );
  return (
    <View style={{ gap: space.sm }}>
      {bar(beforeLabel, before, colors.accent)}
      {bar(afterLabel, after, colors.primary)}
    </View>
  );
}

const s = StyleSheet.create({
  baRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  baLabel: { width: 64, fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted },
  baTrack: { flex: 1, height: 14, borderRadius: 7, backgroundColor: colors.dotOff, overflow: 'hidden' },
  baFill: { height: '100%', borderRadius: 7 },
  baValue: { width: 30, textAlign: 'right', fontFamily: fonts.black, fontSize: font.md, color: colors.heading },
});
