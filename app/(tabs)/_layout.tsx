// Цэс: нарийн дэлгэцэнд доод таб, өргөн (вэб) дэлгэцэнд зүүн талын цэс.
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Tabs } from 'expo-router/tabs';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmergencyHeaderButton } from '../../src/components/ui';
import { avatarText, ui } from '../../src/content';
import { colors, font, fonts, radius, space } from '../../src/theme';

const ICONS: Record<string, string> = { today: '🏠', avatar: '🧑', week: '📊', tests: '🧭', settings: '⚙️' };
const WIDE = 900;

function icon(glyph: string) {
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 24, opacity: focused ? 1 : 0.45 }}>{glyph}</Text>;
  }
  return TabIcon;
}

function SideBar({ state, descriptors, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.side, { paddingTop: insets.top + space.xl }]}>
      <Text style={s.brand}>{ui.appName}</Text>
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
            style={({ pressed }) => [s.item, focused && s.itemOn, pressed && !focused && s.itemHover]}
          >
            <Text style={s.itemIcon}>{ICONS[route.name] ?? '•'}</Text>
            <Text style={[s.itemText, focused && s.itemTextOn]}>{title}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const wide = useWindowDimensions().width >= WIDE;
  return (
    <Tabs
      tabBar={wide ? (props) => <SideBar {...props} /> : undefined}
      screenOptions={{
        tabBarPosition: wide ? 'left' : 'bottom',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bg },
        headerTitle: wide ? '' : ui.appName,
        headerTitleStyle: { fontFamily: fonts.black, color: colors.primary, fontSize: 22 },
        headerRight: () => <EmergencyHeaderButton />,
        headerRightContainerStyle: { paddingRight: 16 },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 12 },
        tabBarStyle: { borderTopWidth: 2, borderTopColor: colors.border, height: 64, paddingTop: 6 },
      }}
    >
      <Tabs.Screen name="today" options={{ title: ui.tabs.today, tabBarIcon: icon(ICONS.today ?? '') }} />
      <Tabs.Screen name="avatar" options={{ title: avatarText.tab.title, tabBarIcon: icon(ICONS.avatar ?? '') }} />
      <Tabs.Screen name="week" options={{ title: ui.tabs.week, tabBarIcon: icon(ICONS.week ?? '') }} />
      <Tabs.Screen name="tests" options={{ title: ui.tabs.tests, tabBarIcon: icon(ICONS.tests ?? '') }} />
      <Tabs.Screen name="settings" options={{ title: ui.tabs.settings, tabBarIcon: icon(ICONS.settings ?? '') }} />
    </Tabs>
  );
}

const s = StyleSheet.create({
  side: {
    width: 240,
    borderRightWidth: 2,
    borderRightColor: colors.border,
    backgroundColor: colors.bg,
    paddingHorizontal: space.md,
    gap: space.sm,
  },
  brand: {
    fontFamily: fonts.black,
    fontSize: font.xxl,
    color: colors.primary,
    paddingHorizontal: space.md,
    marginBottom: space.lg,
    letterSpacing: 0.5,
  },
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
  itemIcon: { fontSize: 24 },
  itemText: {
    fontFamily: fonts.black,
    fontSize: font.md,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  itemTextOn: { color: colors.primary },
});
