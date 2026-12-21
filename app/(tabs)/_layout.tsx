// Цэс: нарийн дэлгэцэнд доод таб, өргөн (вэб) дэлгэцэнд зүүн талын цэс.
// Толгойн баруун тал: «Өнөөдөр», «Дүр» дээр цугласан ус, бусад таб дээр «Яаралтай тусламж» (12/21 Хуягаагийн шийдвэр).
// «Өнөөдөр»-ийн доор 1800-2000 карт үлдэнэ.
import { useRouter } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Tabs } from 'expo-router/tabs';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeaderWater } from '../../src/components/Amar';
import { Wordmark } from '../../src/components/brand';
import type { TabIconName } from '../../src/components/tabIcons';
import { TabGlyph } from '../../src/components/tabIcons';
import { PopIn, useReducedMotion } from '../../src/components/motion';
import { EmergencyHeaderButton, pressEase } from '../../src/components/ui';
import { avatarText, ui } from '../../src/content';
import { useContentVersion } from '../../src/content/live';
import { colors, font, fonts, radius, space } from '../../src/theme';

const WIDE = 900;

function icon(name: TabIconName) {
  function TabIcon({ focused }: { focused: boolean }) {
    return (
      <View style={[s.pill, pressEase, focused && s.pillOn]}>
        {focused ? (
          <PopIn>
            <TabGlyph name={name} color={colors.primary} />
          </PopIn>
        ) : (
          <TabGlyph name={name} color={colors.muted} />
        )}
      </View>
    );
  }
  return TabIcon;
}

function SideBar({ state, descriptors, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.side, { paddingTop: insets.top + space.xl }]}>
      <View style={s.brand}>
        <Wordmark size={48} />
      </View>
      {state.routes.map((route, i) => {
        const focused = state.index === i;
        const title = descriptors[route.key]?.options.title ?? route.name;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            onPress={() => {
              if (!focused) navigateToTab(route.key);
            }}
            style={({ pressed }) => [s.item, pressEase, focused && s.itemOn, pressed && !focused && s.itemHover]}
          >
            <TabGlyph name={(route.name as TabIconName)} color={focused ? colors.primary : colors.muted} />
            <Text style={[s.itemText, focused && s.itemTextOn]}>{title}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  useContentVersion();
  const wide = useWindowDimensions().width >= WIDE;
  const reduced = useReducedMotion();
  const router = useRouter();
  return (
    <Tabs
      tabBar={wide ? (props) => <SideBar {...props} /> : undefined}
      screenOptions={{
        animation: reduced ? 'none' : 'fade',
        tabBarPosition: wide ? 'left' : 'bottom',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bg },
        headerTitle: wide ? '' : () => <Wordmark />,
        headerTitleAlign: 'left',
        headerRight: () => <EmergencyHeaderButton />,
        headerRightContainerStyle: { paddingRight: 16 },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 12 },
        tabBarStyle: { borderTopWidth: 1.5, borderTopColor: colors.border, backgroundColor: colors.bg, height: 68, paddingTop: 6, paddingBottom: 8 },
      }}
    >
      <Tabs.Screen name="today" options={{ title: ui.tabs.today, tabBarIcon: icon('today'), headerRight: () => <HeaderWater onPress={() => router.push('/avatar')} /> }} />
      <Tabs.Screen name="avatar" options={{ title: avatarText.tab.title, tabBarIcon: icon('avatar'), headerRight: () => <HeaderWater /> }} />
      <Tabs.Screen name="week" options={{ title: ui.tabs.week, tabBarIcon: icon('week') }} />
      <Tabs.Screen name="tests" options={{ title: ui.tabs.tests, tabBarIcon: icon('tests') }} />
      <Tabs.Screen name="settings" options={{ title: ui.tabs.settings, tabBarIcon: icon('settings') }} />
    </Tabs>
  );
}

const s = StyleSheet.create({
  pill: { width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pillOn: { backgroundColor: colors.primarySoft },
  side: {
    width: 240,
    borderRightWidth: 2,
    borderRightColor: colors.border,
    backgroundColor: colors.bg,
    paddingHorizontal: space.md,
    gap: space.sm,
  },
  brand: { paddingHorizontal: space.md, marginBottom: space.lg },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  itemOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  itemHover: { backgroundColor: colors.surface },
  itemText: { fontFamily: fonts.black, fontSize: font.md, color: colors.muted },
  itemTextOn: { color: colors.primary },
});
