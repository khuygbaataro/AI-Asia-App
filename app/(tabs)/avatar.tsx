// Дүр: дүрийн урьдчилсан харалт, эрдэнийн дэлгүүр, шүүгээ. Дарахад шууд өмсөөд үзнэ (авах хүртэл юу ч хасагдахгүй).
// Цаг тоолуур, хямдрал, эргэлддэг бараа, жагсаалт байхгүй.
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { AvatarView, ItemIcon } from '../../src/avatar/AvatarView';
import { applyEquip, catalog, getItem, itemName, resolveLook } from '../../src/avatar/catalog';
import type { CatalogItem, Category, Equipped } from '../../src/avatar/types';
import { CATEGORIES } from '../../src/avatar/types';
import { fmt, GemChip, GemIcon, Sheet } from '../../src/components/avatarUi';
import { Btn, H2, P } from '../../src/components/ui';
import { PRO_ENABLED } from '../../src/pro/flag';
import { avatarText, proText } from '../../src/content';
import { useAccount } from '../../src/state/account';
import { colors, depth, font, fonts, layout, radius, space } from '../../src/theme';
import { clothingColors } from '../../src/theme/avatar';

type Filter = 'all' | 'free' | 'mine';
type View2 = 'shop' | 'closet';
type SheetKind = null | 'buy' | 'short' | 'earn';

interface Group {
  key: string;
  items: CatalogItem[];
}

const EMPTY: Equipped = { deel: null, top: null, bottom: null, shoes: null };
const ALL_IDS = catalog.items.map((i) => i.id);

function groupsOf(cat: Category): Group[] {
  const map = new Map<string, CatalogItem[]>();
  for (const it of catalog.items) {
    if (it.category !== cat) continue;
    map.set(it.mesh3d, [...(map.get(it.mesh3d) ?? []), it]);
  }
  return [...map.entries()].map(([key, items]) => ({ key, items }));
}

export default function AvatarTab() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const snapshot = useAccount((st) => st.snapshot);
  const buy = useAccount((st) => st.buy);
  const equip = useAccount((st) => st.equip);
  const testMode = useAccount((st) => st.testMode);
  const testGrant = useAccount((st) => st.testGrant);

  const t = avatarText.shop;
  const [view, setView] = useState<View2>('shop');
  const [cat, setCat] = useState<Category>('deel');
  const [filter, setFilter] = useState<Filter>('all');
  const [trialState, setTrialState] = useState<{ key: string; eq: Equipped } | null>(null);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [busy, setBusy] = useState(false);
  const buying = useRef(false);
  const [message, setMessage] = useState<string | null>(null);

  const equippedKey = snapshot ? CATEGORIES.map((c) => snapshot.equipped[c] ?? '-').join('|') : '';
  // Өмссөн хувцас солигдвол (авах, өмсөх, тайлах) туршилтын төлөв шинэчлэгдэнэ.
  const trial: Equipped = trialState && trialState.key === equippedKey ? trialState.eq : (snapshot?.equipped ?? EMPTY);
  const setTrial = (eq: Equipped) => setTrialState({ key: equippedKey, eq });

  const owned = useMemo(() => new Set(snapshot?.owned ?? []), [snapshot?.owned]);
  const balance = snapshot?.balance ?? 0;
  const eq = snapshot?.equipped ?? EMPTY;
  const isMine = (it: CatalogItem) => owned.has(it.id) || CATEGORIES.some((c) => eq[c] === it.id);
  const effFilter: Filter = view === 'closet' ? 'mine' : filter;

  const groups = useMemo(() => {
    const out: { group: Group; shown: CatalogItem }[] = [];
    for (const g of groupsOf(cat)) {
      const tryId = trial[cat];
      const current = g.items.find((i) => i.id === tryId);
      let pool = g.items;
      if (effFilter === 'free') pool = g.items.filter((i) => i.free);
      if (effFilter === 'mine') pool = g.items.filter(isMine);
      if (pool.length === 0) continue;
      const shown = (current && pool.includes(current) ? current : pool[0]) as CatalogItem;
      out.push({ group: g, shown });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat, effFilter, trial, snapshot?.owned, equippedKey]);

  if (!snapshot) return <View style={s.root} />;

  const look = resolveLook(snapshot.avatar ?? { version: 1, gender: 'female', age: 'adult', body: 'medium', skin: 'skin2', hairStyle: 'hair4', hairColor: 'black', eyes: 'dark' }, trial);
  const selectedId = trial[cat];
  const selected = selectedId ? getItem(selectedId) : undefined;
  const selGroup = selected ? groupsOf(cat).find((g) => g.items.some((i) => i.id === selected.id)) : undefined;

  const tryOn = (it: CatalogItem) => {
    const r = applyEquip(trial, it.category, it.id, ALL_IDS);
    if (r.ok) setTrial(r.equipped);
    setMessage(null);
  };

  const wear = async (it: CatalogItem) => {
    setBusy(true);
    const res = await equip(it.category, it.id);
    setBusy(false);
    setMessage(res.ok ? null : avatarText.closet.saveError);
  };

  const takeOff = async (c: Category) => {
    setBusy(true);
    const res = await equip(c, null);
    setBusy(false);
    setMessage(res.ok ? null : avatarText.closet.saveError);
  };

  const doBuy = async (it: CatalogItem) => {
    if (buying.current) return;
    buying.current = true;
    setBusy(true);
    const res = await buy(it.id);
    if (res.ok) {
      await equip(it.category, it.id);
      setSheet(null);
      setMessage(`${avatarText.purchase.successTitle}. ${avatarText.purchase.successText}`);
    } else {
      setMessage(res.error === 'owned' ? avatarText.purchase.alreadyOwned : avatarText.purchase.error);
      setSheet(null);
    }
    setBusy(false);
    buying.current = false;
  };

  const state = (it: CatalogItem): 'equipped' | 'owned' | 'free' | 'price' =>
    eq[it.category] === it.id ? 'equipped' : owned.has(it.id) ? 'owned' : it.free ? 'free' : 'price';

  const cols = width >= 520 ? 4 : 3;
  const cardW = Math.min(layout.maxWidth, width) - space.lg * 2;
  const cardSize = Math.floor((cardW - space.sm * (cols - 1)) / cols);

  const action = (() => {
    if (!selected) return <P muted small>{t.tryOnHint}</P>;
    const st = state(selected);
    if (st === 'equipped') return <Btn testID="shop-action" kind="secondary" label={t.buttons.takeOff} disabled={busy} onPress={() => void takeOff(selected.category)} />;
    if (st === 'owned' || st === 'free') return <Btn testID="shop-action" label={t.buttons.wear} disabled={busy} onPress={() => void wear(selected)} />;
    if (balance >= selected.price) return <Btn testID="shop-action" label={fmt(t.buttons.buy, { price: selected.price })} disabled={busy} onPress={() => setSheet('buy')} />;
    return <Btn testID="shop-action" kind="secondary" label={fmt(t.buttons.notEnough, { need: selected.price - balance })} onPress={() => setSheet('short')} />;
  })();

  const emptyText = effFilter === 'mine' ? t.empty.mine : t.empty.category;

  return (
    <View style={s.root}>
      <View style={s.head}>
        <View style={s.avatarBox}>
          <AvatarView look={look} size={104} label={avatarText.onboarding.previewA11y} />
        </View>
        <View style={s.headSide}>
          <Text style={s.name} numberOfLines={1}>
            {snapshot.displayName ?? ''}
          </Text>
          <View style={{ alignSelf: 'flex-start' }}>
            <GemChip balance={balance} onPress={() => setSheet('earn')} />
          </View>
          <View style={s.seg}>
            {(['shop', 'closet'] as const).map((v) => (
              <Pressable key={v} accessibilityRole="tab" accessibilityState={{ selected: view === v }} onPress={() => setView(v)} style={[s.segItem, view === v && s.segOn]}>
                <Text style={[s.segText, view === v && { color: colors.primaryDark }]}>{v === 'shop' ? t.shopTab : t.closetTab}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable testID="edit-avatar" accessibilityRole="button" onPress={() => router.push('/create?edit=1')} style={s.editBtn}>
            <Text style={s.editText}>✎ {avatarText.editAvatar.title}</Text>
          </Pressable>
        </View>
      </View>

      {PRO_ENABLED ? (
        <Pressable testID="pro-entry" accessibilityRole="button" onPress={() => router.push('/pro')} style={s.proCard}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.proTitle}>
              {proText.entryCard.title} <Text style={s.proBadge}>· {proText.entryCard.badge}</Text>
            </Text>
            <Text style={s.proText} numberOfLines={2}>{proText.entryCard.text}</Text>
          </View>
          <Text style={s.proGo}>{proText.entryCard.button} ›</Text>
        </Pressable>
      ) : null}

      <View style={s.tabs}>
        {CATEGORIES.map((c) => (
          <Pressable key={c} testID={`cat-${c}`} accessibilityRole="tab" accessibilityState={{ selected: cat === c }} onPress={() => setCat(c)} style={[s.tab, cat === c && s.tabOn]}>
            <Text style={[s.tabText, cat === c && { color: colors.primaryDark }]}>{t.tabs[c]}</Text>
          </Pressable>
        ))}
      </View>

      {view === 'shop' ? (
        <View style={s.chips}>
          {(['all', 'free', 'mine'] as const).map((f) => (
            <Pressable key={f} accessibilityRole="button" accessibilityState={{ selected: filter === f }} onPress={() => setFilter(f)} style={[s.chip, filter === f && s.chipOn]}>
              <Text style={[s.chipText, filter === f && { color: colors.primaryDark }]}>{t.filters[f]}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <View style={{ paddingHorizontal: space.lg }}>
          <P muted small>
            {avatarText.closet.intro}
          </P>
        </View>
      )}

      <ScrollView style={{ flex: 1 }} contentContainerStyle={s.gridWrap}>
        {groups.length === 0 ? (
          <View style={{ gap: space.md, paddingTop: space.md }}>
            <P muted>{view === 'closet' ? avatarText.closet.empty : emptyText}</P>
            {view === 'closet' ? <Btn kind="secondary" label={avatarText.closet.toShop} onPress={() => setView('shop')} /> : null}
          </View>
        ) : (
          <View style={s.grid}>
            {groups.map(({ group, shown }) => {
              const st = state(shown);
              const on = trial[cat] !== null && group.items.some((i) => i.id === trial[cat]);
              const stateText = st === 'equipped' ? t.badges.equipped : st === 'owned' ? t.badges.owned : st === 'free' ? t.badges.free : fmt(t.price, { price: shown.price });
              return (
                <Pressable
                  key={group.key}
                  testID={`card-${shown.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={fmt(t.itemA11y, { title: itemName(shown), state: stateText })}
                  accessibilityState={{ selected: on }}
                  onPress={() => tryOn(shown)}
                  style={[s.card, { width: cardSize }, on && s.cardOn]}
                >
                  <ItemIcon item={shown} width={cardSize - 16} height={Math.round((cardSize - 16) * 0.8)} />
                  <Text style={s.cardName} numberOfLines={2}>
                    {itemName(shown)}
                  </Text>
                  <View style={[s.badge, st === 'equipped' && s.badgeEq, (st === 'owned' || st === 'free') && s.badgeOk]}>
                    {st === 'price' ? <GemIcon size={14} /> : null}
                    <Text style={[s.badgeText, st === 'equipped' && { color: colors.onPrimary }]}>{st === 'price' ? String(shown.price) : stateText}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      <View style={s.bottom}>
        {selGroup && selGroup.items.length > 1 ? (
          <View style={s.colors}>
            <Text style={s.colorsLabel}>{t.colors}</Text>
            {selGroup.items.map((it, i) => {
              const own = isMine(it) || it.free;
              return (
                <Pressable
                  key={it.id}
                  accessibilityRole="button"
                  accessibilityLabel={fmt(own ? t.colorOwnedA11y : t.colorA11y, { n: i + 1 })}
                  accessibilityState={{ selected: selected?.id === it.id }}
                  onPress={() => tryOn(it)}
                  hitSlop={4}
                  style={[s.dotOuter, selected?.id === it.id && s.dotOn]}
                >
                  <View style={[s.dot, { backgroundColor: clothingColors[it.colorId] ?? '#999' }]}>{own ? <Text style={s.dotTick}>✓</Text> : null}</View>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {message ? <P small>{message}</P> : null}
        {action}
      </View>

      <Sheet visible={sheet === 'buy' && Boolean(selected)} onClose={() => setSheet(null)}>
        {selected ? (
          <>
            <H2>{avatarText.purchase.confirmTitle}</H2>
            <View style={s.sheetItem}>
              <ItemIcon item={selected} width={110} height={88} />
              <View style={{ flex: 1, gap: space.xs }}>
                <Text style={s.cardName}>{itemName(selected)}</Text>
                <View style={s.priceRow}>
                  <GemIcon size={18} />
                  <Text style={s.priceText}>{selected.price}</Text>
                </View>
              </View>
            </View>
            <P>{fmt(avatarText.purchase.balanceChange, { from: balance, to: balance - selected.price })}</P>
            <P muted small>
              {avatarText.purchase.keepForever}
            </P>
            <Btn testID="buy-confirm" label={busy ? avatarText.purchase.processing : avatarText.purchase.confirm} disabled={busy} onPress={() => void doBuy(selected)} />
            <Btn kind="ghost" label={avatarText.purchase.cancel} onPress={() => setSheet(null)} />
          </>
        ) : null}
      </Sheet>

      <Sheet visible={sheet === 'short' && Boolean(selected)} onClose={() => setSheet(null)}>
        {selected ? (
          <>
            <H2>{fmt(t.notEnough.title, { need: selected.price - balance })}</H2>
            <P>{t.notEnough.text}</P>
            <Btn kind="secondary" label={t.notEnough.howToEarn} onPress={() => setSheet('earn')} />
            <Btn label={t.notEnough.keepLooking} onPress={() => setSheet(null)} />
          </>
        ) : null}
      </Sheet>

      <Sheet visible={sheet === 'earn'} onClose={() => setSheet(null)}>
        <H2>{avatarText.earn.title}</H2>
        {avatarText.earn.items.map((e) => (
          <View key={e.text} style={s.earnRow}>
            <Text style={s.earnText}>{e.text}</Text>
            <View style={s.priceRow}>
              <GemIcon size={16} />
              <Text style={s.priceText}>{e.amount}</Text>
            </View>
          </View>
        ))}
        <P small>{avatarText.earn.dailyMax}</P>
        <P small>{avatarText.earn.oneIsEnough}</P>
        {avatarText.earn.rules.map((r) => (
          <P key={r} small muted>
            • {r}
          </P>
        ))}
        {testMode ? (
          <>
            <Btn testID="test-grant" kind="secondary" label={t.testGrant} onPress={() => void testGrant()} />
            <P muted small>
              {t.testGrantNote}
            </P>
          </>
        ) : null}
        <Btn label={avatarText.earn.close} onPress={() => setSheet(null)} />
      </Sheet>
    </View>
  );
}

const s = StyleSheet.create({
  proCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginHorizontal: space.lg, marginTop: space.md, minHeight: 56, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.plumSoft, borderWidth: 2, borderColor: colors.plum },
  proTitle: { fontFamily: fonts.black, fontSize: font.md, color: colors.plumDark },
  proBadge: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted },
  proText: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.text },
  proGo: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.plumDark },
  root: { flex: 1, backgroundColor: colors.bg, width: '100%', maxWidth: layout.maxWidth + space.lg * 2, alignSelf: 'center' },
  head: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.lg, paddingTop: space.xs, alignItems: 'center' },
  avatarBox: { width: 128, height: 168, alignItems: 'center', justifyContent: 'center', borderRadius: radius.xl, backgroundColor: colors.primarySoft },
  headSide: { flex: 1, gap: space.sm },
  name: { fontFamily: fonts.black, fontSize: font.lg, color: colors.heading },
  seg: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.md, padding: 3, gap: 3 },
  segItem: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  segOn: { backgroundColor: colors.card, borderWidth: 2, borderColor: colors.primary },
  segText: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted },
  editBtn: { minHeight: 36, justifyContent: 'center' },
  editText: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.primary },
  tabs: { flexDirection: 'row', gap: space.xs, paddingHorizontal: space.lg, marginTop: space.md },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 2, borderColor: colors.border, borderBottomWidth: depth.tile, borderBottomColor: colors.borderDark },
  tabOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary, borderBottomColor: colors.primaryDark },
  tabText: { fontFamily: fonts.black, fontSize: font.sm, color: colors.muted },
  chips: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.sm },
  chip: { minHeight: 36, paddingHorizontal: space.md, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 2, borderColor: colors.border },
  chipOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  chipText: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted },
  gridWrap: { padding: space.lg, paddingBottom: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  card: { alignItems: 'center', gap: 4, padding: 8, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.border, borderBottomWidth: depth.tile + 1, borderBottomColor: colors.borderDark, backgroundColor: colors.card },
  cardOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary, borderBottomColor: colors.primaryDark },
  cardName: { fontFamily: fonts.bold, fontSize: 12, color: colors.text, textAlign: 'center', minHeight: 30 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, minHeight: 22, borderRadius: radius.pill, backgroundColor: colors.surface },
  badgeEq: { backgroundColor: colors.primary },
  badgeOk: { backgroundColor: colors.sunSoft },
  badgeText: { fontFamily: fonts.black, fontSize: 12, color: colors.heading },
  bottom: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md, gap: space.xs, borderTopWidth: 2, borderTopColor: colors.border, backgroundColor: colors.bg },
  colors: { flexDirection: 'row', alignItems: 'center', gap: space.xs, flexWrap: 'wrap' },
  colorsLabel: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted, marginRight: space.xs },
  dotOuter: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'transparent' },
  dotOn: { borderColor: colors.primary },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0,0,0,0.15)' },
  dotTick: { color: '#fff', fontSize: 12, fontFamily: fonts.black, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 2 },
  sheetItem: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  priceText: { fontFamily: fonts.black, fontSize: font.md, color: colors.primaryDark },
  earnRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: space.xs, borderBottomWidth: 1, borderBottomColor: colors.border },
  earnText: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text, flex: 1 },
});
