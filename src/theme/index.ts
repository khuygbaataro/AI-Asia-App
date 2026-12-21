// Бүх өнгө, хэмжээ, фонт энд. «Amar avatar brand book v1» (2026-12-18), 4-р хэсгийн дагуу.
// Хэрэглээ: товч, гарчиг = Үндсэн ногоон (primary); идэвхтэй төлөв = Ногоон 2; гадаргуу, хоосон progress = Цайвар ногоон;
// Ус = дусал, урамшуулал (жижиг текстэд бараан waterText).
// Контраст (WCAG AA) tests/theme.test.ts-д шалгана.

/** Брэндийн үндсэн өнгө (brand book 4). Үлдсэн token эндээс гарна. */
export const brand = {
  green: '#2F6B4F', // Үндсэн ногоон: товч, гарчиг
  green2: '#3E7D5E', // Ногоон 2: тэмдэг, идэвхтэй төлөв
  light: '#DCEFE3', // Цайвар ногоон: гадаргуу, хоосон progress
  bg: '#EEF6EC', // Дэвсгэр
  ink: '#16232B', // Бэх: үндсэн текст
  water: '#3E9BCB', // Ус: дусал, урамшуулал
  deep: '#1F4D39', // Brand book-ийн дэд гарчгийн өнгө
  muted: '#52635B', // Туслах текст
  line: '#D7E6DA', // Хүрээ
} as const;

export const colors = {
  primary: brand.green,
  primaryDark: brand.deep, // товчны доод сүүдэр
  primarySoft: brand.light,
  active: brand.green2,
  /** Том гарчиг, нэр. */
  brand: brand.green,
  bg: brand.bg,
  surface: '#F7FBF5',
  card: '#FFFFFF',
  text: brand.ink,
  heading: brand.deep,
  muted: brand.muted,
  border: brand.line,
  borderDark: '#B7D1BF', // хавтангийн доод сүүдэр
  onPrimary: '#FFFFFF',
  onPrimaryMuted: 'rgba(255,255,255,0.88)',
  shine: 'rgba(255,255,255,0.28)',
  /** Ногоон дэвсгэртэй самбар: интро (brand book-ийн нүүр). */
  dark: brand.green,
  onDark: '#FFFFFF',
  onDarkMuted: brand.light,
  /** Дүрийн биеийн ногоон: график, чимэглэл (текстэд биш). */
  accent: '#8CCC5E',

  water: brand.water,
  waterText: '#1F6E98',
  waterSoft: '#E1F1F9',

  // Туслах өнгө (дүрийн өнгөнөөс)
  sun: '#F6C445',
  sunDark: '#7A5A00',
  sunSoft: '#FFF6DC',
  sky: brand.water,
  skyDark: '#1F6E98',
  skySoft: '#E1F1F9',
  plum: '#AB7DA6',
  plumDark: '#744C63',
  plumSoft: '#F3E8F1',
  leaf: '#4C9C3B',
  leafDark: '#35702A',

  // Улаан өнгө зөвхөн яаралтай товч, дэмжлэгийн утсанд.
  emergency: '#C8202A',
  emergencyDark: '#8F1A20',
  emergencySoft: '#FDE8E6',
  onEmergency: '#FFFFFF',

  // Дэмжлэгийн карт (тестийн эрсдэлтэй хариулт): улаан биш, зөөлөн.
  support: '#FFF1D9',
  supportBorder: '#E3A94F',
  draft: '#6B5200',
  draftBg: '#FFF6DC',
  dotOff: brand.light,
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

/** Ангиллын график (судалгааны нэг сонголттой асуулт): dataviz-ийн шалгасан дараалал. Цайвар өнгөнүүд 3:1 хүрэхгүй тул нэр, тоог үргэлж хажууд нь бичнэ. */
export const chartCategory = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17'] as const;

/** 1–5 үнэлгээ: улаан (санал нийлэхгүй) → саарал (дунд) → цэнхэр (санал нийлнэ). Доторх бичвэрийн өнгө хажуудаа. */
export const chartScale = ['#c9423d', '#ee9d96', '#dfe2e6', '#8bb9ee', '#257de0'] as const;
export const chartScaleInk = ['#FFFFFF', '#1E1B1A', '#1E1B1A', '#1E1B1A', '#FFFFFF'] as const;

/** Админ панелын зөөлөн сүүдэр (brand.deep өнгөнөөс). */
export const shadow = {
  card: '0 1px 2px rgba(31,77,57,0.06), 0 4px 16px rgba(31,77,57,0.06)',
  bar: '0 4px 28px rgba(31,77,57,0.18)',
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
  sheet: '#FFFFFF',
  edge: brand.line,
  roll: brand.light,
  rollEdge: '#B7D1BF',
  /** Интро, тавтай морил, зөвшөөрлийн зөөлөн нэг өнгө дэвсгэр (хээгүй). */
  backdrop: brand.bg,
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
