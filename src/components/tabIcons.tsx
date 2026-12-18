// Таб, цэсний нэг хэв маягийн шугаман дүрсүүд (emoji биш). Өнгө дамжуулна.
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

export type TabIconName = 'today' | 'avatar' | 'week' | 'tests' | 'settings';

export function TabGlyph({ name, color, size = 26 }: { name: TabIconName; color: string; size?: number }) {
  const p = { stroke: color, strokeWidth: 2, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      {name === 'today' ? (
        <>
          <Circle cx={12} cy={12} r={4} {...p} />
          <Line x1={12} y1={2.5} x2={12} y2={5} {...p} />
          <Line x1={12} y1={19} x2={12} y2={21.5} {...p} />
          <Line x1={2.5} y1={12} x2={5} y2={12} {...p} />
          <Line x1={19} y1={12} x2={21.5} y2={12} {...p} />
          <Line x1={5.3} y1={5.3} x2={7} y2={7} {...p} />
          <Line x1={17} y1={17} x2={18.7} y2={18.7} {...p} />
          <Line x1={5.3} y1={18.7} x2={7} y2={17} {...p} />
          <Line x1={17} y1={7} x2={18.7} y2={5.3} {...p} />
        </>
      ) : null}
      {name === 'avatar' ? (
        <>
          <Circle cx={12} cy={15.5} r={5.8} {...p} />
          <Path d="M12 9.7V6.8" {...p} />
          <Path d="M12 7C9.2 7.2 7.4 5.6 7 2.8 9.8 2.6 11.8 4.2 12 7Z" {...p} />
          <Path d="M12 7c2.8.2 4.6-1.4 5-4.2C14.2 2.6 12.2 4.2 12 7Z" {...p} />
        </>
      ) : null}
      {name === 'week' ? (
        <>
          <Path d="M3 18l6-6 4 4 8-9" {...p} />
          <Path d="M15 7h6v6" {...p} />
        </>
      ) : null}
      {name === 'tests' ? (
        <>
          <Rect x={5} y={3.5} width={14} height={17.5} rx={3} {...p} />
          <Path d="M9 12.5l2.2 2.2L15.5 10" {...p} />
          <Line x1={9} y1={18} x2={15} y2={18} {...p} />
        </>
      ) : null}
      {name === 'settings' ? (
        <>
          <Line x1={4} y1={7} x2={20} y2={7} {...p} />
          <Line x1={4} y1={17} x2={20} y2={17} {...p} />
          <Circle cx={9} cy={7} r={2.4} fill={color} stroke={color} strokeWidth={1} />
          <Circle cx={15} cy={17} r={2.4} fill={color} stroke={color} strokeWidth={1} />
        </>
      ) : null}
    </Svg>
  );
}
