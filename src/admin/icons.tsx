// Админ панелын шугаман дүрсүүд. Таб дүрстэй (src/components/tabIcons.tsx) нэг хэв маяг.
import Svg, { Circle, Path, Rect } from 'react-native-svg';

const PATHS = {
  report: ['M4 20.5h16.5', 'M7 20v-6', 'M12 20V5', 'M17 20v-9.5'],
  refresh: ['M20 11.5a8 8 0 1 0-2 6', 'M20.500 5.500v6h-6'],
  copy: ['M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.500 6v8A1.5 1.5 0 0 0 6 15.5h2.5'],
  link: ['M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1', 'M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1'],
  moods: ['M8.5 14.2c1 1.3 2.2 1.9 3.5 1.9s2.5-.6 3.5-1.9', 'M9 9.6v.6', 'M15 9.6v.6'],
  exercises: ['M3 9h10.5a2.8 2.8 0 1 0-2.7-3.6', 'M3 13h15a2.8 2.8 0 1 1-2.7 3.6', 'M3 17h7'],
  tests: ['M9 12.5l2.2 2.2L15.5 10', 'M9 18h6'],
  organizations: ['M4 21V6.5L12 3l8 3.5V21', 'M2.5 21h19', 'M10 21v-4.5h4V21', 'M8.5 10v.6', 'M12 10v.6', 'M15.5 10v.6'],
  texts: ['M4.5 7V4.5h15V7', 'M12 4.5v15', 'M9 19.5h6'],
  chatbot: ['M12 3.500c5 0 8.500 3.200 8.500 7.500s-3.500 7.500-8.500 7.500c-1 0-2-.1-2.900-.4L5 20.500v-4.300C4 14.800 3.500 13 3.500 11c0-4.300 3.500-7.500 8.500-7.500Z', 'M8.500 11v.1', 'M12 11v.1', 'M15.500 11v.1'],
  history: ['M3.5 12a8.5 8.5 0 1 0 2.7-6.2', 'M3.5 3.8v4h4', 'M12 7.5V12l3 2'],
  admins: ['M3 20c.4-3.4 2.8-5.4 6-5.4s5.6 2 6 5.4', 'M16 5.2a3.3 3.3 0 0 1 0 6.2', 'M17.5 14.9c2 .7 3.2 2.5 3.5 5.1'],
  plus: ['M12 5v14', 'M5 12h14'],
  up: ['M12 19V5.5', 'M6 11l6-6 6 6'],
  down: ['M12 5v13.5', 'M6 13l6 6 6-6'],
  sort: ['M7.5 20V4.5', 'M3.5 8.5l4-4 4 4', 'M16.5 4v15.5', 'M12.5 15.5l4 4 4-4'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  back: ['M15 5l-7 7 7 7'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  search: ['M20 20l-4.2-4.2'],
  open: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.500v-11A1.5 1.5 0 0 1 5.5 6H10'],
  exit: ['M14 4H6.5A1.5 1.5 0 0 0 5 5.5v13A1.5 1.5 0 0 0 6.5 20H14', 'M10 12h10.5', 'M16.5 8l4 4-4 4'],
  lock: ['M8 11V8a4 4 0 0 1 8 0v3'],
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, color, size = 20 }: { name: IconName; color: string; size?: number }) {
  const p = { stroke: color, strokeWidth: 2, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {name === 'moods' ? <Circle cx={12} cy={12} r={9} {...p} /> : null}
      {name === 'tests' ? <Rect x={5} y={3.5} width={14} height={17.5} rx={3} {...p} /> : null}
      {name === 'admins' ? <Circle cx={9} cy={8} r={3.5} {...p} /> : null}
      {name === 'search' ? <Circle cx={10.8} cy={10.8} r={6.3} {...p} /> : null}
      {name === 'copy' ? <Rect x={8.5} y={8.5} width={11} height={11} rx={2} {...p} /> : null}
      {name === 'lock' ? <Rect x={5} y={11} width={14} height={9.5} rx={2.5} {...p} /> : null}
      {PATHS[name].map((d) => (
        <Path key={d} d={d} {...p} />
      ))}
    </Svg>
  );
}
