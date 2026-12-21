// Фонт бүрийг тусад нь: багцаар импортолбол хэрэглэдэггүй 19 файл нэмж татагдана.
import { Lora_500Medium_Italic } from '@expo-google-fonts/lora/500Medium_Italic';
import { Nunito_400Regular } from '@expo-google-fonts/nunito/400Regular';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { useFonts } from 'expo-font';
import { Redirect, Stack, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';

import { Wordmark } from '../src/components/brand';
import { EmergencyHeaderButton } from '../src/components/ui';
import { ui } from '../src/content';
import { fetchContent, flushContent, restoreContent } from '../src/content/live';
import { isProRoute, PRO_ENABLED } from '../src/pro/flag';
import { registerOffline } from '../src/pwa';
import { requiredRoute } from '../src/screens/flows';
import { useAccount } from '../src/state/account';
import { countable, useApp } from '../src/state/store';
import { colors, fonts } from '../src/theme';
import { startUsage, usage } from '../src/usage';

// Админы нийтэлсэн контентын хадгалсан хувилбар: эхний дэлгэц зурагдахаас өмнө.
restoreContent();

export default function RootLayout() {
  const loaded = useApp((s) => s.loaded);
  const load = useApp((s) => s.load);
  const profile = useApp((s) => s.data.profile);
  const pathname = usePathname();
  const [fontsLoaded, fontError] = useFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Lora_500Medium_Italic,
  });

  // Шинэ контентыг ард татаад, хэрэглэгч тест, дасгалын дундуур биш үед солино.
  const path = useRef(pathname);
  useEffect(() => {
    path.current = pathname;
    flushContent(pathname);
  }, [pathname]);
  useEffect(() => {
    void fetchContent().then((rows) => flushContent(path.current, rows));
  }, []);

  const initAccount = useAccount((s) => s.init);
  const ready = useAccount((s) => s.ready);
  const mode = useAccount((s) => s.mode);

  useEffect(() => {
    void load();
  }, [load]);

  // Аппын файлыг төхөөрөмжид хадгална: дараа нь интернэтгүй нээгдэнэ.
  useEffect(registerOffline, []);

  // Нэргүй нийт тоо (хэдэн хүн орсон, хэр удсан). Тохиргооноос унтраана.
  useEffect(startUsage, []);
  // Зөвшөөрөл өгмөгц, эсвэл хадгалсан профайл ачаалагдмагц тоолж эхэлнэ.
  const counted = loaded && countable(profile);
  useEffect(() => {
    if (counted) usage.visit();
  }, [counted]);

  // Бүртгэлийн горим (үүл / локал) уншина. Хүлээхгүй: сэтгэлзүйн хэсэг, яаралтай дэлгэц үүнээс хамаарахгүй.
  useEffect(() => {
    void initAccount();
  }, [initAccount]);

  // Фонт ачаалж чадахгүй бол системийн фонтоор үргэлжилнэ (яаралтай дэлгэц хүлээлгүй нээгдэнэ).
  if (!loaded || (!fontsLoaded && !fontError)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const redirect =
    !PRO_ENABLED && isProRoute(pathname)
      ? '/today'
      : pathname === '/' ? null : requiredRoute(profile, pathname, { ready, mode });

  return (
    <>
      <Stack
        screenOptions={{
          title: ui.appName,
          headerTitle: () => <Wordmark />,
          headerTitleAlign: 'left',
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.heading,
          headerTitleStyle: { fontFamily: fonts.black, color: colors.brand },
          headerRight: () => (
            <View style={{ paddingRight: Platform.OS === 'web' ? 16 : 0 }}>
              <EmergencyHeaderButton />
            </View>
          ),
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="intro" options={{ headerShown: false }} />
        <Stack.Screen name="welcome" options={{ headerShown: false }} />
        <Stack.Screen name="consent" options={{ headerShown: false }} />
        <Stack.Screen name="signin" options={{ headerShown: false }} />
        <Stack.Screen name="cloud-consent" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="mood" options={{ headerShown: false }} />
        <Stack.Screen name="exercise" options={{ headerShown: false }} />
        <Stack.Screen name="reflect" options={{ headerShown: false }} />
        <Stack.Screen name="journal" options={{ headerShown: false }} />
        <Stack.Screen name="tests/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="pro/index" options={{ headerShown: false }} />
        <Stack.Screen name="pro/flow" options={{ headerShown: false }} />
        <Stack.Screen name="pro/manage" options={{ headerShown: false }} />
        <Stack.Screen name="celebrate" options={{ headerShown: false }} />
        <Stack.Screen name="admin" options={{ headerShown: false }} />
        <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
        <Stack.Screen name="emergency" options={{ headerRight: () => null, title: ui.common.emergencyButton, headerTitle: ui.common.emergencyButton, headerTitleStyle: { fontFamily: fonts.black, color: colors.heading } }} />
      </Stack>
      {redirect ? <Redirect href={redirect} /> : null}
    </>
  );
}
