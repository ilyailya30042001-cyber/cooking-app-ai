import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { addMinute, cancelTimer, timeLeft, togglePause, type Timer } from '@/lib/kitchen';
import { useTheme } from '@/lib/theme';
import { formatClock } from '@/lib/units';

import { Button, IconButton } from './ui';

/** Перерисовывает экран, пока идёт хотя бы один таймер. */
export function useTick(active: boolean) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const interval = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(interval);
  }, [active]);
}

export function TimerRow({ timer }: { timer: Timer }) {
  const t = useTheme();
  const left = timeLeft(timer);
  const done = left === 0;
  const paused = timer.pausedMs !== null;
  return (
    <View style={[styles.row, { backgroundColor: t.surface, borderColor: done ? t.accent : t.border }]}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.muted, fontSize: 15 }} numberOfLines={1}>
          {timer.label}
          {paused ? ' · пауза' : ''}
        </Text>
        <Text style={[styles.clock, { color: done ? t.accent : t.text }]}>{done ? 'Готово!' : formatClock(left)}</Text>
      </View>
      <Button kind="soft" title="+1 мин" onPress={() => void addMinute(timer.id)} />
      {!done && (
        <IconButton
          icon={paused ? 'play' : 'pause'}
          label={paused ? 'Продолжить' : 'Пауза'}
          onPress={() => void togglePause(timer.id)}
        />
      )}
      <IconButton
        icon={done ? 'checkmark' : 'close'}
        label={done ? 'Убрать' : 'Отменить таймер'}
        color={done ? t.primary : t.muted}
        onPress={() => void cancelTimer(timer.id)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 14, borderRadius: 16, borderWidth: 1 },
  clock: { fontSize: 32, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
