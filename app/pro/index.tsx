// Pro горим: нүүр. AI дүр дээр хувцсыг кодоор шууд өмсгөнө (хүсэлт явуулахгүй), доор нь каталог.
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bullets, DressedFigure, fmtPro, NotSignedIn, Pill, useFigurePose } from '../../src/components/pro';
import { Btn, Card, Chip, EmergencyHeaderButton, H1, H2, LessonScreen, P } from '../../src/components/ui';
import { proText, ui } from '../../src/content';
import type { ProCategory, ProItem } from '../../src/pro/catalog';
import { getProItem, isDressable, orderUrl, PRO_CATEGORIES, proCatalog } from '../../src/pro/catalog';
import { slotOf, toggleEquip } from '../../src/pro/dress';
import { useProAccess } from '../../src/pro/signedIn';
import { useProFlow } from '../../src/state/proFlow';
import { useProState } from '../../src/state/pro';
import { colors, depth, font, fonts, layout, radius, space } from '../../src/theme';

const TAB_KEY: Record<ProCategory, 'top' | 'bottom' | 'dress'> = { tops: 'top', bottoms: 'bottom', 'one-pieces': 'dress' };
const EMOJI: Record<ProCategory, string> = { tops: '👕', bottoms: '👖', 'one-pieces': '👗' };

function priceText(item: ProItem): string | null {
  return item.priceCny > 0 ? fmtPro(proText.catalog.price, { cny: item.priceCny }) : null;
}

function openExternal(url: string): boolean {
  if (Platform.OS === 'web') {
    const w = globalThis as { open?: (u: string, t: string, f: string) => unknown };
    return Boolean(w.open?.(url, '_blank', 'noopener,noreferrer'));
  }
  void Linking.openURL(url);
  return true;
}

export default function ProHome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const access = useProAccess();
  const { width, height } = useWindowDimensions();
  const figure = useProState((st) => st.figure);
  const hydrate = useProState((st) => st.hydrate);
  const sizeFor = useProState((st) => st.sizeFor);
  const measurements = useProState((st) => st.measurements);
  const equipped = useProFlow((st) => st.equipped);
  const setEquipped = useProFlow((st) => st.setEquipped);
  const pose = useFigurePose(figure);
  const [cat, setCat] = useState<ProCategory | 'all'>('all');
  const [selId, setSelId] = useState<string | null>(null);
  const [bare, setBare] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [openFailed, setOpenFailed] = useState(false);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const exit = () => router.replace('/(tabs)/avatar');
  const t = proText.home;

  if (access !== 'ok') {
    return (
      <LessonScreen progress={0} onClose={exit}>
        {access === 'notSignedIn' ? <NotSignedIn onClose={exit} /> : null}
      </LessonScreen>
    );
  }

  const items = proCatalog.items.filter((i) => cat === 'all' || i.category === cat);
  const cardW = Math.floor((Math.min(layout.maxWidth, width) - space.lg * 2 - space.md) / 2);
  const sel = selId ? getProItem(selId) : undefined;
  const selEq = sel ? equipped[slotOf(sel)] : undefined;
  const selWorn = Boolean(sel && selEq && selEq.id === sel.id);

  const tap = (it: ProItem) => {
    setSelId(it.id);
    setConfirm(false);
    setOpenFailed(false);
    if (!isDressable(it)) return;
    const worn = equipped[slotOf(it)];
    const variant = worn && worn.id === it.id ? worn.variant : (it.variants?.[0]?.id ?? null);
    setEquipped(toggleEquip(equipped, it, variant));
    setBare(false);
  };

  const pickVariant = (it: ProItem, v: string) => {
    const cur = equipped[slotOf(it)];
    if (cur && cur.id === it.id && cur.variant === v) return;
    setEquipped(toggleEquip(equipped, it, v));
    setBare(false);
  };

  // ---- Размер, захиалга ----
  const st = proText.sizeSuggestion;
  let sizeBlock: React.ReactNode = null;
  if (sel) {
    const sg = sizeFor(sel);
    const hasAny = measurements.chestCm !== undefined || measurements.waistCm !== undefined || measurements.hipCm !== undefined || measurements.usualSize !== undefined;
    const line = sg
      ? sg.basis === 'usualSize'
        ? fmtPro(st.fromUsualSize, { usual: measurements.usualSize ?? '', size: sg.label })
        : fmtPro(st.match, { size: sg.label })
      : sel.sizes.length === 0
        ? st.noChart
        : hasAny
          ? st.outOfChart
          : st.noData;
    const url = orderUrl(sel);
    const agent = Boolean(sel.agentUrl);
    const o = proText.orderLink;
    const o2 = proText.orderLink2;
    sizeBlock = (
      <Card>
        <H2>{sel.title.replace(/\s*\(PLACEHOLDER\)/i, '')}</H2>
        {sel.placeholder ? <P small muted>{t.sampleGarment}</P> : null}
        {!isDressable(sel) ? <P small>{t.placeholderNote}</P> : null}
        {sel.variants && sel.variants.length > 0 ? (
          <View style={{ gap: space.xs }}>
            <Text style={s.small}>{t.colors}</Text>
            <View style={s.swatches}>
              {sel.variants.map((v) => (
                <Pressable
                  key={v.id}
                  testID={`variant-${v.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={v.label}
                  accessibilityState={{ selected: selEq?.variant === v.id }}
                  onPress={() => pickVariant(sel, v.id)}
                  style={[s.swatch, { backgroundColor: v.hex }, selEq?.variant === v.id && s.swatchOn]}
                />
              ))}
            </View>
          </View>
        ) : null}
        {isDressable(sel) ? (
          <Btn testID="toggle-worn" kind="secondary" label={selWorn ? t.takeOff : proText.catalog.tryOn} onPress={() => tap(sel)} />
        ) : null}
        <H2>{st.title}</H2>
        <P>{line}</P>
        <P small muted>{st.disclaimer}</P>
        <P small muted>{st.aiFree}</P>
        {!sg ? <Btn kind="secondary" label={st.addMeasurements} onPress={() => router.push('/pro/manage')} /> : null}
        {url ? (
          confirm ? (
            <>
              <H2>{o.confirmTitle}</H2>
              <P small>{fmtPro(o.confirmText, { store: agent ? o2.storeAgent : o2.storeTaobao })}</P>
              <Bullets items={o.points} />
              <P small muted>{o.noRush}</P>
              <Btn testID="order-open" label={agent ? o2.openAgent : o.openTaobao} onPress={() => setOpenFailed(!openExternal(url))} />
              {openFailed ? <P small>{o.openError}</P> : null}
              <Btn kind="ghost" label={o.cancel} onPress={() => setConfirm(false)} />
            </>
          ) : (
            <Btn testID="order" label={proText.tryOn.result.order} onPress={() => setConfirm(true)} />
          )
        ) : null}
      </Card>
    );
  }

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <View style={s.top}>
        <Pressable accessibilityRole="button" accessibilityLabel={ui.common.closeLesson} onPress={exit} hitSlop={12} style={s.closeBtn}>
          <Text style={s.close}>✕</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <H1>{t.title}</H1>
        </View>
        <EmergencyHeaderButton />
      </View>

      {figure && pose ? (
        <View style={s.stageWrap}>
          <DressedFigure
            uri={figure}
            pose={pose}
            equipped={equipped}
            bare={bare}
            maxHeight={Math.min(340, Math.max(220, height * 0.36))}
            maxWidth={layout.maxWidth}
            a11y={proText.aiFigure.result.a11y}
            aiLabel={proText.aiFigure.result.aiLabel}
          />
          <View style={s.toggle}>
            <Chip label={proText.tryOnScreen.figureTab} selected={bare} onPress={() => setBare(true)} />
            <Chip label={proText.tryOnScreen.resultTab} selected={!bare} onPress={() => setBare(false)} />
          </View>
        </View>
      ) : null}

      <ScrollView style={{ flex: 1 }} contentContainerStyle={[s.scroll, { paddingBottom: insets.bottom + space.xxl }]}>
        <View style={s.inner}>
          {!figure ? (
            <Card tone="soft">
              <P>{t.noFigure}</P>
              <Btn testID="pro-create" label={t.createFigure} onPress={() => router.push('/pro/flow')} />
            </Card>
          ) : (
            <>
              <P small muted>{proText.aiFigure.result.disclaimer}</P>
              <P small muted>{t.dressNote}</P>
            </>
          )}

          <View style={s.titleRow}>
            <H2>{proText.catalog.title}</H2>
            <Pill label={proText.catalog.badge} tone="mock" />
          </View>
          <P small muted>{figure ? t.tapHint : proText.catalog.source}</P>

          {sizeBlock}
          <View style={s.chips} accessibilityLabel={t.categoriesLabel}>
            <Chip label={proText.catalog.tabs.all} selected={cat === 'all'} onPress={() => setCat('all')} />
            {PRO_CATEGORIES.map((c) => (
              <Chip key={c} label={proText.catalog.tabs[TAB_KEY[c]]} selected={cat === c} onPress={() => setCat(c)} />
            ))}
          </View>

          {items.length === 0 ? <P muted>{proText.catalog.empty}</P> : null}
          <View style={s.grid}>
            {items.map((it) => {
              const price = priceText(it);
              const worn = equipped[slotOf(it)]?.id === it.id;
              return (
                <Pressable
                  key={it.id}
                  testID={`item-${it.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: worn }}
                  accessibilityLabel={fmtPro(proText.catalog.itemA11y, { title: it.title, price: price ?? t.placeholderBadge })}
                  onPress={() => tap(it)}
                  style={({ pressed }) => [s.card, worn && s.cardOn, { width: cardW, borderBottomWidth: pressed ? 2 : depth.tile + 2 }]}
                >
                  <View style={s.thumb}>
                    {it.imageUrl ? <Image source={{ uri: it.imageUrl }} accessibilityLabel="" resizeMode="cover" style={StyleSheet.absoluteFill} /> : <Text style={s.thumbEmoji}>{EMOJI[it.category]}</Text>}
                  </View>
                  <Text style={s.cardTitle} numberOfLines={2}>{it.title.replace(/\s*\(PLACEHOLDER\)/i, '')}</Text>
                  <View style={s.cardFoot}>
                    {price ? <Text style={s.price}>{price}</Text> : null}
                    {it.placeholder ? <Pill label={t.placeholderBadge} tone="example" /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
          {items.some((i) => i.priceCny > 0) ? <P small muted>{proText.catalog.priceNote}</P> : null}
          <Btn testID="pro-manage" kind="secondary" label={t.manage} onPress={() => router.push('/pro/manage')} />
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  closeBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  close: { fontFamily: fonts.black, fontSize: font.xl, color: colors.muted },
  stageWrap: { alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg },
  toggle: { flexDirection: 'row', gap: space.sm },
  scroll: { alignItems: 'center' },
  inner: { width: '100%', maxWidth: layout.maxWidth, paddingHorizontal: space.lg, paddingTop: space.md, gap: space.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.border, borderBottomColor: colors.borderDark, padding: space.sm, gap: space.sm, minHeight: 44 },
  cardOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  thumb: { width: '100%', aspectRatio: 1.3, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumbEmoji: { fontSize: 40 },
  cardTitle: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.heading, minHeight: 36 },
  cardFoot: { gap: space.xs },
  price: { fontFamily: fonts.black, fontSize: font.md, color: colors.primaryDark },
  small: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted },
  swatches: { flexDirection: 'row', gap: space.md },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, borderColor: colors.border },
  swatchOn: { borderColor: colors.heading },
});
