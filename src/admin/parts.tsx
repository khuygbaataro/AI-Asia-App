// Админ панелын жижиг хэсгүүд. Компьютерт зориулсан нягт хэлбэр; өнгө, фонт src/theme-ээс.
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import adminJson from '../../content/draft/admin.json';
import { colors, font, fonts, radius, space } from '../theme';

export const t = adminJson;
export const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (all, k: string) => (k in v ? String(v[k]) : all));

type Kind = 'primary' | 'plain' | 'danger';

export function Button({ label, onPress, kind = 'plain', disabled, testID }: { label: string; onPress: () => void; kind?: Kind; disabled?: boolean; testID?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.btn, kind === 'primary' && s.btnPrimary, kind === 'danger' && s.btnDanger, (disabled || pressed) && { opacity: 0.5 }]}
    >
      <Text style={[s.btnText, kind === 'primary' && { color: colors.onPrimary }, kind === 'danger' && { color: colors.emergencyDark }]}>{label}</Text>
    </Pressable>
  );
}

/** Нэг дарахад асууж, хоёр дахь товчоор батална (хөтчийн цонх нээхгүй). */
export function Confirm({ label, ask, onYes, testID }: { label: string; ask: string; onYes: () => void; testID?: string }) {
  const [open, setOpen] = useState(false);
  if (!open) return <Button kind="danger" label={label} testID={testID} onPress={() => setOpen(true)} />;
  return (
    <View style={s.confirm}>
      <Hint>{ask}</Hint>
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

export function IconButton({ icon, label, onPress, disabled }: { icon: string; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: Boolean(disabled) }} disabled={disabled} onPress={onPress} style={[s.icon, disabled && { opacity: 0.3 }]}>
      <Text style={s.iconText}>{icon}</Text>
    </Pressable>
  );
}

export function Movers({ index, count, onMove, name }: { index: number; count: number; onMove: (by: -1 | 1) => void; name: string }) {
  return (
    <>
      <IconButton icon="↑" label={`${t.common.up}: ${name}`} disabled={index === 0} onPress={() => onMove(-1)} />
      <IconButton icon="↓" label={`${t.common.down}: ${name}`} disabled={index === count - 1} onPress={() => onMove(1)} />
    </>
  );
}

export function Field({
  label, value, onChange, hint, multiline, readOnly, placeholder, testID, width,
}: {
  label?: string; value: string; onChange?: (v: string) => void; hint?: string; multiline?: boolean; readOnly?: boolean; placeholder?: string; testID?: string; width?: number;
}) {
  const rows = multiline ? Math.min(14, Math.max(2, value.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 62)), 0))) : 1;
  return (
    <View style={[s.field, width ? { width } : null]}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput
        testID={testID}
        accessibilityLabel={label ?? placeholder}
        value={value}
        onChangeText={onChange}
        editable={!readOnly}
        multiline={multiline}
        numberOfLines={rows}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        style={[s.input, readOnly && s.readOnly]}
      />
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

export function Choice({ label, selected, onPress, children, testID }: { label: string; selected: boolean; onPress: () => void; children?: ReactNode; testID?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} aria-pressed={selected} testID={testID} onPress={onPress} style={[s.choice, selected && s.choiceOn]}>
      {children ?? <Text style={[s.choiceText, selected && { color: colors.onPrimary }]}>{label}</Text>}
    </Pressable>
  );
}

export const Line = ({ children }: { children: ReactNode }) => <View style={s.line}>{children}</View>;
export const Hint = ({ children }: { children: ReactNode }) => <Text style={s.hint}>{children}</Text>;
export const Title = ({ children }: { children: ReactNode }) => <Text style={s.title}>{children}</Text>;
export const Sub = ({ children }: { children: ReactNode }) => <Text style={s.sub}>{children}</Text>;
export const Box = ({ children, tone }: { children: ReactNode; tone?: 'warn' | 'error' }) => (
  <View style={[s.box, tone === 'warn' && s.boxWarn, tone === 'error' && s.boxError]}>{children}</View>
);

export function ListItem({ title, meta, active, dim, left, right, onPress, testID }: { title: string; meta?: string; active?: boolean; dim?: boolean; left?: ReactNode; right?: ReactNode; onPress: () => void; testID?: string }) {
  return (
    <View style={[s.item, active && s.itemOn]}>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: Boolean(active) }} testID={testID} onPress={onPress} style={s.itemMain}>
        {left}
        <View style={{ flex: 1 }}>
          <Text style={[s.itemTitle, dim && { color: colors.muted }]}>{title.trim() || t.common.untitled}</Text>
          {meta ? <Text style={s.hint}>{meta}</Text> : null}
        </View>
      </Pressable>
      {right}
    </View>
  );
}

const s = StyleSheet.create({
  btn: { minHeight: 40, paddingHorizontal: space.lg, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.borderDark, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  btnPrimary: { backgroundColor: colors.primary, borderColor: colors.primary },
  btnDanger: { borderColor: colors.emergencySoft, backgroundColor: colors.card },
  btnText: { fontFamily: fonts.bold, fontSize: 15, color: colors.primary },
  confirm: { gap: space.sm, padding: space.md, borderRadius: radius.sm, backgroundColor: colors.emergencySoft },
  icon: { width: 36, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontFamily: fonts.bold, fontSize: font.md, color: colors.muted },
  field: { gap: space.xs, alignSelf: 'stretch' },
  label: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.heading },
  input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borderDark, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: 10, fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.text },
  readOnly: { backgroundColor: colors.bg, color: colors.muted, borderColor: colors.border },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 40 },
  track: { width: 42, height: 24, borderRadius: 12, padding: 3, backgroundColor: colors.borderDark },
  trackOn: { backgroundColor: colors.primary },
  knob: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.card },
  knobOn: { transform: [{ translateX: 18 }] },
  toggleText: { flex: 1, fontFamily: fonts.regular, fontSize: 16, color: colors.text },
  choice: { minHeight: 36, paddingHorizontal: space.md, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.borderDark, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  choiceOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.text },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  hint: { fontFamily: fonts.body, fontSize: font.sm, lineHeight: 20, color: colors.muted },
  title: { fontFamily: fonts.black, fontSize: font.xl, color: colors.heading },
  sub: { fontFamily: fonts.black, fontSize: font.md, color: colors.heading, marginTop: space.md },
  box: { gap: space.sm, padding: space.md, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  boxWarn: { backgroundColor: colors.sunSoft, borderColor: colors.supportBorder },
  boxError: { backgroundColor: colors.emergencySoft, borderColor: colors.emergencySoft },
  item: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.sm, borderWidth: 1, borderColor: 'transparent' },
  itemOn: { backgroundColor: colors.primarySoft, borderColor: colors.borderDark },
  itemMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48, paddingHorizontal: space.sm, paddingVertical: 6 },
  itemTitle: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21, color: colors.text },
});
