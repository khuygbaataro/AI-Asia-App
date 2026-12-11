// Дүрийг зурах нэг оролт. Дэлгэцүүд зөвхөн энэ компонентийг ашиглана.
// Одоогийн рендер: 2D (react-native-svg). 3D (three/R3F, wardrobe.glb) бэлэн болоход `getRenderer`-д сольж,
// 3D ачаалж чадахгүй бол энэ 2D руу автоматаар буцна. Дэлгэцүүд өөрчлөгдөхгүй.

import { useEffect, useId, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import Svg from 'react-native-svg';

import { drawAvatar, drawItemIcon, iconViewBox, makeCtx, VIEW_H, VIEW_W } from './draw2d';
import type { AvatarRenderer, AvatarViewProps, CatalogItem } from './types';

export const renderer2d: AvatarRenderer = {
  kind: '2d',
  isSupported: async () => true,
  preload: async () => undefined,
};

/** Идэвхтэй рендер. 3D нэмэгдвэл энд сонгоно (isSupported бол 3D, үгүй бол 2D). */
export function getRenderer(): AvatarRenderer {
  return renderer2d;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (alive) setReduced(v);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

function cleanId(raw: string): string {
  return `av${raw.replace(/[^a-zA-Z0-9]/g, '')}`;
}

/** size = өргөн (px). Өндөр нь 1.5 дахин. */
export function AvatarView({
  look,
  size,
  animation = 'idle',
  label,
  crop,
}: AvatarViewProps & { label?: string; /** 'head' = зөвхөн толгой (үсний сонголтын жижиг дүрс). */ crop?: 'head' }) {
  const uid = cleanId(useId());
  const reduced = useReducedMotion();
  const waving = animation === 'wave';
  const [phase, setPhase] = useState<0 | 1>(0);
  const [bob] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!waving || reduced) return undefined;
    const t = setInterval(() => setPhase((p) => (p === 0 ? 1 : 0)), 420);
    return () => clearInterval(t);
  }, [waving, reduced]);

  useEffect(() => {
    if (reduced) {
      bob.setValue(0);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob, reduced]);

  const cfg = look.config;
  const itemsKey = look.items.map((i) => i.id).join('|');
  const drawn = useMemo(() => {
    const ctx = makeCtx(uid, cfg);
    return drawAvatar(ctx, { items: look.items, wave: waving ? phase : null, happy: waving });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, cfg, itemsKey, waving, phase]);

  const head = crop === 'head';
  const height = head ? (size * 148) / 130 : (size * VIEW_H) / VIEW_W;
  const viewBox = head ? '35 4 130 148' : `0 0 ${VIEW_W} ${VIEW_H}`;
  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{
        width: size,
        height,
        transform: head ? undefined : [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }],
      }}
    >
      <Svg width={size} height={height} viewBox={viewBox}>
        {drawn.defs}
        {drawn.body}
      </Svg>
    </Animated.View>
  );
}

/** Барааны жижиг дүрс (дэлгүүр, шүүгээний карт). */
export function ItemIcon({ item, width, height }: { item: CatalogItem; width: number; height: number }) {
  const uid = cleanId(useId());
  const drawn = useMemo(() => drawItemIcon(uid, item), [uid, item]);
  return (
    <View style={{ width, height }} pointerEvents="none">
      <Svg width={width} height={height} viewBox={iconViewBox(item.category)}>
        {drawn.defs}
        {drawn.body}
      </Svg>
    </View>
  );
}
