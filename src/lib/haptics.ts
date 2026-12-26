import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { settingsStore } from './kitchen';

export type Feel = 'tap' | 'select' | 'success';

const ANDROID = {
  tap: Haptics.AndroidHaptics.Virtual_Key,
  select: Haptics.AndroidHaptics.Clock_Tick,
  success: Haptics.AndroidHaptics.Confirm,
};

/** Короткая вибрация в ответ на касание. */
export function feel(kind: Feel) {
  if (Platform.OS === 'web' || !settingsStore.get().haptics) return;
  const done =
    Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(ANDROID[kind])
      : kind === 'tap'
        ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
        : kind === 'select'
          ? Haptics.selectionAsync()
          : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  // Без вибромотора приложение работает как обычно.
  done.catch(() => {});
}
