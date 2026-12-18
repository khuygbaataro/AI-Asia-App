// Брэндийн элементүүд: нэр, уриа. Өнгө src/theme-ээс.
// Лого = brand book v1-ийн хамгийн эхний зураг (8-р шатны баяртай Amar, Хуягаагийн шийдвэр 2026-12-19).
// App icon, favicon, splash ижил зургаас: npm run icons.
import { StyleSheet, Text, View } from 'react-native';

import { ui } from '../content';
import { colors, fonts } from '../theme';
import { Amar } from './Amar';

/** Brand book 8: дүрийг хамгийн багадаа 48 px өргөнтэй харуулна. */
const AMAR_MIN = 48;

/** Header: дүр + "Амар". */
export function Wordmark({ size = AMAR_MIN }: { size?: number }) {
  return (
    <View style={s.wordmark}>
      <Amar level={8} happy size={Math.max(AMAR_MIN, size)} still label={ui.brand.logoAlt} />
      <Text style={s.wordmarkText}>{ui.appName}</Text>
    </View>
  );
}

/** Уриа «Амар байна уу?»: Lora Italic 500, нэг мөр. */
export function Tagline({ size = 22, color = colors.primary }: { size?: number; color?: string }) {
  return (
    <Text numberOfLines={1} style={{ fontFamily: fonts.quote, fontSize: size, color }}>
      {ui.intro.greeting}
    </Text>
  );
}

const s = StyleSheet.create({
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wordmarkText: { fontFamily: fonts.black, fontSize: 24, color: colors.brand, letterSpacing: 0.2 },
});
