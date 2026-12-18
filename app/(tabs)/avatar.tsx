// Миний дүр (brand book v1): услах → 10 шат, хэрэгсэл авч өмсүүлэх.
// Дүр хатахгүй, жижгэрэхгүй, уйлахгүй. Цаг тоолуур, хямдрал, хоцрогдлын сануулга байхгүй.
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { AmarSlot, ItemId } from '../../src/amar/rules';
import { findItem, ITEMS, MAX_LEVEL, SLOTS, slotVisible, WATER_FOR_STEP, WATERINGS_PER_LEVEL } from '../../src/amar/rules';
import { Amar, AmarItemIcon, stageLabel, WaterChip, WaterDrop } from '../../src/components/Amar';
import { fmt } from '../../src/components/avatarUi';
import { Btn, DraftBadge, H1, H2, P } from '../../src/components/ui';
import { WateringCan } from '../../src/components/WateringCan';
import { amarText } from '../../src/content';
import type { StepKind } from '../../src/psych/habit';
import { dayKey, stepsOn } from '../../src/psych/habit';
import { canCelebrate, useAccount } from '../../src/state/account';
import { useAmar, useWater } from '../../src/state/amar';
import { activitiesOf, useApp } from '../../src/state/store';
import { colors, font, fonts, layout, radius, space } from '../../src/theme';

const native = Platform.OS !== 'web';
const STEP_ROUTES = { mood: '/mood', exercise: '/exercise', journal: '/journal' } as const;
/** Brand book 5, 7: баяртай төрх 1.8 сек. */
const HAPPY_MS = 1800;
const t = amarText.ui;

export default function AmarTab() {
  const router = useRouter();
  const amar = useAmar((s) => s.amar);
  const doWater = useAmar((s) => s.water);
  const buy = useAmar((s) => s.buy);
  const wear = useAmar((s) => s.wear);
  const takeOff = useAmar((s) => s.takeOff);
  const { earned, left } = useWater();
  const data = useApp((s) => s.data);

  const [pour, setPour] = useState(0);
  const [pop, setPop] = useState(0);
  const [happy, setHappy] = useState(false);
  const [slot, setSlot] = useState<AmarSlot>('hat');
  const [tryId, setTryId] = useState<ItemId | null>(null);
  const [pulse] = useState(() => new Animated.Value(1));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const stage = amarText.stages[amar.level - 1];
  const full = amar.level >= MAX_LEVEL;
  const done = stepsOn(activitiesOf(data), dayKey(new Date()));
  const trying = tryId ? findItem(tryId) : undefined;
  const worn = trying && slotVisible(trying.slot, amar.level) ? { ...amar.worn, [trying.slot]: trying.id } : amar.worn;

  const water = () => {
    const r = doWater(earned);
    if (!r.ok) return;
    setPour((n) => n + 1);
    Animated.sequence([
      Animated.timing(pulse, { toValue: 1.12, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: native }),
      Animated.timing(pulse, { toValue: 1, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: native }),
    ]).start();
    if (!r.leveledUp) return;
    AccessibilityInfo.announceForAccessibility(stageLabel(r.state.level));
    // Crisis-ийн дараах нам гүм үед шат ахина, гэхдээ баярын хөдөлгөөнгүй.
    if (!canCelebrate(useAccount.getState().crisisAt, Date.now())) return;
    setPop((n) => n + 1);
    setHappy(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setHappy(false), HAPPY_MS);
  };

  const itemAction = () => {
    if (!slotVisible(slot, amar.level)) {
      return (
        <P small muted>
          {amar.level < 2 ? t.seedNote : t.neckNote}
        </P>
      );
    }
    if (!trying) {
      return (
        <P small muted>
          {t.tryHint}
        </P>
      );
    }
    if (amar.worn[trying.slot] === trying.id) {
      return (
        <Btn
          testID="item-action"
          kind="secondary"
          label={t.takeOff}
          onPress={() => {
            takeOff(trying.slot);
            setTryId(null);
          }}
        />
      );
    }
    if (amar.owned.includes(trying.id)) return <Btn testID="item-action" label={t.wear} onPress={() => wear(trying.id)} />;
    const missing = trying.price - left;
    return (
      <Btn
        testID="item-action"
        label={missing > 0 ? fmt(t.need, { n: missing }) : fmt(t.buy, { price: trying.price })}
        disabled={missing > 0}
        onPress={() => buy(earned, trying.id)}
      />
    );
  };

  return (
    <ScrollView style={s.scroll} contentContainerStyle={s.content}>
      <View style={s.inner}>
        <View style={s.topRow}>
          <DraftBadge />
          <Animated.View style={{ transform: [{ scale: pulse }] }}>
            <WaterChip water={left} />
          </Animated.View>
        </View>
        <H1>{t.title}</H1>

        <View style={s.hero}>
          <View style={s.stage}>
            <Amar level={amar.level} worn={worn} happy={happy} size={220} crop={false} popKey={pop} />
            <WateringCan playKey={pour} />
          </View>
          <Text testID="amar-stage" accessibilityLiveRegion="polite" style={s.stageName}>
            {fmt(t.stageLine, { n: amar.level, name: stage?.name ?? '' })}
          </Text>
          <Text style={s.stageText}>{stage?.text}</Text>
          {full ? (
            <P>{t.full}</P>
          ) : (
            <>
              <View style={s.drops} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {Array.from({ length: WATERINGS_PER_LEVEL }, (_, i) => (
                  <WaterDrop key={i} size={26} color={i < amar.waterings ? colors.water : colors.primarySoft} />
                ))}
              </View>
              <P small muted>
                {fmt(t.waterLeft, { n: WATERINGS_PER_LEVEL - amar.waterings })}
              </P>
              <Btn testID="water-button" label={t.waterButton} disabled={left < 1} onPress={water} />
              {left < 1 ? <P small>{t.noWater}</P> : null}
            </>
          )}
        </View>

        <Text style={s.idea}>«{t.idea}»</Text>

        <View style={s.card}>
          <H2>{t.earnTitle}</H2>
          {t.earn.map((e) => {
            const kind = e.kind as StepKind;
            return (
              <Pressable
                key={kind}
                testID={`earn-${kind}`}
                accessibilityRole="button"
                onPress={() => router.push(STEP_ROUTES[kind])}
                style={({ pressed }) => [s.earnRow, pressed && { opacity: 0.8 }]}
              >
                <Text style={s.earnText}>{e.text}</Text>
                {done.has(kind) ? (
                  <Text style={s.earnDone}>✓ {t.doneToday}</Text>
                ) : (
                  <View style={s.amount}>
                    <WaterDrop size={18} />
                    <Text style={s.amountText}>+{WATER_FOR_STEP[kind]}</Text>
                    <Text style={s.earnGo}>›</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
          <P small muted>
            {t.earnOnce}
          </P>
          <P small muted>
            {t.never}
          </P>
        </View>

        <View style={s.card}>
          <H2>{t.itemsTitle}</H2>
          <View style={s.slots} accessibilityRole="tablist">
            {SLOTS.map((k) => (
              <Pressable
                key={k}
                testID={`slot-${k}`}
                accessibilityRole="tab"
                accessibilityState={{ selected: slot === k }}
                onPress={() => {
                  setSlot(k);
                  setTryId(null);
                }}
                style={[s.slot, slot === k && s.slotOn]}
              >
                <Text numberOfLines={1} style={[s.slotText, slot === k && s.slotTextOn]}>
                  {t.slots[k]}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={s.items}>
            {ITEMS.filter((i) => i.slot === slot).map((it) => {
              const state = amar.worn[it.slot] === it.id ? t.worn : amar.owned.includes(it.id) ? t.owned : null;
              return (
                <Pressable
                  key={it.id}
                  testID={`item-${it.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: tryId === it.id }}
                  accessibilityLabel={`${it.name}, ${state ?? fmt(t.water, { n: it.price })}`}
                  onPress={() => setTryId(tryId === it.id ? null : it.id)}
                  style={[s.item, tryId === it.id && s.itemOn]}
                >
                  <AmarItemIcon id={it.id} width={96} height={64} />
                  <Text style={s.itemName}>{it.name}</Text>
                  {state ? (
                    <Text style={s.itemState}>{state}</Text>
                  ) : (
                    <View style={s.amount}>
                      <WaterDrop size={14} />
                      <Text style={s.itemPrice}>{it.price}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
          {itemAction()}
        </View>

        <View style={s.card}>
          <H2>{t.growthTitle}</H2>
          <View style={s.stages}>
            {amarText.stages.map((st, i) => {
              const n = i + 1;
              const reached = n <= amar.level;
              const line = fmt(t.stageLine, { n, name: st.name });
              return (
                <View key={st.name} style={[s.stageCell, n === amar.level && s.stageNow]}>
                  <View style={{ opacity: reached ? 1 : 0.35 }}>
                    <Amar level={n} size={78} crop={false} still label={line} />
                  </View>
                  <Text style={s.cellName}>{line}</Text>
                  <Text style={s.cellText}>{n === amar.level ? t.stageNow : reached ? '✓' : t.stageLocked}</Text>
                </View>
              );
            })}
          </View>
        </View>
        <P small muted>
          {t.localNote}
        </P>
      </View>
    </ScrollView>
  );
}

const panel = {
  padding: space.lg,
  borderRadius: radius.xl,
  borderWidth: 1.5,
  borderColor: colors.border,
  backgroundColor: colors.card,
} as const;

const s = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, paddingBottom: space.xxl * 2 },
  inner: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', gap: space.md },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hero: { ...panel, alignItems: 'center', gap: space.sm },
  stage: { width: 250, height: 246, alignItems: 'center', justifyContent: 'flex-end' },
  stageName: { fontFamily: fonts.black, fontSize: font.xl, color: colors.heading, textAlign: 'center' },
  stageText: { fontFamily: fonts.body, fontSize: font.md, color: colors.muted, textAlign: 'center' },
  drops: { flexDirection: 'row', gap: space.sm, paddingTop: space.xs },
  idea: { fontFamily: fonts.quote, fontSize: font.lg, lineHeight: 28, color: colors.primary, textAlign: 'center', paddingHorizontal: space.lg },
  card: { ...panel, gap: space.md },
  earnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    minHeight: 48,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  earnText: { flex: 1, fontFamily: fonts.bold, fontSize: font.md, color: colors.text },
  earnGo: { fontFamily: fonts.black, fontSize: font.lg, color: colors.muted },
  earnDone: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.active },
  amount: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  amountText: { fontFamily: fonts.black, fontSize: font.md, color: colors.waterText },
  slots: { flexDirection: 'row', gap: space.xs },
  slot: {
    flexGrow: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
  },
  slotOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  slotText: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted },
  slotTextOn: { color: colors.primaryDark },
  items: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  item: {
    flexGrow: 1,
    flexBasis: '45%',
    alignItems: 'center',
    gap: space.xs,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  itemOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  itemName: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.text, textAlign: 'center' },
  itemPrice: { fontFamily: fonts.black, fontSize: font.sm, color: colors.waterText },
  itemState: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.active },
  stages: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' },
  stageCell: {
    width: 104,
    alignItems: 'center',
    gap: 2,
    paddingVertical: space.sm,
    paddingHorizontal: 4,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  stageNow: { borderColor: colors.primary, backgroundColor: colors.surface },
  cellName: { fontFamily: fonts.bold, fontSize: 12, color: colors.heading, textAlign: 'center' },
  cellText: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
});
