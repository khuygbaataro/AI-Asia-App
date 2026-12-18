// Интро (brand book v1): усны дусал унах бүрт үр ургаж, 8 шатыг туулаад Amar дүр болно.
// Дараа нь «Амар» нэр, «Амар байна уу?» мэндчилгээ (Lora Italic) → хэрэглэгч хариулна →
// цаас доороос гарч ирээд тавтай морил хуудас руу тасралтгүй үргэлжилнэ.
// Хэрэглэгч өөрөө удирдана: хариулах хүртэл таймераар цааш явахгүй. Зөвхөн transform/opacity хөдөлнө.
// Автомат хэсгийн нийт урт: асуулт хүртэл ~4.8 сек («Алгасах» эхнээсээ байна) + хариултын дараа ≤3.5 сек.
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { introLevel, GROW_LEVELS } from '../src/amar/introGrowth';
import { Amar, WaterDrop } from '../src/components/Amar';
import { PaperSheet } from '../src/components/PaperSheet';
import { Btn, EmergencyHeaderButton } from '../src/components/ui';
import { WelcomeBody } from '../src/components/WelcomeBody';
import { ui } from '../src/content';
import { canFinishIntro, introNextRoute } from '../src/screens/flows';
import { introInitial, introReducer } from '../src/screens/introFlow';
import { useApp } from '../src/state/store';
import { colors, font, fonts, layout, paper, radius, space } from '../src/theme';

const native = Platform.OS !== 'web';
const soft = Easing.inOut(Easing.cubic);

function timing(v: Animated.Value, toValue: number, duration: number, delay = 0) {
  return Animated.timing(v, { toValue, duration, delay, easing: soft, useNativeDriver: native });
}

function useValue() {
  return useState(() => new Animated.Value(0))[0];
}

/** Доод товчны самбарт үлдээх зай (2 товч + зай). */
const PANEL_SPACE = 150;
/** Нэг дусал унаж, дүр нэг ургах хугацаа. */
const DROP_MS = 720;
const DROPS = GROW_LEVELS.length - 1;
/** Дусал бүр мөчлөгийн эхний хагаст унаж, хагаст нь хүрэхэд дүр ургана, дараагийн хагаст долгион тэлнэ. */
const cycles = Array.from({ length: DROPS }, (_, k) => k);

export default function Intro() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const profile = useApp((st) => st.data.profile);
  const setProfile = useApp((st) => st.setProfile);
  const t = ui.intro;

  // null = шалгаж байна. true = хөдөлгөөнгүй горим (reduce motion эсвэл native screen reader).
  const [stillMode, setStillMode] = useState<boolean | null>(null);
  const [interrupted, setInterrupted] = useState(false);
  const [state, dispatch] = useReducer(introReducer, introInitial(false));
  const [showReply, setShowReply] = useState(false);
  const done = useRef(false);
  const focused = useRef(true);
  const still = Boolean(stillMode) || interrupted;

  const logo = useValue();
  const grow = useValue();
  const [hits, setHits] = useState(0);
  const name = useValue();
  const greet = useValue();
  const reply = useValue();
  const buttons = useValue();
  const cover = useValue();
  const sheet = useValue();
  const reveal = useValue();

  const latest = useRef({ profile, setProfile, router });
  useEffect(() => {
    latest.current = { profile, setProfile, router };
  }, [profile, setProfile, router]);

  // Яаралтай дэлгэц рүү явбал (blur) анимейшн зогсоод, буцаж ирэхэд хөдөлгөөнгүй асуултаар үргэлжилнэ.
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      return () => {
        focused.current = false;
        setInterrupted(true);
        dispatch({ type: 'interrupt' });
      };
    }, []),
  );

  const finish = useCallback(async () => {
    if (!canFinishIntro({ focused: focused.current, done: done.current })) return;
    done.current = true;
    const { profile: p, setProfile: save, router: r } = latest.current;
    const next = { ...p, introSeenAt: new Date().toISOString() };
    await save(next);
    r.replace(introNextRoute(next));
  }, []);

  useEffect(() => {
    let alive = true;
    // react-native-web-ийн isScreenReaderEnabled үргэлж true буцаадаг тул web дээр зөвхөн reduce motion-ыг харна.
    const reader = native ? AccessibilityInfo.isScreenReaderEnabled() : Promise.resolve(false);
    Promise.all([AccessibilityInfo.isReduceMotionEnabled(), reader])
      .then(([motion, readerOn]) => alive && setStillMode(motion || readerOn))
      .catch(() => alive && setStillMode(false));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (stillMode) dispatch({ type: 'interrupt' });
  }, [stillMode]);

  useEffect(() => {
    if (state.step === 'done') void finish();
  }, [state.step, finish]);

  // Алхам бүрийн анимейшн. Алхам дуусахад 'timer' (ask дээр хэрэглэгчийг хүлээнэ).
  useEffect(() => {
    if (still || stillMode === null) return;
    let anim: Animated.CompositeAnimation | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    switch (state.step) {
      case 'enter':
        // Үр тодорч, дусал бүрд нэг ургана.
        anim = Animated.sequence([
          timing(logo, 1, 450),
          Animated.timing(grow, { toValue: DROPS, duration: DROP_MS * DROPS, easing: Easing.linear, useNativeDriver: false }),
        ]);
        break;
      case 'greet':
        anim = Animated.sequence([Animated.parallel([timing(name, 1, 500), timing(greet, 1, 700, 300)]), Animated.delay(150)]);
        break;
      case 'ask':
        anim = timing(buttons, 1, 500);
        break;
      case 'reply':
        if (state.answer === 'notok') {
          timer = setTimeout(() => setShowReply(true), 0);
          anim = Animated.parallel([
            timing(buttons, 0, 400),
            Animated.sequence([timing(reply, 1, 600), Animated.delay(1100)]),
          ]);
        } else {
          anim = timing(buttons, 0, 400);
        }
        break;
      case 'paper':
        // Цайвар дэвсгэр бүрхэж, цаас доороос гарна, агуулга мөр мөрөөр.
        anim = Animated.parallel([timing(cover, 1, 900), timing(sheet, 1, 1100, 300), timing(reveal, 1, 1200, 600)]);
        break;
      default:
        break;
    }
    if (!anim) return;
    const step = state.step;
    anim.start(({ finished }) => {
      if (finished && step !== 'ask') dispatch({ type: 'timer' });
    });
    return () => {
      anim?.stop();
      if (timer) clearTimeout(timer);
    };
  }, [state.step, state.answer, still, stillMode, logo, grow, name, greet, reply, buttons, cover, sheet, reveal]);

  // Дусал газарт хүрсэн тоо (grow = 0.5, 1.5, …).
  useEffect(() => {
    const id = grow.addListener(({ value }) => setHits(Math.min(DROPS, Math.floor(value + 0.5))));
    return () => grow.removeListener(id);
  }, [grow]);

  if (stillMode === null) {
    return (
      <View style={s.root}>
        <StatusBar style="dark" />
        <View pointerEvents="box-none" style={[s.topBar, { top: insets.top + space.sm }]}>
          <EmergencyHeaderButton />
        </View>
      </View>
    );
  }

  const op = (v: Animated.Value, stillValue = 1) => (still ? stillValue : v);
  const rise = (v: Animated.Value, from: number) =>
    still ? [] : [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }];

  // Дүрийн хэмжээ: дэлгэцийн өндөр, өргөнд тааруулна. 400:440 харьцаатай, бүх шат ижил масштабтай.
  const room = height - insets.top - insets.bottom - 56 - PANEL_SPACE - 190;
  const size = Math.round(Math.max(150, Math.min(270, width * 0.68, room / 1.15)));
  const fall = size * 0.62;
  const growing = !still && state.step === 'enter';
  // «Хөдөлгөөн багасгах», алгасах, буцаж ирэх үед бүрэн ургасан дүр.
  const level = growing ? introLevel(hits) : introLevel(DROPS);

  const asking = state.step === 'ask';
  const leaving = state.step === 'paper' || state.step === 'done';
  const showPaper = !still && leaving;
  const replyVisible = state.answer === 'notok' && (showReply || still);
  const answer = (a: 'ok' | 'notok') => dispatch({ type: 'answer', answer: a, still });

  return (
    <View style={s.root}>
      <StatusBar style="dark" />

      <View style={[s.center, { paddingTop: insets.top + 56, paddingBottom: insets.bottom + PANEL_SPACE }]}>
        <Animated.View
          style={{
            opacity: op(logo),
            transform: still ? [] : [{ scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
          }}
        >
          <View accessible accessibilityRole="image" accessibilityLabel={ui.intro2.sceneLabel} style={{ width: size, height: size * 1.1 }}>
            <View style={[s.glow, { width: size * 1.12, height: size * 1.12, borderRadius: size, left: -size * 0.06, top: -size * 0.02 }]} />
            {growing
              ? cycles.map((k) => (
                  <Animated.View
                    key={k}
                    pointerEvents="none"
                    style={[
                      s.ring,
                      {
                        width: size * 0.7,
                        height: size * 0.16,
                        borderRadius: size,
                        left: size * 0.15,
                        top: size * 0.92,
                        opacity: grow.interpolate({
                          inputRange: [k + 0.49, k + 0.5, k + 1],
                          outputRange: [0, 0.7, 0],
                          extrapolate: 'clamp',
                        }),
                        transform: [
                          {
                            scale: grow.interpolate({ inputRange: [k + 0.5, k + 1], outputRange: [0.3, 1.25], extrapolate: 'clamp' }),
                          },
                        ],
                      },
                    ]}
                  />
                ))
              : null}
            <Amar level={level} happy={!growing} size={size} crop={false} still={still || growing} popKey={growing ? hits : undefined} label={ui.intro2.logoAlt} />
            {growing
              ? cycles.map((k) => (
                  <Animated.View
                    key={k}
                    pointerEvents="none"
                    style={[
                      s.drop,
                      {
                        opacity: grow.interpolate({
                          inputRange: [k, k + 0.08, k + 0.44, k + 0.5],
                          outputRange: [0, 1, 1, 0],
                          extrapolate: 'clamp',
                        }),
                        transform: [
                          {
                            // Хүндийн хүч шиг хурдасна.
                            translateY: grow.interpolate({
                              inputRange: [k, k + 0.17, k + 0.34, k + 0.5],
                              outputRange: [-size * 0.12, -size * 0.12 + fall * 0.12, -size * 0.12 + fall * 0.46, -size * 0.12 + fall],
                              extrapolate: 'clamp',
                            }),
                          },
                        ],
                      },
                    ]}
                  >
                    <WaterDrop size={30} />
                  </Animated.View>
                ))
              : null}
          </View>
        </Animated.View>

        <Animated.Text style={[s.name, { opacity: op(name), transform: rise(name, 6) }]}>{ui.appName}</Animated.Text>

        <Animated.Text
          accessibilityRole="header"
          numberOfLines={1}
          style={[s.greeting, { opacity: op(greet), transform: rise(greet, 8) }]}
        >
          {t.greeting}
        </Animated.Text>

        <Animated.View
          accessibilityLiveRegion="polite"
          style={[s.replyBox, { opacity: replyVisible ? op(reply) : 0, transform: rise(reply, 6) }]}
        >
          {replyVisible ? <Text style={s.reply}>{t.replyNotOk}</Text> : null}
        </Animated.View>
      </View>

      <Animated.View
        pointerEvents={asking ? 'auto' : 'none'}
        accessibilityElementsHidden={!asking}
        importantForAccessibility={asking ? 'auto' : 'no-hide-descendants'}
        style={[s.panel, { bottom: insets.bottom + space.lg, opacity: asking || !still ? op(buttons) : 0 }]}
      >
        <View style={s.panelInner}>
          <Btn testID="intro-ok" label={t.answerOk} onPress={() => answer('ok')} />
          <Btn testID="intro-notok" kind="secondary" label={t.answerNotOk} onPress={() => answer('notok')} />
        </View>
      </Animated.View>

      {showPaper ? (
        <>
          <Animated.View pointerEvents="none" style={[s.fill, s.cover, { opacity: cover }]} />
          <Animated.View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              s.fill,
              s.sheetWrap,
              {
                opacity: sheet.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
                transform: [{ translateY: sheet.interpolate({ inputRange: [0, 1], outputRange: [48, 0] }) }],
              },
            ]}
          >
            <PaperSheet backdrop={false} emergency={false}>
              <WelcomeBody reveal={reveal}>
                <View style={{ gap: space.md }}>
                  <Btn kind="secondary" label={ui.welcome.ageYes} onPress={() => undefined} />
                  <Btn kind="secondary" label={ui.welcome.ageTeen} onPress={() => undefined} />
                  <Btn kind="secondary" label={ui.welcome.ageNo} onPress={() => undefined} />
                </View>
              </WelcomeBody>
            </PaperSheet>
          </Animated.View>
        </>
      ) : null}

      <View pointerEvents="box-none" style={[s.topBar, { top: insets.top + space.sm }]}>
        <EmergencyHeaderButton />
        {leaving ? null : (
          <Pressable
            testID="intro-skip"
            accessibilityRole="button"
            accessibilityLabel={t.skipLabel}
            onPress={() => dispatch({ type: 'skip' })}
            style={({ pressed }) => [s.skip, pressed && { opacity: 0.8 }]}
          >
            <Text style={s.skipText}>{ui.common.skip}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  // Brand book v1: цайвар дэвсгэр, зөөлөн ногоон туяа, дүр голд нь.
  root: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', overflow: 'hidden' },
  glow: { position: 'absolute', backgroundColor: colors.primarySoft },
  ring: { position: 'absolute', borderWidth: 3, borderColor: colors.water },
  drop: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  center: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignItems: 'center', justifyContent: 'center' },
  name: {
    fontFamily: fonts.black,
    fontSize: font.hero,
    lineHeight: 50,
    color: colors.heading,
    marginTop: space.sm,
    letterSpacing: 0.3,
  },
  greeting: { fontFamily: fonts.quote, fontSize: 28, lineHeight: 38, color: colors.active, marginTop: space.xs },
  replyBox: { minHeight: 56, marginTop: space.md, paddingHorizontal: space.xl, justifyContent: 'center' },
  reply: { fontFamily: fonts.regular, fontSize: font.lg, lineHeight: 28, color: colors.text, textAlign: 'center' },
  panel: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: space.lg },
  panelInner: { width: '100%', maxWidth: layout.maxWidth, gap: space.sm },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  cover: { backgroundColor: paper.backdrop },
  sheetWrap: { alignItems: 'stretch' },
  topBar: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  skip: {
    minHeight: 44,
    minWidth: 96,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: { fontFamily: fonts.black, fontSize: font.md, color: colors.primary },
});
