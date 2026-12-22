import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { addMinute, cancelTimer, timeLeft, type Timer, togglePause } from '@/lib/kitchen';
import { useTheme } from '@/lib/theme';
import { formatClock } from '@/lib/units';

import { Progress } from './dots';
import { Button, IconButton, Txt } from './ui';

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
    <View style={{ backgroundColor: t.surface, borderRadius: t.radius, padding: 16, gap: 10 }}>
      <Txt kind="label" color={t.muted} numberOfLines={1}>
        {timer.label}
        {paused ? ' · пауза' : ''}
      </Txt>
      <View style={styles.row}>
        <Txt kind="clock" numberOfLines={1} adjustsFontSizeToFit color={done ? t.accent : t.text} style={{ flex: 1 }}>
          {done ? 'Готово' : formatClock(left)}
        </Txt>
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
      {!!timer.totalMs && <Progress value={1 - left / timer.totalMs} color={t.accent} />}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 2 } });
