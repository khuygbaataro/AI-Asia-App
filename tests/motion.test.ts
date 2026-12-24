// Вэб дээр Animated.loop кадр бүрт React-ийг шинэчилж, «Дүр» дэлгэц хоосон гацдаг байсан (12/19).
// Тасралтгүй хөдөлгөөн зөвхөн motion.tsx-ийн Loop-оор (вэб: CSS) явна.
import { cssFrame, makeLoop } from '../src/components/motion';
import { readText } from './readText';

const SCREENS = [
  'app/chat.tsx',
  'app/intro.tsx',
  'app/(tabs)/today.tsx',
  'app/(tabs)/avatar.tsx',
  'src/components/Amar.tsx',
  'src/components/decor.tsx',
  'src/components/MoodFace.tsx',
  'src/components/pro.tsx',
  'src/components/SoftCta.tsx',
  'src/components/VoiceNote.tsx',
  'src/components/ChatParts.tsx',
];

describe('continuous motion', () => {
  it.each(SCREENS)('%s has no Animated.loop', (file) => {
    expect(readText(file)).not.toContain('Animated.loop');
  });

  it('fills missing values with the resting pose', () => {
    expect(cssFrame({ translateY: -3 })).toEqual({ transform: 'translateY(-3%) rotate(0deg) scaleX(1) scaleY(1)', opacity: 1 });
  });

  it('builds a loop spec', () => {
    expect(makeLoop({}, { rotate: 3 }, 3200)).toMatchObject({ half: 3200, rest: 0, to: { rotate: 3 } });
  });
});
