// Брэндийн элементүүд (brand book 2026): лого, хээ, уриа. Өнгө src/theme-ээс.
// Дүрэм: үндсэн лого (бясалгал) = icon, header; туслах лого (гэр) = splash, тавтай морил. Хоёуланг нэг дор ижил хэмжээтэй тавихгүй.
// 96px-ээс жижиг үед хээний зураас нийлдэг тул бүдүүн зураастай icon хувилбар.
import { Image, StyleSheet, Text, View } from 'react-native';

import { ui } from '../content';
import { colors, fonts } from '../theme';

const IMG = {
  meditationColor: require('../../assets/brand/meditation/symbol_color_480.png'),
  meditationDark: require('../../assets/brand/meditation/symbol_dark_480.png'),
  meditationIcon: require('../../assets/brand/meditation/app_icon_192.png'),
  // 64 өнгөтэй хувилбар (нүдэнд ижил, ~80KB; эх нь 315KB). Эх файл хажууд нь хэвээр.
  gerColor: require('../../assets/brand/ger/symbol_color_480_64c.png'),
  gerDark: require('../../assets/brand/ger/symbol_dark_480_64c.png'),
  pattern: require('../../assets/brand/pattern/pattern-640.png'),
} as const;

/** Brand book: үндсэн логоны хамгийн бага хэмжээ 96px, туслах 120px. */
export const LOGO_MIN = { meditation: 96, ger: 120 } as const;

export function Logo({
  size = 120,
  variant = 'meditation',
  dark,
  label,
}: {
  size?: number;
  variant?: 'meditation' | 'ger';
  /** Какао дэвсгэр дээр. */
  dark?: boolean;
  /** Дэлгэц уншигчийн тайлбар (өгөгдмөл: үндсэн логоны тайлбар). */
  label?: string;
}) {
  const small = size < LOGO_MIN[variant];
  // Туслах лого (гэр) 120px-ээс жижиг бол оронд нь үндсэн логоны icon.
  const useIcon = small;
  const source = useIcon
    ? IMG.meditationIcon
    : variant === 'ger'
      ? dark
        ? IMG.gerDark
        : IMG.gerColor
      : dark
        ? IMG.meditationDark
        : IMG.meditationColor;
  return (
    <Image
      source={source}
      accessibilityLabel={label ?? ui.brand.logoAlt}
      // Гэр лого дугуй, харин PNG нь дөрвөлжин дэвсгэртэй: өөр өнгийн дэвсгэр (цаас) дээр булан нь харагдахгүй байхаар дугуй тайрна.
      style={{
        width: size,
        height: size,
        borderRadius: useIcon ? Math.round(size * 0.22) : variant === 'ger' ? size / 2 : 0,
      }}
      resizeMode="contain"
    />
  );
}

/** Header: жижиг icon + "Амар" (Nunito 800, улбар шар). */
export function Wordmark({ size = 34 }: { size?: number }) {
  return (
    <View style={s.wordmark}>
      <Logo size={size} />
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

/** Хурууны хээ: тоор өнгө, цөцгий дэвсгэр дээр 30–40% бүдэг. Дээр нь текст тавьж болно. */
export function PatternBackdrop({ opacity = 0.32, offsetX = 0, offsetY = 0 }: { opacity?: number; offsetX?: number; offsetY?: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image
        source={IMG.pattern}
        accessible={false}
        style={{ position: 'absolute', width: 560, height: 560, right: -140 + offsetX, top: -190 + offsetY, opacity }}
        resizeMode="cover"
      />
    </View>
  );
}

const s = StyleSheet.create({
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wordmarkText: { fontFamily: fonts.black, fontSize: 24, color: colors.brand, letterSpacing: 0.2 },
});
