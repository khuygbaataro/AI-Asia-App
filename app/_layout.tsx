import { Redirect, Stack, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { EmergencyHeaderButton } from '../src/components/ui';
import { ui } from '../src/content';
import { requiredRoute } from '../src/screens/flows';
import { useApp } from '../src/state/store';
import { colors } from '../src/theme';

export default function RootLayout() {
  const loaded = useApp((s) => s.loaded);
  const load = useApp((s) => s.load);
  const profile = useApp((s) => s.data.profile);
  const pathname = usePathname();

  useEffect(() => {
    void load();
  }, [load]);

  if (!loaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const redirect = pathname === '/' ? null : requiredRoute(profile, pathname);

  return (
    <>
      <Stack
        screenOptions={{
          title: ui.appName,
          headerStyle: { backgroundColor: colors.card },
          headerTintColor: colors.text,
          headerRight: () => <EmergencyHeaderButton />,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="emergency" options={{ headerRight: () => null, title: ui.common.emergencyButton }} />
      </Stack>
      {redirect ? <Redirect href={redirect} /> : null}
    </>
  );
}
