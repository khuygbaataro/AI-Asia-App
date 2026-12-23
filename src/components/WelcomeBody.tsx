// Эхлэхийн өмнөх ганц цонх: богино танилцуулга, нас, зөвшөөрөл. Интрогийн цаас дээр ижил агуулга мөр мөрөөр гарч ирнэ (reveal).
// «Амар байна уу?» мэндчилгээг интро нэг удаа хэлсэн тул энд давтахгүй.
import type { ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { Amar } from './Amar';
import { H1, P } from './ui';
import type { LegalId } from '../content';
import { ui } from '../content';
import { colors, depth, font, fonts, radius, space } from '../theme';

export type AgeChoice = 'adult' | 'teen';

const noop = () => undefined;

function Reveal({ index, reveal, children }: { index: number; reveal?: Animated.Value; children: ReactNode }) {
  if (!reveal) return <>{children}</>;
  const from = index * 0.15;
  const range = { inputRange: [from, from + 0.28], outputRange: [0, 1], extrapolate: 'clamp' as const };
  return (
    <Animated.View
      style={{
        opacity: reveal.interpolate(range),
        transform: [{ translateY: reveal.interpolate({ ...range, outputRange: [10, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}

function AgeChip({ label, selected, onPress, testID }: { label: string; selected: boolean; onPress: () => void; testID: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPress={onPress}
      style={[s.chip, selected && s.chipOn]}
    >
      <Text style={[s.chipText, selected && s.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

function Line({ children }: { children: ReactNode }) {
  return (
    <View style={s.row}>
      <Text style={s.small}>•</Text>
      <Text style={[s.small, s.rowText]}>{children}</Text>
    </View>
  );
}

export function WelcomeBody({
  reveal,
  age = null,
  missingAge = false,
  onAge = noop,
  onUnderage = noop,
  onRead = noop,
  onAccept = noop,
}: {
  reveal?: Animated.Value;
  age?: AgeChoice | null;
  /** Насаа сонгоогүй байж зөвшөөрөх товч дарсан. */
  missingAge?: boolean;
  onAge?: (a: AgeChoice) => void;
  onUnderage?: () => void;
  onRead?: (id: LegalId) => void;
  onAccept?: () => void;
}) {
  const t = ui.welcome;
  const c = ui.consent;
  return (
    <>
      <Reveal index={0} reveal={reveal}>
        <View style={s.hero}>
          <Amar level={8} happy size={72} label={ui.intro2.logoAlt} />
          <H1>{t.title}</H1>
        </View>
      </Reveal>
      <Reveal index={1} reveal={reveal}>
        <P>{t.tagline}</P>
      </Reveal>
      <Reveal index={2} reveal={reveal}>
        <View style={s.block} accessibilityRole="radiogroup" accessibilityLabel={t.ageQuestion}>
          <Text style={s.question}>{t.ageQuestion}</Text>
          <View style={s.chips}>
            <AgeChip testID="age-yes" label={t.ageYes} selected={age === 'adult'} onPress={() => onAge('adult')} />
            <AgeChip testID="age-teen" label={t.ageTeen} selected={age === 'teen'} onPress={() => onAge('teen')} />
            <AgeChip testID="age-no" label={t.ageNo} selected={false} onPress={onUnderage} />
          </View>
          {age === 'teen' ? <Text style={s.small}>{t.ageTeenNote}</Text> : null}
        </View>
      </Reveal>
      <Reveal index={3} reveal={reveal}>
        <View style={s.list}>
          <Text style={s.small}>{c.intro}</Text>
          <Line>
            <Text testID="read-terms" accessibilityRole="link" style={s.link} onPress={() => onRead('terms')}>
              {c.terms}
            </Text>
            {', '}
            <Text testID="read-privacy" accessibilityRole="link" style={s.link} onPress={() => onRead('privacy')}>
              {c.privacy}
            </Text>
          </Line>
          {c.points.map((p) => (
            <Line key={p}>{p}</Line>
          ))}
          <Line>{t.notice}</Line>
          <Line>{c.emergencyLine}</Line>
        </View>
      </Reveal>
      <Reveal index={4} reveal={reveal}>
        <View style={s.block}>
          {missingAge && !age ? (
            <Text accessibilityRole="alert" style={s.alert}>
              {t.agePick}
            </Text>
          ) : null}
          <Pressable
            testID="consent-all"
            accessibilityRole="button"
            onPress={onAccept}
            style={({ pressed }) => [s.accept, pressed && { opacity: 0.88 }]}
          >
            <Text style={s.acceptText}>✓ {c.all}</Text>
          </Pressable>
        </View>
      </Reveal>
    </>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.xs },
  block: { gap: space.sm },
  question: { fontFamily: fonts.black, fontSize: font.lg, color: colors.heading },
  chips: { flexDirection: 'row', gap: space.sm },
  chip: {
    flex: 1,
    minHeight: 52,
    paddingHorizontal: space.xs,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { fontFamily: fonts.bold, fontSize: font.md, color: colors.text, textAlign: 'center' },
  chipTextOn: { fontFamily: fonts.black, color: colors.primary },
  list: { gap: 4 },
  row: { flexDirection: 'row', gap: space.sm },
  rowText: { flex: 1 },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.muted },
  link: { fontFamily: fonts.bold, color: colors.primary, textDecorationLine: 'underline' },
  alert: { fontFamily: fonts.bold, fontSize: font.md, color: colors.emergency, textAlign: 'center' },
  accept: {
    minHeight: 64,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    borderBottomWidth: depth.btn,
    borderBottomColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.md,
  },
  acceptText: { fontFamily: fonts.black, fontSize: 20, color: colors.onPrimary, textAlign: 'center' },
});
