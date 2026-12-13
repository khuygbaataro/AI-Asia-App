import { Lora_500Medium_Italic } from '@expo-google-fonts/lora';
import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/nunito';
import { Redirect, Stack, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Wordmark } from '../src/components/brand';
import { EmergencyHeaderButton } from '../src/components/ui';
import { ui } from '../src/content';
import { isProRoute, PRO_ENABLED } from '../src/pro/flag';
import { requiredRoute } from '../src/screens/flows';
import { useAccount } from '../src/state/account';
import { useApp } from '../src/state/store';
import { colors, fonts } from '../src/theme';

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

  const initAccount = useAccount((s) => s.init);
  const accountReady = useAccount((s) => s.ready);
  const accountMode = useAccount((s) => s.mode);
  const snapshot = useAccount((s) => s.snapshot);

  useEffect(() => {
    void load();
  }, [load]);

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

  const gate = {
    ready: accountReady,
    mode: accountMode,
    loaded: snapshot !== null,
    hasAvatar: Boolean(snapshot?.avatar && snapshot.displayName),
  };
  const redirect =
    !PRO_ENABLED && isProRoute(pathname)
      ? '/today'
      : pathname === '/' ? null : requiredRoute(profile, pathname, gate);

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
          headerRight: () => <EmergencyHeaderButton />,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="intro" options={{ headerShown: false }} />
        <Stack.Screen name="welcome" options={{ headerShown: false }} />
        <Stack.Screen name="consent" options={{ headerShown: false }} />
        <Stack.Screen name="signin" options={{ headerShown: false }} />
        <Stack.Screen name="cloud-consent" options={{ headerShown: false }} />
        <Stack.Screen name="create" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="mood" options={{ headerShown: false }} />
        <Stack.Screen name="exercise" options={{ headerShown: false }} />
        <Stack.Screen name="journal" options={{ headerShown: false }} />
        <Stack.Screen name="tests/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="pro/index" options={{ headerShown: false }} />
        <Stack.Screen name="pro/flow" options={{ headerShown: false }} />
        <Stack.Screen name="pro/manage" options={{ headerShown: false }} />
        <Stack.Screen name="celebrate" options={{ headerShown: false }} />
        <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
        <Stack.Screen name="emergency" options={{ headerRight: () => null, title: ui.common.emergencyButton, headerTitle: ui.common.emergencyButton, headerTitleStyle: { fontFamily: fonts.black, color: colors.heading } }} />
      </Stack>
      {redirect ? <Redirect href={redirect} /> : null}
    </>
  );
}
