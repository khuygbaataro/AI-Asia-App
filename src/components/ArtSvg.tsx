// Өөрсдийн бэлэн SVG зураг (src/amar). Вэб дээр хөтөч өөрөө шууд уншина: react-native-svg-ээр задлавал
// зурагт 100 орчим React элемент үүсэж, олон дүртэй «Дүр» дэлгэц удааширдаг. Зөвхөн кодонд буй зурагт ашиглана.
import { createElement } from 'react';
import { Platform } from 'react-native';
import { SvgXml } from 'react-native-svg';

export function ArtSvg({ xml, width, height }: { xml: string; width: number; height: number }) {
  if (Platform.OS !== 'web') return <SvgXml xml={xml} width={width} height={height} />;
  return createElement('div', {
    style: { width, height, display: 'flex' },
    dangerouslySetInnerHTML: { __html: xml.replace('<svg ', '<svg width="100%" height="100%" ') },
  });
}
