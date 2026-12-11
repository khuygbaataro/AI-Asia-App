// Тавтай морил хуудасны агуулга. Интрогийн цаас дээр ижил агуулга мөр мөрөөр зөөлөн гарч ирнэ (reveal).
import type { ReactNode } from 'react';
import { Animated } from 'react-native';

import { Card, H2, P } from './ui';
import { ui } from '../content';

function Reveal({ index, reveal, children }: { index: number; reveal?: Animated.Value; children: ReactNode }) {
  if (!reveal) return <>{children}</>;
  const from = index * 0.14;
  const range = { inputRange: [from, from + 0.3], outputRange: [0, 1], extrapolate: 'clamp' as const };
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

export function WelcomeBody({ reveal, children }: { reveal?: Animated.Value; children?: ReactNode }) {
  const t = ui.welcome;
  return (
    <>
      <Reveal index={0} reveal={reveal}>
        <P>{t.tagline}</P>
      </Reveal>
      <Reveal index={1} reveal={reveal}>
        <Card>
          <H2>{t.whatTitle}</H2>
          {t.what.map((line) => (
            <P key={line}>• {line}</P>
          ))}
        </Card>
      </Reveal>
      <Reveal index={2} reveal={reveal}>
        <P muted>{t.notice}</P>
      </Reveal>
      <Reveal index={3} reveal={reveal}>
        <P>{t.ageQuestion}</P>
      </Reveal>
      <Reveal index={4} reveal={reveal}>
        {children}
      </Reveal>
    </>
  );
}
