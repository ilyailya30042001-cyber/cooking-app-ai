import { Tabs } from 'expo-router';
import { Easing, useWindowDimensions } from 'react-native';

import { TAB_MS, TabBar } from '@/components/TabBar';
import { useMotion } from '@/lib/motion';
import { useTheme } from '@/lib/theme';

export default function TabsLayout() {
  const t = useTheme();
  const moving = useMotion();
  const { width } = useWindowDimensions();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        // Все вкладки готовы заранее, иначе при первом открытии въезжал бы пустой экран.
        lazy: false,
        animation: moving ? 'shift' : 'none',
        // Экраны едут вбок целиком, как страницы: новая вкладка с той стороны, где её значок.
        transitionSpec: { animation: 'timing', config: { duration: TAB_MS, easing: Easing.out(Easing.cubic) } },
        sceneStyleInterpolator: ({ current }) => ({
          sceneStyle: {
            transform: [
              { translateX: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [-width, 0, width] }) },
            ],
          },
        }),
        sceneStyle: { backgroundColor: t.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Помощник' }} />
      <Tabs.Screen name="recipes" options={{ title: 'Рецепты' }} />
      <Tabs.Screen name="shopping" options={{ title: 'Покупки' }} />
      <Tabs.Screen name="timers" options={{ title: 'Таймеры' }} />
      <Tabs.Screen name="settings" options={{ title: 'Профиль' }} />
    </Tabs>
  );
}
