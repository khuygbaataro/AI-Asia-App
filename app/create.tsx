// Дүр үүсгэх (Zepeto маягийн "хичээл"): хүйс → нас → биеийн хэлбэр → төрх → хувцас → нэр → мэндчилгээ.
// ?edit=1 бол засах горим (хувцас, мэндчилгээгүй). Дүр бүх алхамд шууд өөрчлөгдөж харагдана.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AvatarView } from '../src/avatar/AvatarView';
import { catalog, resolveLook } from '../src/avatar/catalog';
import { CREATE_STEPS, defaultAvatar, EDIT_STEPS, outfitEquipped, outfitSteps, randomLook, withGender } from '../src/avatar/creation';
import type { CreateStep } from '../src/avatar/creation';
import { NAME_ERROR_TEXT_KEY, NAME_MAX, validateAvatarName } from '../src/avatar/name';
import type { AgePreset, AvatarConfig, BodyShape, Equipped, Gender } from '../src/avatar/types';
import { AGE_PRESETS, BODY_SHAPES, EYE_COLORS, GENDERS, HAIR_COLORS, HAIR_STYLES, SKIN_TONES } from '../src/avatar/types';
import { fmt, GemIcon, Sparkle } from '../src/components/avatarUi';
import { Btn, callHotline, Card, EmergencyHeaderButton, H1, H2, P, ProgressBar, Tile } from '../src/components/ui';
import { avatarText, ui } from '../src/content';
import { useAccount } from '../src/state/account';
import { colors, depth, font, fonts, layout, radius, space } from '../src/theme';
import { eyeColors, hairColors, skinColors } from '../src/theme/avatar';

type LookTab = 'skin' | 'hair' | 'hairColor' | 'eyes';
const LOOK_TABS: LookTab[] = ['skin', 'hair', 'hairColor', 'eyes'];

function Silhouette({ shape, on }: { shape: BodyShape; on: boolean }) {
  const w = shape === 'slim' ? 17 : shape === 'broad' ? 29 : 23;
  const fill = on ? colors.primary : colors.borderDark;
  return (
    <Svg width={64} height={86} viewBox="0 0 64 86">
      <Circle cx={32} cy={13} r={10} fill={fill} />
      <Path
        d={`M${32 - w} 70 C${32 - w} 38 ${32 - w + 3} 28 ${32 - w + 12} 26 L${32 + w - 12} 26 C${32 + w - 3} 28 ${32 + w} 38 ${32 + w} 70 Z`}
        fill={fill}
      />
      <Rect x={32 - w * 0.55} y={66} width={w * 0.45} height={18} rx={4} fill={fill} />
      <Rect x={32 + w * 0.1} y={66} width={w * 0.45} height={18} rx={4} fill={fill} />
    </Svg>
  );
}

function Swatch({ color, on, label, onPress, size = 46 }: { color: string; on: boolean; label: string; onPress: () => void; size?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      hitSlop={4}
      style={[s.swatchOuter, { width: size, height: size, borderRadius: size / 2 }, on && s.swatchOn]}
    >
      <View style={{ width: size - 12, height: size - 12, borderRadius: size, backgroundColor: color, borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)' }} />
    </Pressable>
  );
}

export default function Create() {
  const router = useRouter();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const isEdit = edit === '1';
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const snapshot = useAccount((st) => st.snapshot);
  const mode = useAccount((st) => st.mode);
  const saveProfile = useAccount((st) => st.saveProfile);
  const equip = useAccount((st) => st.equip);
  const markCrisis = useAccount((st) => st.markCrisis);
  const celebrate = useAccount((st) => st.celebrate);

  const steps: readonly CreateStep[] = isEdit ? EDIT_STEPS : CREATE_STEPS;
  const [idx, setIdx] = useState(0);
  const [cfg, setCfg] = useState<AvatarConfig>(() => snapshot?.avatar ?? defaultAvatar());
  const [outfitId, setOutfitId] = useState<string>(catalog.starterOutfits[0]?.id ?? 'casual');
  const [tab, setTab] = useState<LookTab>('skin');
  const [name, setName] = useState(snapshot?.displayName ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [crisis, setCrisis] = useState(false);
  const [saving, setSaving] = useState(false);

  const t = avatarText.onboarding;
  const step = steps[idx] ?? 'style';
  const outfit = catalog.starterOutfits.find((o) => o.id === outfitId) ?? catalog.starterOutfits[0];
  const equipped: Equipped = useMemo(
    () => (isEdit && snapshot ? snapshot.equipped : outfit ? outfitEquipped(outfit) : { deel: null, top: null, bottom: null, shoes: null }),
    [isEdit, snapshot, outfit],
  );
  const look = useMemo(() => resolveLook(cfg, equipped), [cfg, equipped]);

  const set = <K extends keyof AvatarConfig>(k: K, v: AvatarConfig[K]) => setCfg((c) => ({ ...c, [k]: v }));
  const previewSize = Math.max(120, Math.min(170, Math.floor((winH - 520) * 0.66)));

  const back = () => {
    if (idx > 0 && step !== 'welcome') setIdx(idx - 1);
    else if (isEdit) router.back();
    else router.replace('/signin');
  };

  const saveName = async () => {
    setNameError(null);
    setCrisis(false);
    const check = validateAvatarName(name);
    if (!check.ok) {
      if (check.error === 'crisis') {
        markCrisis();
        setCrisis(true);
      } else {
        setNameError(avatarText.onboarding.nameValidation[NAME_ERROR_TEXT_KEY[check.error] as keyof typeof avatarText.onboarding.nameValidation] ?? '');
      }
      return;
    }
    setSaving(true);
    const res = await saveProfile(check.name, cfg);
    if (!res.ok) {
      setSaving(false);
      if (res.error === 'name' && res.name.error === 'crisis') setCrisis(true);
      else setNameError(avatarText.onboarding.nameValidation.saveError);
      return;
    }
    if (!isEdit && outfit) {
      for (const [slot, id] of outfitSteps(outfit)) await equip(slot, id);
    }
    setSaving(false);
    if (isEdit) router.replace('/avatar');
    else setIdx(idx + 1);
  };

  const footer = (() => {
    if (step === 'welcome') {
      return (
        <>
          <Btn testID="create-to-shop" label={t.welcome.toShop} onPress={() => router.replace('/avatar')} />
          <Btn kind="secondary" label={t.welcome.toToday} onPress={() => router.replace('/today')} />
        </>
      );
    }
    if (step === 'name') {
      return (
        <>
          <Btn testID="create-save" label={saving ? t.saving : isEdit ? avatarText.editAvatar.save : t.name.save} disabled={saving || crisis || name.trim().length === 0} onPress={() => void saveName()} />
          {idx > 0 ? <Btn kind="ghost" label={t.back} onPress={back} /> : null}
        </>
      );
    }
    return (
      <>
        <Btn testID="create-next" label={ui.common.continue} onPress={() => setIdx(idx + 1)} />
        {idx > 0 ? <Btn kind="ghost" label={t.back} onPress={back} /> : null}
      </>
    );
  })();

  const title =
    step === 'style' ? t.style.title : step === 'age' ? t.age.title : step === 'body' ? t.bodyShape.title : step === 'look' ? t.look.title : step === 'outfit' ? t.outfit.title : step === 'name' ? t.name.title : fmt(t.welcome.title, { name: snapshot?.displayName ?? name });
  const hint =
    step === 'style' ? t.style.hint : step === 'age' ? t.age.hint : step === 'body' ? t.bodyShape.hint : step === 'outfit' ? t.outfit.hint : step === 'name' ? t.name.hint : null;

  const welcome = step === 'welcome';
  const tabLabel = (k: LookTab) => t.look.tabs[k];

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <View style={s.top}>
        <View style={s.topInner}>
          {welcome ? <View style={{ width: 28 }} /> : (
            <Pressable accessibilityRole="button" accessibilityLabel={ui.common.closeLesson} onPress={back} hitSlop={12} style={s.closeBtn}>
              <Text style={s.close}>✕</Text>
            </Pressable>
          )}
          <View style={{ flex: 1 }}>
            <ProgressBar value={(idx + 1) / steps.length} />
          </View>
          <EmergencyHeaderButton />
        </View>
      </View>

      <View style={[s.stage, { height: previewSize * 1.5 + 12 }]}>
        <View style={s.stageGlow} />
        <AvatarView look={look} size={previewSize} animation={welcome ? 'wave' : 'idle'} label={t.previewA11y} />
        {welcome ? <Sparkle show={celebrate} /> : null}
      </View>

      <ScrollView style={s.body} contentContainerStyle={s.bodyContent} keyboardShouldPersistTaps="handled">
        <View style={s.inner}>
          <H1>{title}</H1>
          {hint ? <P muted>{hint}</P> : null}

          {step === 'style' ? (
            <View style={s.row}>
              {GENDERS.map((g: Gender) => (
                <View key={g} style={{ flex: 1 }}>
                  <Tile testID={`style-${g}`} label={g === 'male' ? t.style.male : t.style.female} selected={cfg.gender === g} onPress={() => setCfg((cur) => withGender(cur, g))} />
                </View>
              ))}
            </View>
          ) : null}

          {step === 'age' ? (
            <View style={s.row}>
              {AGE_PRESETS.map((a: AgePreset) => (
                <View key={a} style={{ flex: 1 }}>
                  <Tile label={t.age.options[a]} selected={cfg.age === a} onPress={() => set('age', a)} />
                </View>
              ))}
            </View>
          ) : null}

          {step === 'body' ? (
            <View style={s.row}>
              {BODY_SHAPES.map((b: BodyShape) => (
                <Pressable
                  key={b}
                  accessibilityRole="button"
                  accessibilityLabel={t.bodyShape.a11y[b]}
                  accessibilityState={{ selected: cfg.body === b }}
                  onPress={() => set('body', b)}
                  style={[s.shape, cfg.body === b && s.shapeOn]}
                >
                  <Silhouette shape={b} on={cfg.body === b} />
                  <Text style={[s.shapeText, cfg.body === b && { color: colors.primaryDark }]}>{t.bodyShape.labels[b]}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {step === 'look' ? (
            <View style={{ gap: space.md }}>
              <View style={s.tabs}>
                {LOOK_TABS.map((k) => (
                  <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => setTab(k)} style={[s.tab, tab === k && s.tabOn]}>
                    <Text style={[s.tabText, tab === k && { color: colors.primaryDark }]}>{tabLabel(k)}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={s.swatches}>
                {tab === 'skin' &&
                  SKIN_TONES.map((k, i) => <Swatch key={k} color={skinColors[k]} on={cfg.skin === k} label={fmt(t.look.optionA11y, { n: i + 1 })} onPress={() => set('skin', k)} />)}
                {tab === 'hairColor' &&
                  HAIR_COLORS.map((k, i) => <Swatch key={k} color={hairColors[k]} on={cfg.hairColor === k} label={fmt(t.look.optionA11y, { n: i + 1 })} onPress={() => set('hairColor', k)} />)}
                {tab === 'eyes' &&
                  EYE_COLORS.map((k, i) => <Swatch key={k} color={eyeColors[k]} on={cfg.eyes === k} label={fmt(t.look.optionA11y, { n: i + 1 })} onPress={() => set('eyes', k)} />)}
                {tab === 'hair' &&
                  HAIR_STYLES.map((k, i) => (
                    <Pressable
                      key={k}
                      accessibilityRole="button"
                      accessibilityLabel={fmt(t.look.optionA11y, { n: i + 1 })}
                      accessibilityState={{ selected: cfg.hairStyle === k }}
                      onPress={() => set('hairStyle', k)}
                      style={[s.hairTile, cfg.hairStyle === k && s.hairTileOn]}
                    >
                      <AvatarView look={{ config: { ...cfg, hairStyle: k }, items: [], meshes: [], layers: [] }} size={54} crop="head" />
                    </Pressable>
                  ))}
              </View>
              <Btn kind="secondary" label={`🎲 ${t.look.randomize}`} onPress={() => setCfg((c) => randomLook(c))} />
            </View>
          ) : null}

          {step === 'outfit' ? (
            <View style={s.row}>
              {catalog.starterOutfits.map((o) => {
                const on = o.id === outfitId;
                const l = resolveLook(cfg, outfitEquipped(o));
                return (
                  <Pressable
                    key={o.id}
                    testID={`outfit-${o.id}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => setOutfitId(o.id)}
                    style={[s.outfit, on && s.outfitOn]}
                  >
                    <AvatarView look={l} size={76} />
                    <Text style={[s.outfitName, on && { color: colors.primaryDark }]} numberOfLines={2}>
                      {catalog.text[o.nameKey] ?? o.id}
                    </Text>
                    <Text style={s.free}>{t.outfit.free}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {step === 'name' ? (
            <View style={{ gap: space.sm }}>
              {crisis ? (
                <Card tone="support">
                  <H2>{t.nameSupport.title}</H2>
                  <P>{t.nameSupport.text}</P>
                  <P muted small>
                    {t.nameSupport.hotlineLine}
                  </P>
                  <Btn kind="emergency" label={t.nameSupport.call} onPress={callHotline} />
                  <Btn kind="secondary" label={t.nameSupport.toEmergency} onPress={() => router.push('/emergency')} />
                  <Btn
                    kind="ghost"
                    label={t.nameSupport.changeName}
                    onPress={() => {
                      setName('');
                      setCrisis(false);
                    }}
                  />
                  <P muted small>
                    {t.nameSupport.note}
                  </P>
                </Card>
              ) : (
                <>
                  <TextInput
                    testID="avatar-name"
                    value={name}
                    onChangeText={(v) => {
                      setName(v);
                      setNameError(null);
                    }}
                    placeholder={t.name.placeholder}
                    placeholderTextColor={colors.muted}
                    maxLength={NAME_MAX + 8}
                    autoCapitalize="words"
                    autoCorrect={false}
                    style={s.input}
                    accessibilityLabel={t.name.title}
                  />
                  <View style={s.rowBetween}>
                    <P muted small>
                      {mode === 'cloud' ? t.name.privacy : t.name.privacyGuest}
                    </P>
                    <P muted small>
                      {fmt(t.name.counter, { n: Array.from(name.trim()).length, max: NAME_MAX })}
                    </P>
                  </View>
                  {nameError ? <Text style={s.error}>{nameError}</Text> : null}
                </>
              )}
            </View>
          ) : null}

          {welcome ? (
            <Card tone="soft">
              <View style={s.gift}>
                <GemIcon size={30} />
                <View style={{ flex: 1 }}>
                  <H2>{t.welcome.giftTitle}</H2>
                  <Text style={s.giftAmount}>{t.welcome.gift}</Text>
                </View>
              </View>
              <P>{t.welcome.giftText}</P>
              {t.welcome.earnLines.map((l) => (
                <P key={l} small muted>
                  {l}
                </P>
              ))}
            </Card>
          ) : null}

          {step !== 'welcome' && step !== 'name' ? (
            <P muted small>
              {t.changeLater}
            </P>
          ) : null}
        </View>
      </ScrollView>

      <View style={[s.footer, { paddingBottom: insets.bottom + space.md }]}>
        <View style={s.footerInner}>{footer}</View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { paddingHorizontal: space.lg, paddingVertical: space.sm },
  topInner: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: space.md },
  closeBtn: { minWidth: 28, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  close: { fontSize: font.xl, color: colors.muted, fontFamily: fonts.bold },
  stage: { alignItems: 'center', justifyContent: 'center', marginHorizontal: space.lg, marginBottom: space.xs },
  stageGlow: {
    position: 'absolute',
    bottom: 4,
    width: 230,
    height: 120,
    borderRadius: 115,
    backgroundColor: colors.primarySoft,
    opacity: 0.8,
  },
  body: { flex: 1 },
  bodyContent: { padding: space.lg, paddingBottom: space.xl },
  inner: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', gap: space.md },
  row: { flexDirection: 'row', gap: space.sm },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  footer: { borderTopWidth: 2, borderTopColor: colors.border, paddingHorizontal: space.lg, paddingTop: space.md, backgroundColor: colors.bg },
  footerInner: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', gap: space.xs },
  shape: {
    flex: 1,
    alignItems: 'center',
    gap: space.xs,
    paddingVertical: space.md,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    borderBottomWidth: depth.tile + 2,
    borderBottomColor: colors.borderDark,
    backgroundColor: colors.card,
    minHeight: 44,
  },
  shapeOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary, borderBottomColor: colors.primaryDark },
  shapeText: { fontFamily: fonts.bold, fontSize: font.md, color: colors.text },
  tabs: { flexDirection: 'row', gap: space.xs },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 2, borderColor: colors.border, paddingHorizontal: 2 },
  tabOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  tabText: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted, textAlign: 'center' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  swatchOuter: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'transparent' },
  swatchOn: { borderColor: colors.primary },
  hairTile: { width: 70, height: 74, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.surface },
  hairTileOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  outfit: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: space.sm, paddingHorizontal: 4, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.border, borderBottomWidth: depth.tile + 2, borderBottomColor: colors.borderDark, backgroundColor: colors.card },
  outfitOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary, borderBottomColor: colors.primaryDark },
  outfitName: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.text, textAlign: 'center', minHeight: 34 },
  free: { fontFamily: fonts.black, fontSize: 12, color: colors.leafDark, textTransform: 'uppercase' },
  input: {
    minHeight: 56,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    borderBottomColor: colors.borderDark,
    paddingHorizontal: space.lg,
    fontSize: font.lg,
    fontFamily: fonts.bold,
    color: colors.heading,
    backgroundColor: colors.surface,
  },
  error: { color: colors.emergencyDark, fontFamily: fonts.bold, fontSize: font.sm },
  gift: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  giftAmount: { fontFamily: fonts.black, fontSize: font.xl, color: colors.primaryDark },
});
