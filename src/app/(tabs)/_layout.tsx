import { Tabs } from 'expo-router';

import { TabBar } from '@/components/TabBar';
import { useTheme } from '@/lib/theme';

export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: t.background } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Помощник' }} />
      <Tabs.Screen name="recipes" options={{ title: 'Рецепты' }} />
      <Tabs.Screen name="shopping" options={{ title: 'Покупки' }} />
      <Tabs.Screen name="timers" options={{ title: 'Таймеры' }} />
      <Tabs.Screen name="settings" options={{ title: 'Профиль' }} />
    </Tabs>
  );
}
