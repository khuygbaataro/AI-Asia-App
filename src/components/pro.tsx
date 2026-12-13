// Pro горимын нийтлэг UI: AI тэмдэг, зураг сонгогч (вэб), амьсгалах хүлээлт, дүрийн зураг, хэмжээний маягт.
// Текст бүгд content/draft/pro.json-оос.
import { useRouter } from 'expo-router';
import { createElement, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { proText } from '../content';
import { garmentTransform, SLOT_ORDER } from '../pro/dress';
import type { Equipped } from '../pro/dress';
import { getProItem } from '../pro/catalog';
import { garmentSource } from '../pro/garmentAssets';
import { defaultPose, detectPose, figureKey, poseStore } from '../pro/pose';
import type { FigurePose } from '../pro/pose';
import type { FitPreference, Measurements } from '../pro/measurements';
import { parseMeasurements } from '../pro/measurements';
import { preparePhoto } from '../pro/photo';
import { colors, depth, font, fonts, radius, space } from '../theme';
import { Btn, Chip, H2, P } from './ui';

export function fmtPro(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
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

// ---------- Жижиг блокууд ----------

export function Check({ label, value, onChange, testID }: { label: string; value: boolean; onChange: (v: boolean) => void; testID: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={s.check}
    >
      <View style={[s.box, value && s.boxOn]}>{value ? <Text style={s.tick}>✓</Text> : null}</View>
      <Text style={s.checkLabel}>{label}</Text>
    </Pressable>
  );
}

export function Bullets({ items }: { items: readonly string[] }) {
  return (
    <View style={{ gap: space.xs }}>
      {items.map((i) => (
        <P key={i} small>
          • {i}
        </P>
      ))}
    </View>
  );
}

export function Pill({ label, tone = 'ai' }: { label: string; tone?: 'ai' | 'mock' | 'example' }) {
  return (
    <View style={[s.pill, tone === 'mock' && s.pillMock, tone === 'example' && s.pillExample]}>
      <Text style={[s.pillText, tone === 'mock' && { color: colors.draft }, tone === 'example' && { color: colors.muted }]}>{label}</Text>
    </View>
  );
}

// ---------- Зураг сонгогч (вэб) ----------

interface InputLike {
  click(): void;
}

function WebFileInput({ inputRef, capture, onFile, testID }: { inputRef: (el: InputLike | null) => void; capture?: 'user' | 'environment'; onFile: (f: Blob) => void; testID: string }) {
  // react-native-web дээр DOM элементийг шууд үүсгэнэ.
  return createElement('input', {
    ref: inputRef,
    type: 'file',
    accept: 'image/*',
    capture,
    'data-testid': testID,
    style: { display: 'none' },
    onChange: (e: { target: { files: FileList | null; value: string } }) => {
      const f = e.target.files?.[0];
      if (f) onFile(f);
      e.target.value = '';
    },
  });
}

/** "Зураг авах" / "Зургаас сонгох" хоёр товч. Зөвхөн вэб дээр ажиллана. */
export function PhotoPicker({
  value,
  onPick,
  onError,
  capture,
  testID,
}: {
  value: string | null;
  onPick: (dataUri: string) => void;
  onError: (e: 'badImage' | 'tooLarge' | 'unsupported') => void;
  capture: 'user' | 'environment';
  testID: string;
}) {
  const t = proText.photoGuide;
  const camRef = useRef<InputLike | null>(null);
  const fileRef = useRef<InputLike | null>(null);
  const [busy, setBusy] = useState(false);
  const web = Platform.OS === 'web';

  const handle = async (f: Blob) => {
    setBusy(true);
    const r = await preparePhoto(f);
    setBusy(false);
    if (r.ok) onPick(r.dataUri);
    else onError(r.error);
  };

  return (
    <View style={{ gap: space.sm }}>
      {value ? <Image source={{ uri: value }} accessibilityLabel={proText.photo.previewA11y} resizeMode="contain" style={s.preview} /> : null}
      {busy ? <P muted small>{proText.photo.processing}</P> : null}
      {web ? (
        <>
          <WebFileInput inputRef={(el) => (camRef.current = el)} capture={capture} onFile={(f) => void handle(f)} testID={`${testID}-cam-input`} />
          <WebFileInput inputRef={(el) => (fileRef.current = el)} onFile={(f) => void handle(f)} testID={`${testID}-file-input`} />
          <Btn testID={`${testID}-take`} kind={value ? 'secondary' : 'primary'} label={value ? t.retake : t.takePhoto} onPress={() => camRef.current?.click()} />
          {!value ? <Btn testID={`${testID}-choose`} kind="secondary" label={t.choosePhoto} onPress={() => fileRef.current?.click()} /> : null}
        </>
      ) : (
        <P muted small>{proText.photo.unsupported}</P>
      )}
    </View>
  );
}

// ---------- Хүлээлт: амьсгалах дугуй ----------

export function BreathingLoader({ title, text, extra }: { title: string; text: string; extra?: string }) {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduced) {
      scale.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.18, duration: 3200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 3200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, scale]);
  return (
    <View style={s.loader} accessibilityRole="progressbar" accessibilityLabel={title}>
      <View style={s.orbWrap}>
        <Animated.View style={[s.orb, { transform: [{ scale }] }]} />
        <View style={s.orbCore} />
      </View>
      <H2>{title}</H2>
      <P muted>{text}</P>
      {extra ? <P muted small>{extra}</P> : null}
    </View>
  );
}

// ---------- Дүр / үр дүнгийн зураг ----------

/** Зураг + "AI" тэмдэг. overlayUrl байвал (мок) хувцасны зургийг биеийн дундуур давхарлана. */
export function FigureImage({
  uri,
  overlayUrl,
  aiLabel,
  mock,
  a11y,
  maxHeight = 460,
}: {
  uri: string;
  overlayUrl?: string | null;
  aiLabel: string;
  mock?: boolean;
  a11y: string;
  maxHeight?: number;
}) {
  return (
    <View style={[s.stage, { maxHeight }]}>
      <Image source={{ uri }} accessibilityLabel={a11y} resizeMode="contain" style={StyleSheet.absoluteFill} />
      {overlayUrl ? <Image source={{ uri: overlayUrl }} accessibilityLabel="" resizeMode="contain" style={s.overlay} /> : null}
      <View style={s.stageBadges} pointerEvents="none">
        <Pill label={aiLabel} />
        {mock ? <Pill label={proText.tryOnScreen.mockBadge} tone="mock" /> : null}
      </View>
    </View>
  );
}

// ---------- Хэмжээний маягт ----------

type NumKey = 'heightCm' | 'chestCm' | 'waistCm' | 'hipCm';
const NUM_FIELDS: { key: NumKey; field: 'height' | 'chest' | 'waist' | 'hip' }[] = [
  { key: 'heightCm', field: 'height' },
  { key: 'chestCm', field: 'chest' },
  { key: 'waistCm', field: 'waist' },
  { key: 'hipCm', field: 'hip' },
];
const FIT_OPTIONS: { key: 'close' | 'regular' | 'loose'; value: FitPreference }[] = [
  { key: 'close', value: 'slim' },
  { key: 'regular', value: 'regular' },
  { key: 'loose', value: 'loose' },
];

function NumField({ k, field, value, onChange }: { k: NumKey; field: (typeof NUM_FIELDS)[number]['field']; value: number | undefined; onChange: (v: number | undefined) => void }) {
  const f = proText.measurements.fields[field];
  const [text, setText] = useState(value === undefined ? '' : String(value));
  const [why, setWhy] = useState(false);
  const trimmed = text.trim();
  const numeric = /^\d+([.,]\d+)?$/.test(trimmed);
  const parsed = trimmed === '' || !numeric ? undefined : parseMeasurements({ [k]: trimmed })[k];
  const problem = trimmed === '' ? null : !numeric ? proText.measurements.validation.numbersOnly : parsed === undefined ? proText.measurements.validation.check : null;
  return (
    <View style={s.field}>
      <Text style={s.fieldLabel}>
        {f.label} ({f.unit})
      </Text>
      <View style={s.fieldRow}>
        <TextInput
          testID={`m-${field}`}
          accessibilityLabel={f.label}
          value={text}
          onChangeText={(v) => {
            setText(v);
            const tt = v.trim();
            onChange(tt !== '' && /^\d+([.,]\d+)?$/.test(tt) ? parseMeasurements({ [k]: tt })[k] : undefined);
          }}
          placeholder={f.placeholder}
          placeholderTextColor={colors.muted}
          keyboardType="decimal-pad"
          style={s.input}
        />
        <Pressable
          accessibilityRole="button"
          testID={`m-${field}-skip`}
          onPress={() => {
            setText('');
            onChange(undefined);
          }}
          style={s.smallBtn}
        >
          <Text style={s.smallBtnText}>{proText.measurements.skip}</Text>
        </Pressable>
      </View>
      {problem ? <Text style={s.problem}>{problem}</Text> : null}
      <Pressable accessibilityRole="button" onPress={() => setWhy(!why)} style={s.whyBtn}>
        <Text style={s.whyText}>{proText.measurements.whyLabel}</Text>
      </Pressable>
      {why ? (
        <View style={{ gap: space.xs }}>
          <P small muted>{f.why}</P>
          {'sentNote' in f ? <P small muted>{f.sentNote}</P> : null}
        </View>
      ) : null}
    </View>
  );
}

/** Бүх талбар заавал биш. Өөрчлөлт бүр onChange-ээр шууд утсан дээр хадгалагдана. */
export function MeasurementsForm({ value, onChange }: { value: Measurements; onChange: (patch: Partial<Measurements>) => void }) {
  const m = proText.measurements;
  const [how, setHow] = useState(false);
  const [whyUsual, setWhyUsual] = useState(false);
  return (
    <View style={{ gap: space.lg }}>
      {NUM_FIELDS.map(({ key, field }) => (
        <NumField key={key} k={key} field={field} value={value[key]} onChange={(v) => onChange({ [key]: v })} />
      ))}

      <View style={s.field}>
        <Text style={s.fieldLabel}>{m.fields.usualSize.label}</Text>
        <View style={s.chips}>
          {m.fields.usualSize.options.map((o) => (
            <Chip key={o} label={o} selected={value.usualSize === o} onPress={() => onChange({ usualSize: value.usualSize === o ? undefined : o })} />
          ))}
          <Chip label={m.fields.usualSize.dontKnow} selected={false} onPress={() => onChange({ usualSize: undefined })} />
        </View>
        <P small muted>{m.fields.usualSize.chinaNote}</P>
        <Pressable accessibilityRole="button" onPress={() => setWhyUsual(!whyUsual)} style={s.whyBtn}>
          <Text style={s.whyText}>{m.whyLabel}</Text>
        </Pressable>
        {whyUsual ? <P small muted>{m.fields.usualSize.why}</P> : null}
      </View>

      <View style={s.field}>
        <Text style={s.fieldLabel}>{m.fields.fit.label}</Text>
        <View style={s.chips}>
          {FIT_OPTIONS.map((o) => (
            <Chip key={o.key} label={m.fields.fit.options[o.key]} selected={value.fit === o.value} onPress={() => onChange({ fit: o.value })} />
          ))}
        </View>
        <P small muted>{m.fields.fit.why}</P>
      </View>

      <Pressable accessibilityRole="button" onPress={() => setHow(!how)} style={s.whyBtn}>
        <Text style={s.whyText}>{m.howToMeasure.title}</Text>
      </Pressable>
      {how ? (
        <View style={{ gap: space.xs }}>
          <Bullets items={m.howToMeasure.items} />
          <P small muted>{m.howToMeasure.noTape}</P>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, minHeight: 44, paddingVertical: space.xs },
  box: { width: 28, height: 28, borderRadius: radius.sm, borderWidth: 2, borderColor: colors.borderDark, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, marginTop: 2 },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  tick: { color: colors.onPrimary, fontFamily: fonts.black, fontSize: font.md },
  checkLabel: { flex: 1, fontFamily: fonts.regular, fontSize: font.md, color: colors.text, lineHeight: 22 },
  pill: { alignSelf: 'flex-start', backgroundColor: colors.plumSoft, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 4, borderWidth: 1, borderColor: colors.plum },
  pillMock: { backgroundColor: colors.draftBg, borderColor: colors.supportBorder },
  pillExample: { backgroundColor: colors.surface, borderColor: colors.border },
  pillText: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.plumDark },
  preview: { width: '100%', height: 280, borderRadius: radius.lg, backgroundColor: colors.surface },
  loader: { alignItems: 'center', gap: space.md, paddingVertical: space.xxl },
  orbWrap: { width: 160, height: 160, alignItems: 'center', justifyContent: 'center' },
  orb: { position: 'absolute', width: 140, height: 140, borderRadius: 70, backgroundColor: colors.primarySoft },
  orbCore: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primary, opacity: 0.85 },
  stage: { width: '100%', aspectRatio: 3 / 4, alignSelf: 'center', borderRadius: radius.xl, backgroundColor: colors.surface, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  overlay: { position: 'absolute', left: '20%', right: '20%', top: '22%', height: '38%' },
  stageBadges: { position: 'absolute', top: space.md, left: space.md, gap: space.xs },
  field: { gap: space.sm },
  fieldLabel: { fontFamily: fonts.bold, fontSize: font.md, color: colors.heading },
  fieldRow: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  input: { flex: 1, minHeight: 48, borderRadius: radius.md, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: space.md, fontFamily: fonts.regular, fontSize: font.md, color: colors.heading },
  smallBtn: { minHeight: 48, minWidth: 44, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 2, borderColor: colors.border, borderBottomWidth: depth.tile, alignItems: 'center', justifyContent: 'center' },
  smallBtnText: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted },
  whyBtn: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  whyText: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.primaryDark, textDecorationLine: 'underline' },
  problem: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.draft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});

/** Нэвтрээгүй үед: Google-ээр нэвтрэх товч (одоо байгаа зөвшөөрлийн дэлгэцээр) + зөөлөн гарц. */
export function NotSignedIn({ onClose }: { onClose: () => void }) {
  const t = proText.tryOn.notSignedIn;
  return (
    <View style={{ gap: space.lg }}>
      <H2>{t.title}</H2>
      <P>{t.text}</P>
      <NotSignedInButtons onClose={onClose} />
    </View>
  );
}

function NotSignedInButtons({ onClose }: { onClose: () => void }) {
  const t = proText.tryOn.notSignedIn;
  const router = useRouter();
  return (
    <View style={{ gap: space.sm }}>
      <Btn testID="pro-signin" label={t.signIn} onPress={() => router.push('/cloud-consent')} />
      <Btn kind="ghost" label={t.notNow} onPress={onClose} />
    </View>
  );
}

/** Дүрийн биеийн цэгүүд: хадгалагдсан байвал тэр, үгүй бол эхлээд таамаглал, дараа нь илрүүлсэн үр дүн. */
export function useFigurePose(uri: string | null): FigurePose | null {
  const [det, setDet] = useState<{ uri: string; pose: FigurePose } | null>(null);
  const key = uri ? figureKey(uri) : null;
  const stored = key ? poseStore().get(key) : null;
  const run = useRef(0);
  useEffect(() => {
    if (!uri || !key || stored) return;
    const mine = ++run.current;
    let alive = true;
    Image.getSize(
      uri,
      (w, h) => {
        if (alive) setDet((d) => (d && d.uri === uri ? d : { uri, pose: defaultPose(w / h) }));
      },
      () => {
        if (alive) setDet((d) => (d && d.uri === uri ? d : { uri, pose: defaultPose(3 / 4) }));
      },
    );
    void detectPose(uri).then((p) => {
      // Зураг солигдсон бол (шинэ ажил эхэлсэн) хуучин илрүүлэлтийн үр дүнг хадгалахгүй.
      if (mine !== run.current) return;
      poseStore().set(p, key);
      if (alive) setDet({ uri, pose: p });
    });
    return () => {
      alive = false;
    };
  }, [uri, key, stored]);
  if (!uri) return null;
  return stored ?? (det && det.uri === uri ? det.pose : null);
}

/** AI дүр + кодоор өмсгөсөн хувцасны давхаргууд (доороос дээш). Солилт шууд. */
export function DressedFigure({
  uri,
  pose,
  equipped,
  bare,
  maxHeight,
  maxWidth,
  a11y,
  aiLabel,
}: {
  uri: string;
  pose: FigurePose;
  equipped: Equipped;
  bare?: boolean;
  maxHeight: number;
  maxWidth: number;
  a11y: string;
  aiLabel: string;
}) {
  const win = useWindowDimensions();
  const availW = Math.min(maxWidth, win.width - space.lg * 2);
  const h = Math.min(maxHeight, availW / pose.aspect);
  const w = h * pose.aspect;
  return (
    <View style={[s.stage, { width: w, height: h, aspectRatio: undefined, maxHeight: undefined }]} testID="dressed-figure">
      <Image source={{ uri }} accessibilityLabel={a11y} resizeMode="stretch" style={StyleSheet.absoluteFill} />
      {bare
        ? null
        : SLOT_ORDER.map((slot) => {
            const eq = equipped[slot];
            const item = eq ? getProItem(eq.id) : undefined;
            const src = item ? garmentSource(item, eq?.variant) : null;
            if (!item || !item.cutout || !src) return null;
            const gw = w;
            const t = garmentTransform(item, pose, w, h, gw);
            if (!t) return null;
            return (
              <Image
                key={slot}
                testID={`layer-${slot}`}
                source={src}
                accessibilityLabel=""
                resizeMode="stretch"
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: gw,
                  height: gw / item.cutout.aspect,
                  transformOrigin: '0 0',
                  transform: [{ translateX: t.tx }, { translateY: t.ty }, { rotate: `${t.rotation}rad` }, { scale: t.scale }],
                }}
              />
            );
          })}
      <View style={s.stageBadges} pointerEvents="none">
        <Pill label={aiLabel} />
      </View>
    </View>
  );
}
