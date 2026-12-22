import * as Haptics from 'expo-haptics';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { timersStore } from '@/lib/kitchen';
import { setupNotifications } from '@/lib/notify';
import { useTheme } from '@/lib/theme';

/** Вибрация в момент, когда таймер заканчивается при открытом приложении. */
function useTimerHaptics() {
  const timers = timersStore.use();
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const pending = timers
      .filter((t) => t.pausedMs === null && t.endsAt > Date.now())
      .map((t) =>
        setTimeout(
          () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
          t.endsAt - Date.now(),
        ),
      );
    return () => pending.forEach(clearTimeout);
  }, [timers]);
}

export default function RootLayout() {
  const t = useTheme();
  useTimerHaptics();
  useEffect(() => {
    setupNotifications().catch((error) => console.warn('Уведомления недоступны', error));
  }, []);
  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: t.background },
          headerTintColor: t.primary,
          headerTitleStyle: { color: t.text },
          headerShadowVisible: false,
          headerBackTitle: 'Назад',
          contentStyle: { backgroundColor: t.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Cooking' }} />
        <Stack.Screen name="recipe/[id]" options={{ title: 'Рецепт' }} />
        <Stack.Screen name="cook/[id]" options={{ title: 'Готовим' }} />
      </Stack>
    </>
  );
}
