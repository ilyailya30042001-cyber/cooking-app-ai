import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';

import type { IconName } from '@/components/ui';
import { shoppingStore, timersStore } from '@/lib/kitchen';
import { useTheme } from '@/lib/theme';

export default function TabsLayout() {
  const t = useTheme();
  const toBuy = shoppingStore.use().filter((i) => !i.checked).length;
  const timers = timersStore.use().length;
  const screen = (title: string, icon: IconName, badge?: number) => ({
    title,
    tabBarBadge: badge || undefined,
    tabBarIcon: ({ focused, size }: { focused: boolean; size: number }) => (
      <Ionicons name={icon} size={size} color={focused ? t.primary : t.muted} />
    ),
  });
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: t.primary,
        tabBarInactiveTintColor: t.muted,
        tabBarStyle: { backgroundColor: t.surface, borderTopColor: t.border },
        tabBarBadgeStyle: { backgroundColor: t.accent, color: t.onPrimary },
        headerStyle: { backgroundColor: t.background },
        headerTitleStyle: { color: t.text, fontSize: 22, fontWeight: '700' },
        headerTitleAlign: 'left',
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: t.background },
      }}
    >
      <Tabs.Screen name="index" options={{ ...screen('Помощник', 'chatbubble-ellipses'), headerShown: false }} />
      <Tabs.Screen name="recipes" options={screen('Рецепты', 'book')} />
      <Tabs.Screen name="shopping" options={screen('Покупки', 'cart', toBuy)} />
      <Tabs.Screen name="timers" options={screen('Таймеры', 'timer', timers)} />
      <Tabs.Screen name="settings" options={screen('Профиль', 'person')} />
    </Tabs>
  );
}
