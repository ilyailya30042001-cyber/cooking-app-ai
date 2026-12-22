import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TimerRow, useTick } from '@/components/TimerRow';
import { Progress } from '@/components/dots';
import { Button, Empty, Group, Txt } from '@/components/ui';
import { recipesStore, startTimer, timersStore } from '@/lib/kitchen';
import { useTheme } from '@/lib/theme';
import { formatAmount, scaleIngredients } from '@/lib/units';

/** Пошаговый режим: крупный текст, экран не гаснет, таймер под рукой. */
export default function CookScreen() {
  useKeepAwake();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; servings?: string }>();
  const recipe = recipesStore.use().find((r) => r.id === params.id);
  const timers = timersStore.use();
  const [page, setPage] = useState(0);
  useTick(timers.length > 0);

  if (!recipe) return <Empty icon="book-outline" title="Рецепт не найден" text="Возможно, он удалён." />;
  const servings = Number(params.servings) || recipe.servings;
  // Нулевая страница — подготовка продуктов, дальше шаги рецепта.
  const step = page > 0 ? recipe.steps[page - 1] : null;
  const last = page === recipe.steps.length;

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 10 }}>
        <Progress value={(page + 1) / (recipe.steps.length + 1)} color={t.look === 'ios' ? t.primary : t.text} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        <Txt kind="label" color={t.muted}>
          {step ? `Шаг ${page} из ${recipe.steps.length}` : recipe.title}
        </Txt>
        {step ? (
          <Txt kind="step">{step.text}</Txt>
        ) : (
          <>
            <Txt kind="title">Подготовьте продукты</Txt>
            <Group>
              {scaleIngredients(recipe.ingredients, recipe.servings, servings).map((i, index) => (
                <View key={index} style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}>
                  <Txt style={{ flex: 1 }}>{i.name}</Txt>
                  <Txt style={t.bold}>{formatAmount(i.amount, i.unit)}</Txt>
                </View>
              ))}
            </Group>
          </>
        )}
        {step?.timer_minutes != null && step.timer_minutes > 0 && (
          <Button
            kind="soft"
            icon="timer-outline"
            title={`Таймер на ${step.timer_minutes} мин`}
            onPress={() => void startTimer(`${recipe.title}, шаг ${page}`, Math.round(step.timer_minutes! * 60))}
          />
        )}
        {timers.map((timer) => (
          <TimerRow key={timer.id} timer={timer} />
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 10, padding: 16, paddingBottom: insets.bottom + 16 }}>
        <Button grow kind="soft" title="Назад" disabled={page === 0} onPress={() => setPage(page - 1)} />
        <Button
          grow
          title={last ? 'Готово' : page === 0 ? 'Начать' : 'Дальше'}
          onPress={() => (last ? router.back() : setPage(page + 1))}
        />
      </View>
    </View>
  );
}
