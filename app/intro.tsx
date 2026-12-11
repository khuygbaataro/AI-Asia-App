// Интро: гэрийн дотор дээлтэй дүр «Амар мэндээ» → цаас дэлгэгдэж нөхцөл, нууцлалын хуудас руу үргэлжилнэ.
// Хугацаа ≤ 4.5 сек. Дэлгэцийн хаана ч дарвал алгасна. Зөвхөн transform/opacity хөдөлнө.
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FigureArms, FigureBody, GerRoom, WallBackdrop } from '../src/components/IntroScene';
import { PaperSheet } from '../src/components/PaperSheet';
import { Btn, EmergencyHeaderButton } from '../src/components/ui';
import { ui } from '../src/content';
import { canFinishIntro, introNextRoute } from '../src/screens/flows';
import { useApp } from '../src/state/store';
import { colors, font, fonts, gerArt, layout, paper, radius, space } from '../src/theme';

const native = Platform.OS !== 'web';
const ease = Easing.out(Easing.cubic);

function timing(v: Animated.Value, toValue: number, duration: number, delay = 0) {
  return Animated.timing(v, { toValue, duration, delay, easing: ease, useNativeDriver: native });
}

export default function Intro() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const profile = useApp((st) => st.data.profile);
  const setProfile = useApp((st) => st.setProfile);
  // null = шалгаж байна. true = хөдөлгөөнгүй горим (reduce motion эсвэл screen reader).
  const [stillMode, setStillMode] = useState<boolean | null>(null);
  const [interrupted, setInterrupted] = useState(false);
  const done = useRef(false);
  const focused = useRef(true);
  const t = ui.intro;

  // 0..1 бүрийн утга: үзэгдэх байдал / байрлал
  const [scene] = useState(() => new Animated.Value(0));
  const [arms] = useState(() => new Animated.Value(0));
  const [bubble] = useState(() => new Animated.Value(0));
  const [sheet] = useState(() => new Animated.Value(0));
  const [dim] = useState(() => new Animated.Value(0));

  const navigation = useNavigation();
  const latest = useRef({ profile, setProfile, router, navigation });
  useEffect(() => {
    latest.current = { profile, setProfile, router, navigation };
  }, [profile, setProfile, router, navigation]);

  // Яаралтай дэлгэц рүү явбал (blur) анимейшн зогсоод, буцаж ирэхэд хөдөлгөөнгүй горимоор үргэлжилнэ.
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      return () => {
        focused.current = false;
        // Интро өөрөө дуусаад гарч байвал хөдөлгөөнгүй горим руу дахин зурахгүй (анивчихгүй).
        if (!done.current) setInterrupted(true);
      };
    }, []),
  );

  const finish = useCallback(async () => {
    // focused ref нь blur-ийн дараа commit үед шинэчлэгддэг тул navigation-ийн бодит төлөвийг бас шалгана.
    const isFocused = focused.current && latest.current.navigation.isFocused();
    if (!canFinishIntro({ focused: isFocused, done: done.current })) return;
    done.current = true;
    const { profile: p, setProfile: save, router: r } = latest.current;
    const next = { ...p, introSeenAt: new Date().toISOString() };
    try {
      await save(next);
    } catch {
      done.current = false;
      return;
    }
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
    if (stillMode !== false || interrupted) return;
    // 0.0с дүр, 0.5с гар, 0.9с мэндчилгээ, 2.2с цаас дэлгэгдэнэ, 4.2с хуудас руу
    const run = Animated.sequence([
      Animated.parallel([
        timing(scene, 1, 500),
        timing(arms, 1, 700, 500),
        timing(bubble, 1, 450, 900),
        Animated.sequence([
          Animated.delay(2200),
          Animated.parallel([timing(dim, 1, 1500), timing(sheet, 1, 1700)]),
        ]),
      ]),
      Animated.delay(300),
    ]);
    run.start(({ finished }) => {
      if (finished) void finish();
    });
    return () => run.stop();
  }, [stillMode, interrupted, scene, arms, bubble, sheet, dim, finish]);

  if (stillMode === null) {
    return (
      <View style={s.root}>
        <View pointerEvents="box-none" style={[s.topBar, { top: insets.top + space.sm }]}>
          <EmergencyHeaderButton />
        </View>
      </View>
    );
  }
  const still = stillMode || interrupted;

  const fade = dim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const sceneOpacity = still ? 1 : Animated.multiply(scene, fade);
  const armsOpacity = still ? 1 : Animated.multiply(arms, fade);
  const bubbleOpacity = still ? 1 : Animated.multiply(bubble, fade);
  const bodyRise = scene.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });
  const armsRise = arms.interpolate({ inputRange: [0, 1], outputRange: [20, 0] });
  const bubbleScale = bubble.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });
  const sheetOpacity = sheet.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] });
  const sheetY = sheet.interpolate({ inputRange: [0, 1], outputRange: [260, 0] });
  const sheetX = sheet.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });
  const sheetYScale = sheet.interpolate({ inputRange: [0, 1], outputRange: [0.15, 1] });

  return (
    <View style={s.root}>
      <WallBackdrop />
      <View style={s.stage} accessible accessibilityLabel={t.sceneLabel}>
        <Animated.View style={[s.fill, { opacity: sceneOpacity }]}>
          <GerRoom />
        </Animated.View>
        <Animated.View style={[s.fill, { opacity: sceneOpacity, transform: [{ translateY: still ? 0 : bodyRise }] }]}>
          <FigureBody />
        </Animated.View>
        <Animated.View style={[s.fill, { opacity: armsOpacity, transform: [{ translateY: still ? 0 : armsRise }] }]}>
          <FigureArms />
        </Animated.View>
        <Animated.View
          style={[s.bubble, { opacity: bubbleOpacity, transform: [{ scale: still ? 1 : bubbleScale }] }]}
        >
          <Text style={s.greeting}>{t.greeting}</Text>
          <Text style={s.subtitle}>{t.subtitle}</Text>
        </Animated.View>
        {still ? null : (
          <>
            <Animated.View
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[
                s.fill,
                { opacity: sheetOpacity, transform: [{ translateY: sheetY }, { scaleX: sheetX }, { scaleY: sheetYScale }] },
              ]}
            >
              <PaperSheet backdrop={false} emergency={false} title={ui.appName} draft />
            </Animated.View>
          </>
        )}
      </View>

      {/* Дэлгэцийн хаана ч дарвал алгасна (товчнуудаас доор) */}
      <Pressable
        style={s.fill}
        accessible={false}
        focusable={false}
        accessibilityElementsHidden
        importantForAccessibility="no"
        onPress={() => void finish()}
      />

      <View pointerEvents="box-none" style={[s.topBar, { top: insets.top + space.sm }]}>
        <EmergencyHeaderButton />
        <Pressable
          testID="intro-skip"
          accessibilityRole="button"
          accessibilityLabel={t.skipLabel}
          onPress={() => void finish()}
          style={({ pressed }) => [s.skip, pressed && { opacity: 0.8 }]}
        >
          <Text style={s.skipText}>{ui.common.skip}</Text>
        </Pressable>
      </View>

      {still ? (
        <View style={[s.bottom, { paddingBottom: insets.bottom + space.lg }]}>
          <Btn testID="intro-continue" label={ui.common.continue} onPress={() => void finish()} />
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: paper.backdrop, alignItems: 'center' },
  stage: { flex: 1, width: '100%', maxWidth: layout.maxWidth, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  bubble: {
    position: 'absolute',
    top: 270,
    left: 20,
    width: 252,
    backgroundColor: gerArt.bubble,
    borderRadius: radius.xl,
    borderWidth: 2,
    borderColor: colors.border,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    gap: space.xs,
  },
  greeting: { fontFamily: fonts.black, fontSize: font.xxl, lineHeight: 36, color: colors.heading },
  subtitle: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text },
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
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
});
