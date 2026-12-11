// Бүх өнгө, хэмжээ, фонт энд. Brand book гарвал зөвхөн энэ файлыг солино.
// Өгөгдмөл: prototype v0.2-ийн П1 (teal). Хэв маяг: тод, бөөрөнхий, "3D" товч.

export const colors = {
  primary: '#14A098',
  primaryDark: '#0E7C76', // товчны доод сүүдэр
  primarySoft: '#DDF6F3',
  bg: '#FFFFFF',
  surface: '#F7F9F9',
  card: '#FFFFFF',
  text: '#3C4A48',
  heading: '#25302F',
  muted: '#7A8A87',
  border: '#E3E8E7',
  borderDark: '#CBD3D1', // хавтангийн доод сүүдэр
  onPrimary: '#FFFFFF',
  onPrimaryMuted: 'rgba(255,255,255,0.85)',
  shine: 'rgba(255,255,255,0.35)',

  // Туслах өнгө (хөгжилтэй, улаан биш)
  sun: '#FFC93C',
  sunDark: '#E0A800',
  sunSoft: '#FFF5D6',
  sky: '#3DB4F2',
  skyDark: '#1D93D0',
  skySoft: '#E3F4FD',
  plum: '#A77BF3',
  plumDark: '#8457D6',
  plumSoft: '#F1E9FE',
  leaf: '#6CC04A',
  leafDark: '#4E9A31',
  pot: '#E8875B',
  potDark: '#C96A40',

  // Улаан өнгө зөвхөн яаралтай товч, 11-р дэлгэцэд.
  emergency: '#D93A3A',
  emergencyDark: '#A82727',
  emergencySoft: '#FDECEC',
  onEmergency: '#FFFFFF',

  // Дэмжлэгийн карт (тестийн эрсдэлтэй хариулт): улаан биш, зөөлөн.
  support: '#FFF7E6',
  supportBorder: '#F2C46D',
  draft: '#8A6D1F',
  draftBg: '#FFF4D6',
  dotOff: '#E9EEED',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 18, xl: 24, pill: 999 } as const;
export const font = { sm: 13, md: 16, lg: 19, xl: 24, xxl: 30, hero: 40 } as const;
export const layout = { maxWidth: 560 } as const;

/** Фонт: Nunito (бөөрөнхий, кирилл, Ө Ү-тэй). app/_layout.tsx-д ачаална. */
export const fonts = {
  regular: 'Nunito_600SemiBold',
  bold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
} as const;

/** Товч, хавтангийн "3D" гүн (доод хүрээний зузаан). */
export const depth = { btn: 4, tile: 3 } as const;

/** Мэдрэмж бүрийн өнгө (хавтангийн дэвсгэр). */
export const moodTint: Record<string, string> = {
  bayartai: '#FFF5D6',
  taivan: '#DDF6F3',
  gunigtai: '#E3F4FD',
  gantsaardaj: '#EEF0FB',
  uur: '#FDEBDD',
  tugshij: '#F1E9FE',
  ichij: '#FCE8F1',
  holimog: '#EAF7E4',
  medehgui: '#F2F4F4',
  'yuch-medregdehgui': '#EDEFF2',
};

/** Цаасан хуудас (интро, тавтай морил, зөвшөөрөл). Бүгд нэг "цаас" болж үргэлжилнэ. */
export const paper = {
  sheet: '#FBF3E2',
  edge: '#E3D2B2',
  roll: '#EAD9B6',
  rollEdge: '#D2BC92',
  /** Интро, тавтай морил, зөвшөөрлийн зөөлөн нэг өнгө дэвсгэр (хээгүй). */
  backdrop: '#F6F1E7',
} as const;

/** Гэрийн дотор дүрслэл (интро). ger-design-ийн өнгө. */
export const gerArt = {
  felt: '#F3E6CF',
  feltShade: '#E6D4B3',
  wood: '#D9773A',
  woodLight: '#D9A066',
  red: '#C8463C',
  blue: '#2F5D8C',
  blueLight: '#3E6FA3',
  gold: '#E8B43A',
  sky: '#8FCBF2',
  stove: '#3A2F2A',
  ink: '#1E1B1A',
  skin: '#E8B98E',
  fur: '#6B3F2A',
  chimney: '#7A6A5E',
  jade: '#3E8E6A',
  bubble: '#FFFFFF',
} as const;
