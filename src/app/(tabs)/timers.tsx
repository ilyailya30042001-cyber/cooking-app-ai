import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { useBarSpace } from '@/components/TabBar';
import { TimerRow, useTick } from '@/components/TimerRow';
import { Button, Empty, ScreenTitle, Txt } from '@/components/ui';
import { startTimer, timersStore } from '@/lib/kitchen';
import { useTheme } from '@/lib/theme';

const PRESETS = [1, 3, 5, 10, 15, 30];

export default function TimersScreen() {
  const t = useTheme();
  const barSpace = useBarSpace();
  const timers = timersStore.use();
  const [label, setLabel] = useState('');
  const [minutes, setMinutes] = useState('');
  useTick(timers.length > 0);

  const custom = Number(minutes.replace(',', '.'));
  const valid = custom > 0 && custom <= 1440;
  const start = (value: number) => {
    void startTimer(label.trim() || 'Таймер', Math.round(value * 60));
    setLabel('');
    setMinutes('');
  };
  const input = [t.font.body, styles.input, { backgroundColor: t.surface, color: t.text }];

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: barSpace + 16 }}>
      <ScreenTitle title="Таймеры" />
      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        <TextInput
          value={label}
          onChangeText={setLabel}
          placeholder="Название, например «Рис»"
          placeholderTextColor={t.muted}
          style={input}
        />
        <View style={styles.presets}>
          {PRESETS.map((value) => (
            <Button key={value} grow kind="soft" title={`${value} мин`} onPress={() => start(value)} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            value={minutes}
            onChangeText={setMinutes}
            keyboardType="decimal-pad"
            placeholder="Своё время, мин"
            placeholderTextColor={t.muted}
            style={[input, { flex: 1, minWidth: 0 }]}
          />
          <Button title="Запустить" disabled={!valid} onPress={() => start(custom)} />
        </View>
        <View style={{ height: 8 }} />
        {timers.length === 0 ? (
          <Empty
            icon="timer-outline"
            title="Таймеров нет"
            text="Можно запустить несколько сразу. Сигнал придёт, даже если телефон заблокирован."
          />
        ) : (
          timers.map((timer) => <TimerRow key={timer.id} timer={timer} />)
        )}
        {timers.some((x) => x.notificationId === null && x.pausedMs === null && x.endsAt > Date.now()) && (
          <Txt kind="note" color={t.muted}>
            Уведомления выключены, поэтому сигнал не придёт при закрытом приложении. Включить их можно в настройках
            телефона.
          </Txt>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 50, borderRadius: 25, paddingHorizontal: 18, lineHeight: undefined },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
