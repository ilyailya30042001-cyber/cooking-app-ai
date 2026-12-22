import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const CHANNEL = 'timers';

export async function setupNotifications(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Таймеры',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 400, 200, 400],
    });
  }
}

/** Возвращает id уведомления или null, если пользователь запретил уведомления. */
export async function scheduleTimer(label: string, endsAt: number): Promise<string | null> {
  try {
    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!permission.granted || endsAt <= Date.now()) return null;
    return await Notifications.scheduleNotificationAsync({
      content: { title: 'Таймер завершён', body: label, sound: true },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: endsAt,
        channelId: CHANNEL,
        delivery: 'alarmClock',
      },
    });
  } catch (error) {
    console.warn('Не удалось запланировать уведомление', error);
    return null;
  }
}

export async function cancelTimerNotification(id: string | null): Promise<void> {
  if (id) await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
}
