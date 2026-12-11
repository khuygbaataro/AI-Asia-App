// Дүрийн өнгөний token. Brand book гарвал энд солино. Id-ууд src/avatar/types.ts, catalog.json-той таарна.

import type { EyeColor, HairColor, SkinTone } from '../avatar/types';

export const skinColors: Record<SkinTone, string> = {
  skin1: '#F6E0CF',
  skin2: '#EBC8A8',
  skin3: '#D9A97F',
  skin4: '#BF8A5E',
  skin5: '#94643F',
  skin6: '#6A4329',
};

export const hairColors: Record<HairColor, string> = {
  black: '#1E1B1A',
  darkBrown: '#3B2A20',
  brown: '#6B4A32',
  auburn: '#8A3F24',
  gray: '#9C9A98',
};

export const eyeColors: Record<EyeColor, string> = {
  dark: '#2A1E17',
  brown: '#5A3B23',
  hazel: '#7C6A3A',
};

/** Хувцасны өнгө. catalog.json-ийн colorId бүр энд байх ёстой (тестээр шалгана). */
export const clothingColors: Record<string, string> = {
  white: '#F7F7F5',
  black: '#2B2B2E',
  gray: '#9AA3A8',
  navy: '#2D3E6B',
  blue: '#2F6DB5',
  skyBlue: '#7CC3EE',
  teal: '#14A098',
  green: '#4F9D5A',
  olive: '#7D7F45',
  yellow: '#F3C845',
  orange: '#EE8A3C',
  red: '#D2453F',
  maroon: '#8C2F3A',
  purple: '#7B57B8',
  pink: '#EE9BB8',
  brown: '#8A5A3B',
  beige: '#DCC7A1',
  gold: '#D4A93C',
};
