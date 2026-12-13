// Жишээ (placeholder) хувцасны тунгалаг PNG зүсэлтүүд. Бодит бараа cutout.url (https) ашиглана.
// Түлхүүр: барааны id, эсвэл `${id}:${variantId}`.
import type { ImageSourcePropType } from 'react-native';

import type { ProItem } from './catalog';

const ASSETS: Record<string, ImageSourcePropType> = {
  'ph-top-tshirt': require('../../assets/pro/ph-top-tshirt-teal.png') as ImageSourcePropType,
  'ph-top-tshirt:teal': require('../../assets/pro/ph-top-tshirt-teal.png') as ImageSourcePropType,
  'ph-top-tshirt:coral': require('../../assets/pro/ph-top-tshirt-coral.png') as ImageSourcePropType,
  'ph-top-hoodie': require('../../assets/pro/ph-top-hoodie.png') as ImageSourcePropType,
  'ph-bottom-jeans': require('../../assets/pro/ph-bottom-jeans.png') as ImageSourcePropType,
  'ph-onepiece-dress': require('../../assets/pro/ph-onepiece-dress.png') as ImageSourcePropType,
};

/** Хувцасны зүсэлтийн зургийн эх (variant өгвөл тэр өнгө). */
export function garmentSource(item: ProItem, variantId?: string | null): ImageSourcePropType | null {
  const c = item.cutout;
  if (!c) return null;
  const v = variantId ? item.variants?.find((x) => x.id === variantId) : undefined;
  const url = v?.url ?? c.url;
  if (url) return { uri: url };
  return (variantId ? ASSETS[`${item.id}:${variantId}`] : undefined) ?? ASSETS[item.id] ?? null;
}
