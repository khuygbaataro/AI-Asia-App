// Цаасан хуудас: интрогийн төгсгөлд дэлгэгдсэн цаас, тавтай морил ба зөвшөөрлийн дэлгэц нэг "цаас" болж үргэлжилнэ.
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WallBackdrop } from './IntroScene';
import { DraftBadge, EmergencyHeaderButton, H1 } from './ui';
import { layout, paper, radius, space } from '../theme';

export const PAPER_MARGIN = space.md;
/** Дээд зурвас: яаралтай тусламжийн товчид зориулсан зай (интро ба цаасан дэлгэц ижил). */
export const PAPER_TOP = 52;

export function PaperSheet({
  title,
  draft,
  children,
  backdrop = true,
  emergency = true,
}: {
  title?: string;
  draft?: boolean;
  children?: ReactNode;
  /** false бол арын өнгөгүй (интрогийн анимейшн дотор цаасыг дангаар нь хөдөлгөнө). */
  backdrop?: boolean;
  /** Зүүн дээд буланд яаралтай тусламжийн товч (интро өөрийнхөөрөө үзүүлнэ). */
  emergency?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        s.outer,
        {
          paddingTop: insets.top + PAPER_TOP,
          paddingBottom: insets.bottom + PAPER_MARGIN,
        },
      ]}
    >
      {backdrop ? <WallBackdrop /> : null}
      {emergency ? (
        <View style={[s.emergency, { top: insets.top + space.sm }]}>
          <EmergencyHeaderButton />
        </View>
      ) : null}
      <View style={s.sheet}>
        <ScrollView contentContainerStyle={s.content}>
          <View style={s.inner}>
            {draft ? <DraftBadge /> : null}
            {title ? <H1>{title}</H1> : null}
            {children}
          </View>
        </ScrollView>
        <View pointerEvents="none" style={[s.roll, s.rollTop]} />
        <View pointerEvents="none" style={[s.roll, s.rollBottom]} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  outer: {
    flex: 1,
    paddingHorizontal: PAPER_MARGIN,
    alignItems: 'center',
  },
  emergency: { position: 'absolute', left: space.lg },
  sheet: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxWidth,
    backgroundColor: paper.sheet,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: paper.edge,
    overflow: 'hidden',
  },
  content: { padding: space.lg, paddingTop: space.xl + 8, paddingBottom: space.xxl * 2 },
  inner: { width: '100%', gap: space.md },
  roll: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 14,
    backgroundColor: paper.roll,
    borderColor: paper.rollEdge,
  },
  rollTop: { top: 0, borderBottomWidth: 2 },
  rollBottom: { bottom: 0, borderTopWidth: 2 },
});
