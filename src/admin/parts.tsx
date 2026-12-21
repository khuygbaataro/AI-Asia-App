// Админ панелын жижиг хэсгүүд. Компьютерт зориулсан нягт хэлбэр; өнгө, фонт src/theme-ээс.
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import adminJson from '../../content/draft/admin.json';
import { colors, font, fonts, radius, shadow, space } from '../theme';
import { Icon } from './icons';
import type { IconName } from './icons';

export const t = adminJson;
export const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (all, k: string) => (k in v ? String(v[k]) : all));

/** Компьютерын байрлал: зүүн цэс, жагсаалт, засварлагч зэрэгцэнэ. */
const WIDE = 1000;
export const NAV_WIDTH = 236;
export const LIST_WIDTH = 340;
export const EDITOR_WIDTH = 820;
export const useWide = () => useWindowDimensions().width >= WIDE;

type Kind = 'primary' | 'plain' | 'danger' | 'quiet';
const INK: Record<Kind, string> = { primary: colors.onPrimary, plain: colors.primary, danger: colors.emergencyDark, quiet: colors.muted };

export function Button({ label, onPress, kind = 'plain', disabled, testID, icon, a11y }: { label: string; onPress: () => void; kind?: Kind; disabled?: boolean; testID?: string; icon?: IconName; a11y?: string }) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      style={({ pressed }) => [s.btn, s[kind], hover && !disabled && s[`${kind}Hover`], (disabled || pressed) && { opacity: 0.55 }]}
    >
      {icon ? <Icon name={icon} size={18} color={INK[kind]} /> : null}
      <Text style={[s.btnText, { color: INK[kind] }]}>{label}</Text>
    </Pressable>
  );
}

/** Нэг дарахад асууж, хоёр дахь товчоор батална (хөтчийн цонх нээхгүй). */
export function Confirm({ label, ask, onYes, testID }: { label: string; ask: string; onYes: () => void; testID?: string }) {
  const [open, setOpen] = useState(false);
  if (!open) return <Button kind="danger" label={label} testID={testID} onPress={() => setOpen(true)} />;
  return (
    <View style={s.confirm}>
      <Text style={s.confirmText}>{ask}</Text>
      <Line>
        <Button
          kind="danger"
          label={t.common.yes}
          testID={testID ? `${testID}-yes` : undefined}
          onPress={() => {
            setOpen(false);
            onYes();
          }}
        />
        <Button label={t.common.cancel} onPress={() => setOpen(false)} />
      </Line>
    </View>
  );
}

export function IconButton({ icon, label, onPress, disabled, color = colors.muted }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; color?: string }) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      style={[s.icon, hover && !disabled && color === colors.muted && { backgroundColor: colors.primarySoft }, disabled && { opacity: 0.3 }]}
    >
      <Icon name={icon} color={color} />
    </Pressable>
  );
}

export function Movers({ index, count, onMove, name }: { index: number; count: number; onMove: (by: -1 | 1) => void; name: string }) {
  return (
    <>
      <IconButton icon="up" label={`${t.common.up}: ${name}`} disabled={index === 0} onPress={() => onMove(-1)} />
      <IconButton icon="down" label={`${t.common.down}: ${name}`} disabled={index === count - 1} onPress={() => onMove(1)} />
    </>
  );
}

/** Нэг мөрөнд багтах үсгийн тоог дэлгэцийн өргөнөөс тооцож, талбарыг бичвэрийн хэмжээнд тааруулна. */
function useLineChars(): number {
  const { width } = useWindowDimensions();
  const pane = width >= WIDE ? Math.min(EDITOR_WIDTH, width - NAV_WIDTH - LIST_WIDTH - 2 * space.xl) : width - 2 * space.lg;
  return Math.max(24, Math.floor((pane - 80) / 8.8));
}

export function Field({
  label, value, onChange, hint, multiline, readOnly, placeholder, testID, width, icon,
}: {
  label?: string; value: string; onChange?: (v: string) => void; hint?: string; multiline?: boolean; readOnly?: boolean; placeholder?: string; testID?: string; width?: number; icon?: IconName;
}) {
  const [focus, setFocus] = useState(false);
  const chars = useLineChars();
  const lines = value === '' ? 2 : value.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / chars)), 0);
  return (
    <View style={[s.field, width ? { width, alignSelf: 'flex-start' } : null]}>
      {label ? (
        <View style={s.labelRow}>
          {readOnly ? <Icon name="lock" size={14} color={colors.muted} /> : null}
          <Text style={s.label}>{label}</Text>
        </View>
      ) : null}
      <View>
        <TextInput
          testID={testID}
          accessibilityLabel={label ?? placeholder}
          value={value}
          onChangeText={onChange}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          editable={!readOnly}
          multiline={multiline}
          numberOfLines={multiline ? Math.min(14, lines) : 1}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          style={[s.input, icon && { paddingLeft: 42 }, readOnly && s.readOnly, focus && s.inputFocus]}
        />
        {icon ? (
          <View style={s.inputIcon}>
            <Icon name={icon} size={18} color={colors.muted} />
          </View>
        ) : null}
      </View>
      {hint ? <Hint>{hint}</Hint> : null}
    </View>
  );
}

export function Toggle({ label, value, onChange, disabled, hint, testID }: { label: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean; hint?: string; testID?: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: value, disabled: Boolean(disabled) }}
        aria-checked={value}
        testID={testID}
        disabled={disabled}
        onPress={() => onChange(!value)}
        style={[s.toggle, disabled && { opacity: 0.5 }]}
      >
        <View style={[s.track, value && s.trackOn]}>
          <View style={[s.knob, value && s.knobOn]} />
        </View>
        <Text style={s.toggleText}>{label}</Text>
      </Pressable>
      {hint ? <Hint>{hint}</Hint> : null}
    </View>
  );
}

export function Choice({ label, selected, onPress, testID }: { label: string; selected: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} aria-pressed={selected} testID={testID} onPress={onPress} style={[s.choice, selected && s.choiceOn]}>
      <Text style={[s.choiceText, selected && { color: colors.onPrimary }]}>{label}</Text>
    </Pressable>
  );
}

/** Зурагтай сонголт (мэдрэмжийн царай). */
export function Tile({ label, selected, onPress, children, testID, tint }: { label: string; selected: boolean; onPress: () => void; children: ReactNode; testID?: string; tint?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      aria-pressed={selected}
      testID={testID}
      onPress={onPress}
      style={[s.tile, { backgroundColor: tint ?? colors.primarySoft }, selected && s.tileOn]}
    >
      {children}
    </Pressable>
  );
}

export const Line = ({ children }: { children: ReactNode }) => <View style={s.line}>{children}</View>;
export const Hint = ({ children }: { children: ReactNode }) => <Text style={s.hint}>{children}</Text>;
export const Title = ({ children }: { children: ReactNode }) => (
  <Text accessibilityRole="header" style={s.title}>
    {children}
  </Text>
);

/** Төлөв, тоо, түлхүүр үг харуулах жижиг шошго (дарагдахгүй). */
export const Pill = ({ label, tone }: { label: string; tone?: 'on' | 'warn' }) => (
  <View style={[s.pill, tone === 'on' && s.pillOn, tone === 'warn' && s.pillWarn]}>
    <Text style={[s.pillText, tone === 'on' && { color: colors.heading }, tone === 'warn' && { color: colors.sunDark }]}>{label}</Text>
  </View>
);

/** Засварлагчийн нэг хэсэг: гарчигтай цагаан карт. */
export function Card({ title, hint, right, children }: { title?: string; hint?: string; right?: ReactNode; children?: ReactNode }) {
  const wide = useWide();
  return (
    <View style={[s.card, !wide && { padding: space.lg }]}>
      {title ? (
        <View style={s.cardHead}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text accessibilityRole="header" style={s.cardTitle}>
              {title}
            </Text>
            {hint ? <Hint>{hint}</Hint> : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** Богино талбаруудыг зэрэгцүүлнэ, нарийн дэлгэцэд доош нугална. */
export const Pair = ({ a, b }: { a: ReactNode; b: ReactNode }) => (
  <View style={s.pair}>
    <View style={s.half}>{a}</View>
    <View style={s.half}>{b}</View>
  </View>
);

export const Box = ({ children, tone }: { children: ReactNode; tone?: 'warn' | 'error' }) => (
  <View style={[s.box, tone === 'warn' && s.boxWarn, tone === 'error' && s.boxError]}>{children}</View>
);

export function ListItem({ title, meta, active, dim, left, right, onPress, testID }: { title: string; meta?: string; active?: boolean; dim?: boolean; left?: ReactNode; right?: ReactNode; onPress: () => void; testID?: string }) {
  const [hover, setHover] = useState(false);
  return (
    <View style={[s.item, hover && s.itemHover, active && s.itemOn]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: Boolean(active) }}
        testID={testID}
        onPress={onPress}
        onHoverIn={() => setHover(true)}
        onHoverOut={() => setHover(false)}
        style={s.itemMain}
      >
        {left}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={2} style={[s.itemTitle, dim && { color: colors.muted }]}>
            {title.trim() || t.common.untitled}
          </Text>
          {meta ? (
            <Text numberOfLines={2} style={s.itemMeta}>
              {meta}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {right}
    </View>
  );
}

const s = StyleSheet.create({
  btn: { minHeight: 42, flexDirection: 'row', gap: space.sm, paddingHorizontal: 14, borderRadius: radius.sm, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: colors.primary, borderColor: colors.primary },
  primaryHover: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  plain: { backgroundColor: colors.card, borderColor: colors.borderDark },
  plainHover: { backgroundColor: colors.bg },
  danger: { backgroundColor: colors.card, borderColor: colors.emergencySoft },
  dangerHover: { backgroundColor: colors.emergencySoft },
  quiet: { backgroundColor: 'transparent', borderColor: 'transparent', paddingHorizontal: space.sm },
  quietHover: { backgroundColor: colors.bg },
  btnText: { fontFamily: fonts.bold, fontSize: 15 },
  confirm: { gap: space.sm, padding: space.md, borderRadius: radius.sm, backgroundColor: colors.emergencySoft, maxWidth: 520 },
  confirmText: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.text },
  icon: { width: 38, height: 38, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  field: { gap: 6, alignSelf: 'stretch' },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.heading },
  input: { width: '100%', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borderDark, borderRadius: radius.sm, paddingHorizontal: 14, paddingVertical: 10, fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.text, outlineStyle: 'solid', outlineWidth: 0 },
  inputFocus: { borderColor: colors.primary, boxShadow: `0 0 0 3px ${colors.primarySoft}` },
  inputIcon: { position: 'absolute', left: 14, top: 0, bottom: 0, justifyContent: 'center', pointerEvents: 'none' },
  readOnly: { backgroundColor: colors.bg, color: colors.muted, borderColor: colors.border },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 42 },
  track: { width: 46, height: 26, borderRadius: 13, padding: 3, backgroundColor: colors.borderDark },
  trackOn: { backgroundColor: colors.primary },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.card },
  knobOn: { transform: [{ translateX: 20 }] },
  toggleText: { flex: 1, fontFamily: fonts.regular, fontSize: 16, color: colors.text },
  choice: { minHeight: 38, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderDark, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  choiceOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.text },
  tile: { width: 75, height: 75, borderRadius: radius.md, borderWidth: 3, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  tileOn: { borderColor: colors.primary },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  hint: { fontFamily: fonts.body, fontSize: font.sm, lineHeight: 20, color: colors.muted },
  title: { fontFamily: fonts.black, fontSize: font.xl, lineHeight: 32, color: colors.heading },
  pill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, alignSelf: 'flex-start' },
  pillOn: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
  pillWarn: { backgroundColor: colors.sunSoft, borderColor: colors.sunSoft },
  pillText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18, color: colors.muted },
  card: { gap: space.lg, padding: space.xl, borderRadius: radius.md, backgroundColor: colors.card, boxShadow: shadow.card },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  cardTitle: { fontFamily: fonts.black, fontSize: 18, lineHeight: 24, color: colors.heading },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  half: { flexGrow: 1, flexBasis: 220, minWidth: 0 },
  box: { gap: space.md, padding: space.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  boxWarn: { backgroundColor: colors.sunSoft, borderColor: colors.sunSoft },
  boxError: { backgroundColor: colors.emergencySoft, borderColor: colors.emergencySoft },
  item: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md },
  itemHover: { backgroundColor: colors.surface },
  itemOn: { backgroundColor: colors.primarySoft },
  itemMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingHorizontal: space.md, paddingVertical: space.sm },
  itemTitle: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21, color: colors.text },
  itemMeta: { fontFamily: fonts.body, fontSize: font.sm, lineHeight: 19, color: colors.muted },
});
