// Тавтай морил хуудасны агуулга. Интрогийн цаас дээр ижил агуулга мөр мөрөөр зөөлөн гарч ирнэ (reveal).
// Дээд хэсэг: brand book-ийн босоо lockup (туслах лого «гэр» + «Амар» + уриа). Лого pattern-гүй цэвэр хэсэгт.
import type { ReactNode } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { Logo, Tagline } from './brand';
import { Card, H2, P } from './ui';
import { ui } from '../content';
import { colors, font, fonts, space } from '../theme';

function Reveal({ index, reveal, children }: { index: number; reveal?: Animated.Value; children: ReactNode }) {
  if (!reveal) return <>{children}</>;
  const from = index * 0.12;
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

/** Логоны доорх нэр, уриа. Цаасан хуудасны гарчгийн оронд. */
export function WelcomeHero() {
  return (
    <View style={s.hero}>
      <Logo variant="ger" size={120} label={ui.intro2.logoAlt} />
      <Text accessibilityRole="header" style={s.name}>
        {ui.appName}
      </Text>
      <Tagline size={20} color={colors.primary} />
    </View>
  );
}

export function WelcomeBody({ reveal, children }: { reveal?: Animated.Value; children?: ReactNode }) {
  const t = ui.welcome;
  return (
    <>
      <Reveal index={0} reveal={reveal}>
        <WelcomeHero />
      </Reveal>
      <Reveal index={1} reveal={reveal}>
        <P>{t.tagline}</P>
      </Reveal>
      <Reveal index={2} reveal={reveal}>
        <Card>
          <H2>{t.whatTitle}</H2>
          {t.what.map((line) => (
            <View key={line} style={s.row}>
              <View style={s.dot} />
              <View style={s.rowText}>
                <P>{line}</P>
              </View>
            </View>
          ))}
        </Card>
      </Reveal>
      <Reveal index={3} reveal={reveal}>
        <P muted>{t.notice}</P>
      </Reveal>
      <Reveal index={4} reveal={reveal}>
        <P>{t.ageQuestion}</P>
      </Reveal>
      <Reveal index={5} reveal={reveal}>
        {children}
      </Reveal>
    </>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.xs, paddingTop: space.xs, paddingBottom: space.sm },
  name: { fontFamily: fonts.black, fontSize: font.hero, lineHeight: 50, color: colors.brand, marginTop: space.sm },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.peach, marginTop: 10 },
  rowText: { flex: 1 },
});
