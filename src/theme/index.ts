// Бүх өнгө, хэмжээ энд. Brand book гарвал зөвхөн энэ файлыг солино.
// Өгөгдмөл: prototype v0.2-ийн П1 (teal).

export const colors = {
  primary: '#0F766E',
  primaryDark: '#115E59',
  primarySoft: '#CCFBF1',
  bg: '#F6F8F7',
  card: '#FFFFFF',
  text: '#16201E',
  muted: '#5B6B67',
  border: '#DCE5E2',
  onPrimary: '#FFFFFF',
  // Улаан өнгө зөвхөн яаралтай товч, 11-р дэлгэцэд.
  emergency: '#C62828',
  emergencySoft: '#FDECEA',
  onEmergency: '#FFFFFF',
  // Дэмжлэгийн карт (тестийн эрсдэлтэй хариулт): улаан биш, зөөлөн.
  support: '#FFF7E6',
  supportBorder: '#F2C46D',
  draft: '#8A6D1F',
  draftBg: '#FFF4D6',
  dotOff: '#E3EAE8',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
export const font = { sm: 13, md: 15, lg: 18, xl: 22, xxl: 28 } as const;
export const layout = { maxWidth: 560 } as const;
