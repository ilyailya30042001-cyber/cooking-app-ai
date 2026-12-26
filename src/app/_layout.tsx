import { useFonts } from 'expo-font';
import * as Haptics from 'expo-haptics';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { settingsStore, timersStore } from '@/lib/kitchen';
import { useMotion } from '@/lib/motion';
import { setupNotifications } from '@/lib/notify';
import { useSystemScheme, useTheme } from '@/lib/theme';

/** Вибрация в момент, когда таймер заканчивается при открытом приложении. */
function useTimerHaptics() {
  const timers = timersStore.use();
  const { haptics } = settingsStore.use();
  useEffect(() => {
    if (Platform.OS === 'web' || !haptics) return;
    const pending = timers
      .filter((t) => t.pausedMs === null && t.endsAt > Date.now())
      .map((t) =>
        setTimeout(
          () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
          t.endsAt - Date.now(),
        ),
      );
    return () => pending.forEach(clearTimeout);
  }, [timers, haptics]);
}

export default function RootLayout() {
  const t = useTheme();
  const moving = useMotion();
  useSystemScheme();
  useTimerHaptics();
  const [loaded, fontError] = useFonts({
    CookingDots: require('../../assets/fonts/CookingDots.ttf'),
    'Geist-Regular': require('../../assets/fonts/Geist-Regular.ttf'),
    'Geist-Medium': require('../../assets/fonts/Geist-Medium.ttf'),
    'Geist-SemiBold': require('../../assets/fonts/Geist-SemiBold.ttf'),
    'GeistMono-Medium': require('../../assets/fonts/GeistMono-Medium.ttf'),
  });
  useEffect(() => {
    setupNotifications().catch((error) => console.warn('Уведомления недоступны', error));
  }, []);
  if (!loaded && !fontError) return null;
  return (
    <>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          animation: !moving ? 'none' : Platform.OS === 'ios' ? 'default' : 'slide_from_right',
          headerStyle: { backgroundColor: t.background },
          headerTintColor: t.look === 'nothing' ? t.text : t.ink,
          headerTitleStyle: { color: t.text, ...(t.look === 'nothing' && { fontFamily: 'CookingDots', fontSize: 26 }) },
          headerShadowVisible: false,
          headerBackTitle: 'Назад',
          contentStyle: { backgroundColor: t.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Cooking' }} />
        <Stack.Screen name="recipe/[id]" options={{ title: 'Рецепт' }} />
        <Stack.Screen name="cook/[id]" options={{ title: 'Готовим' }} />
        <Stack.Screen name="rate/[id]" options={{ title: 'Оценка' }} />
      </Stack>
    </>
  );
}
