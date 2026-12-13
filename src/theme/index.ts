// Бүх өнгө, хэмжээ, фонт энд. Brand book (2026-12-13, «Амар» хурууны хээ) дагуу.
// Хэрэглээ: бага текст, товч = Гүн улбар (primary); том гарчиг, лого = Улбар шар (brand);
// Тоор = хээ, туслах график; Цөцгий = дэвсгэр; Какао = үндсэн текст, бараан дэвсгэр.
// Контраст (WCAG AA, tests/theme.test.ts-д шалгана): text/bg 12:1, primary/bg 6:1, muted/bg 4.8:1.

/** Брэндийн 5 үндсэн өнгө (brand book 2.2). Үлдсэн бүх token эндээс гарна. */
export const brand = {
  orange: '#E8702A', // Улбар шар: лого, том гарчиг, график
  deep: '#A8441A', // Гүн улбар: товч, жижиг текст
  peach: '#F4A261', // Тоор: хээ, туслах график
  cream: '#FFF6EC', // Цөцгий: үндсэн дэвсгэр
  cocoa: '#4A2414', // Какао: үндсэн текст, бараан дэвсгэр
  muted: '#8A5A3C', // Brand book дахь туслах текст
  softCard: '#FBE6D3', // Brand book дахь зөөлөн карт
} as const;

export const colors = {
  primary: brand.deep,
  primaryDark: '#7A2F10', // товчны доод сүүдэр
  primarySoft: brand.softCard,
  /** Том гарчиг, лого, график (жижиг текстэд биш: контраст 3:1). */
  brand: brand.orange,
  bg: brand.cream,
  surface: '#FCEEDF',
  card: '#FFFCF8',
  text: brand.cocoa,
  heading: brand.cocoa,
  muted: brand.muted,
  border: '#EFD8C2',
  borderDark: '#DDBE9F', // хавтангийн доод сүүдэр
  onPrimary: '#FFFFFF',
  onPrimaryMuted: 'rgba(255,255,255,0.88)',
  shine: 'rgba(255,255,255,0.28)',
  /** Бараан (какао) дэвсгэр: splash, онцлох самбар. */
  dark: brand.cocoa,
  onDark: brand.cream,
  onDarkMuted: 'rgba(255,246,236,0.78)',
  peach: brand.peach,

  // Туслах өнгө (дулаан, тайван)
  sun: brand.peach,
  sunDark: '#C9702E',
  sunSoft: '#FDE4CC',
  sky: '#5F8F9E',
  skyDark: '#3F6C7B',
  skySoft: '#E1EEF0',
  plum: '#9A6A86',
  plumDark: '#744C63',
  plumSoft: '#F2E4EC',
  leaf: '#7E9B56',
  leafDark: '#566F33',
  pot: '#C9702E',
  potDark: brand.deep,

  // Улаан өнгө зөвхөн яаралтай товч, дэмжлэгийн утсанд. Брэндийн улбар шараас тод ялгарна.
  emergency: '#C8202A',
  emergencyDark: '#8F1A20',
  emergencySoft: '#FDE8E6',
  onEmergency: '#FFFFFF',

  // Дэмжлэгийн карт (тестийн эрсдэлтэй хариулт): улаан биш, зөөлөн.
  support: '#FFF1D9',
  supportBorder: '#E3A94F',
  draft: '#7A4A12',
  draftBg: '#FBE6D3',
  dotOff: '#F1E1D0',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 16, lg: 20, xl: 28, pill: 999 } as const;
export const font = { sm: 14, md: 17, lg: 20, xl: 26, xxl: 32, hero: 42 } as const;
export const layout = { maxWidth: 560 } as const;

/** Фонт (brand book): Nunito 800 гарчиг, 400/600 текст, Lora Italic 500 уриа, ишлэл. app/_layout.tsx-д ачаална. */
export const fonts = {
  body: 'Nunito_400Regular',
  regular: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  black: 'Nunito_800ExtraBold',
  quote: 'Lora_500Medium_Italic',
} as const;

/** Товч, хавтангийн "3D" гүн (доод хүрээний зузаан). */
export const depth = { btn: 3, tile: 2 } as const;

/** Мэдрэмж бүрийн өнгө (хавтангийн дэвсгэр). */
export const moodTint: Record<string, string> = {
  bayartai: '#FDE9C7',
  taivan: '#E3EFE6',
  gunigtai: '#E2ECF0',
  gantsaardaj: '#E9E8F2',
  uur: '#FADBCB',
  tugshij: '#F0E3EE',
  ichij: '#F9E1E3',
  holimog: '#E8EFD9',
  medehgui: '#F1E8DD',
  'yuch-medregdehgui': '#EDE6DE',
};

/** Цаасан хуудас (интро, тавтай морил, зөвшөөрөл). Бүгд нэг "цаас" болж үргэлжилнэ. */
export const paper = {
  sheet: '#FBF3E2',
  edge: '#E3D2B2',
  roll: '#EAD9B6',
  rollEdge: '#D2BC92',
  /** Интро, тавтай морил, зөвшөөрлийн зөөлөн нэг өнгө дэвсгэр (хээгүй). */
  backdrop: '#FFF6EC',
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
