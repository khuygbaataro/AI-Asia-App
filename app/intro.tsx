// Интро: гэрийн дотор дээлтэй дүр «Амар байна уу?» гэж мэндэлнэ → хэрэглэгч хариулна → дүр хоёр гараараа
// цаас өргөж, цаас дэлгэгдэн тавтай морил хуудас руу тасралтгүй үргэлжилнэ.
// Хэрэглэгч өөрөө удирдана: хариулах хүртэл таймераар цааш явахгүй. Зөвхөн transform/opacity хөдөлнө.
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  FigureArms,
  FigureArmsOffering,
  FigureBody,
  GerRoom,
  PAPER_ORIGIN,
  SCENE_H,
  SCENE_W,
  sceneFit,
  ToonoLight,
} from '../src/components/IntroScene';
import { PAPER_MARGIN, PaperSheet } from '../src/components/PaperSheet';
import { Btn, EmergencyHeaderButton } from '../src/components/ui';
import { WelcomeBody } from '../src/components/WelcomeBody';
import { ui } from '../src/content';
import { canFinishIntro, introNextRoute } from '../src/screens/flows';
import { introInitial, introReducer } from '../src/screens/introFlow';
import { useApp } from '../src/state/store';
import { colors, font, fonts, gerArt, layout, paper, radius, space } from '../src/theme';

const native = Platform.OS !== 'web';
const soft = Easing.inOut(Easing.cubic);

function timing(v: Animated.Value, toValue: number, duration: number, delay = 0) {
  return Animated.timing(v, { toValue, duration, delay, easing: soft, useNativeDriver: native });
}

function useValue() {
  return useState(() => new Animated.Value(0))[0];
}

export default function Intro() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const profile = useApp((st) => st.data.profile);
  const setProfile = useApp((st) => st.setProfile);
  const t = ui.intro;

  // null = шалгаж байна. true = хөдөлгөөнгүй горим (reduce motion эсвэл screen reader).
  const [stillMode, setStillMode] = useState<boolean | null>(null);
  const [interrupted, setInterrupted] = useState(false);
  const [state, dispatch] = useReducer(introReducer, introInitial(false));
  const [showReply, setShowReply] = useState(false);
  const [size, setSize] = useState({ w: SCENE_W, h: SCENE_H });
  const done = useRef(false);
  const focused = useRef(true);
  const still = Boolean(stillMode) || interrupted;

  const scene = useValue();
  const light = useValue();
  const figure = useValue();
  const armsA = useValue();
  const armsB = useValue();
  const nod = useValue();
  const breath = useValue();
  const bubble = useValue();
  const buttons = useValue();
  const sheet = useValue();
  const reveal = useValue();
  const dim = useValue();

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
      .then(([motion, reader]) => alive && setStillMode(motion || reader))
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

  // Амьсгалах idle хөдөлгөөн (scale 1 → 1.01, ~3.6 сек)
  useEffect(() => {
    if (still || stillMode === null) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(breath, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [still, stillMode, breath]);

  // Алхам бүрийн анимейшн. Алхам дуусахад 'timer' (ask дээр хэрэглэгчийг хүлээнэ).
  useEffect(() => {
    if (still || stillMode === null) return;
    let anim: Animated.CompositeAnimation | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    switch (state.step) {
      case 'enter':
        anim = Animated.parallel([timing(scene, 1, 1500), timing(light, 1, 1500, 300), timing(figure, 1, 1100, 500)]);
        break;
      case 'greet':
        anim = Animated.parallel([timing(bubble, 1, 800), timing(armsA, 1, 800), Animated.delay(1000)]);
        break;
      case 'ask':
        anim = timing(buttons, 1, 600);
        break;
      case 'reply': {
        const nodding = Animated.sequence([timing(nod, 1, 450), timing(nod, 0, 450)]);
        const swap = Animated.parallel([timing(armsA, 0, 900), timing(armsB, 1, 900), timing(buttons, 0, 400)]);
        if (state.answer === 'notok') {
          timer = setTimeout(() => setShowReply(true), 350);
          anim = Animated.parallel([
            nodding,
            swap,
            Animated.sequence([timing(bubble, 0, 300), timing(bubble, 1, 600), Animated.delay(1300)]),
          ]);
        } else {
          anim = Animated.parallel([nodding, swap, timing(bubble, 0, 700)]);
        }
        break;
      }
      case 'paper':
        anim = Animated.parallel([timing(sheet, 1, 2600), timing(reveal, 1, 2000, 800), timing(dim, 1, 1800, 500)]);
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
  }, [state.step, state.answer, still, stillMode, scene, light, figure, armsA, armsB, nod, bubble, buttons, sheet, reveal, dim]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) setSize({ w: width, h: height });
  };

  if (stillMode === null) {
    return (
      <View style={s.root}>
        <View pointerEvents="box-none" style={[s.topBar, { top: insets.top + space.sm }]}>
          <EmergencyHeaderButton />
        </View>
      </View>
    );
  }

  const fade = dim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const op = (v: Animated.Value, stillValue = 1) => (still ? stillValue : Animated.multiply(v, fade));
  const rise = figure.interpolate({ inputRange: [0, 1], outputRange: [12, 0] });
  const nodY = nod.interpolate({ inputRange: [0, 1], outputRange: [0, 7] });
  const breathScale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.01] });
  const bubbleScale = bubble.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] });

  const fit = sceneFit(size.w, size.h);
  const toPx = {
    x: fit.ox + fit.k * PAPER_ORIGIN.x - size.w / 2,
    y: fit.oy + fit.k * PAPER_ORIGIN.y - size.h / 2,
  };
  const sheetStyle = {
    opacity: sheet.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
    transform: [
      { translateX: sheet.interpolate({ inputRange: [0, 1], outputRange: [toPx.x, 0] }) },
      { translateY: sheet.interpolate({ inputRange: [0, 1], outputRange: [toPx.y, 0] }) },
      { scaleX: sheet.interpolate({ inputRange: [0, 1], outputRange: [0.22, 1] }) },
      { scaleY: sheet.interpolate({ inputRange: [0, 1], outputRange: [0.1, 1] }) },
    ],
  };

  const asking = state.step === 'ask';
  const bubbleText = state.answer === 'notok' && (showReply || still) ? t.replyNotOk : t.greeting;
  const showPaper = !still && (state.step === 'paper' || state.step === 'done');
  const answer = (a: 'ok' | 'notok') => dispatch({ type: 'answer', answer: a, still });

  return (
    <View style={s.root}>
      <View style={s.stage} onLayout={onLayout}>
        <Animated.View
          accessible
          accessibilityRole="image"
          accessibilityLabel={t.sceneLabel}
          style={[s.fill, { opacity: op(scene) }]}
        >
          <GerRoom />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[s.fill, { opacity: op(light) }]}>
          <ToonoLight />
        </Animated.View>
        <Animated.View
          style={[
            s.fill,
            still ? null : { transform: [{ scale: breathScale }, { translateY: nodY }, { translateY: rise }] },
          ]}
        >
          <Animated.View style={[s.fill, { opacity: op(figure) }]}>
            <FigureBody />
          </Animated.View>
          <Animated.View style={[s.fill, { opacity: op(armsA) }]}>
            <FigureArms />
          </Animated.View>
          <Animated.View style={[s.fill, { opacity: op(armsB, 0) }]}>
            <FigureArmsOffering />
          </Animated.View>
        </Animated.View>

        <Animated.View
          style={[
            s.bubble,
            {
              width: 240 * fit.k,
              left: fit.ox + 110 * fit.k,
              bottom: size.h - (fit.oy + 272 * fit.k),
              opacity: op(bubble),
              transform: [{ scale: still ? 1 : bubbleScale }],
            },
          ]}
        >
          <Text style={s.greeting}>{bubbleText}</Text>
          <View style={[s.tail, { left: 140 * fit.k - 9 }]} />
        </Animated.View>

        {showPaper ? (
          <Animated.View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[s.fill, sheetStyle]}
          >
            <PaperSheet backdrop={false} emergency={false} title={ui.appName} draft>
              <WelcomeBody reveal={reveal}>
                <View style={{ gap: space.md }}>
                  <Btn kind="secondary" label={ui.welcome.ageYes} onPress={() => undefined} />
                  <Btn kind="secondary" label={ui.welcome.ageNo} onPress={() => undefined} />
                </View>
              </WelcomeBody>
            </PaperSheet>
          </Animated.View>
        ) : null}

        <Animated.View
          pointerEvents={asking ? 'auto' : 'none'}
          accessibilityElementsHidden={!asking}
          importantForAccessibility={asking ? 'auto' : 'no-hide-descendants'}
          style={[s.panel, { bottom: insets.bottom + space.lg, opacity: asking || !still ? op(buttons) : 0 }]}
        >
          <Btn testID="intro-ok" kind="secondary" label={t.answerOk} onPress={() => answer('ok')} />
          <Btn testID="intro-notok" kind="secondary" label={t.answerNotOk} onPress={() => answer('notok')} />
        </Animated.View>
      </View>

      <View pointerEvents="box-none" style={[s.topBar, { top: insets.top + space.sm }]}>
        <EmergencyHeaderButton />
        <Pressable
          testID="intro-skip"
          accessibilityRole="button"
          accessibilityLabel={t.skipLabel}
          onPress={() => dispatch({ type: 'skip' })}
          style={({ pressed }) => [s.skip, pressed && { opacity: 0.8 }]}
        >
          <Text style={s.skipText}>{ui.common.skip}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: paper.backdrop, alignItems: 'center' },
  stage: { flex: 1, width: '100%', maxWidth: layout.maxWidth + PAPER_MARGIN * 2, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  bubble: {
    position: 'absolute',
    backgroundColor: gerArt.bubble,
    borderRadius: radius.xl,
    borderWidth: 2,
    borderColor: colors.border,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
  },
  greeting: { fontFamily: fonts.black, fontSize: font.xxl, lineHeight: 38, color: colors.heading },
  tail: {
    position: 'absolute',
    bottom: -10,
    width: 18,
    height: 18,
    backgroundColor: gerArt.bubble,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: colors.border,
    transform: [{ rotate: '45deg' }],
  },
  panel: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    gap: space.xs,
    padding: space.md,
    borderRadius: radius.xl,
    backgroundColor: paper.sheet,
    borderWidth: 2,
    borderColor: paper.edge,
  },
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
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: { fontFamily: fonts.black, fontSize: font.md, color: colors.primaryDark },
});
