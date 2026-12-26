import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Scene } from '@/components/Scene';
import { Button, Empty, Stars, Txt } from '@/components/ui';
import { clearProgress, rateCook, recipesStore, SCORES } from '@/lib/kitchen';
import { useTheme } from '@/lib/theme';

/** Оценка сегодняшней готовки. */
export default function RateScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const recipe = recipesStore.use().find((r) => r.id === id);
  const [score, setScore] = useState(0);
  const [note, setNote] = useState('');
  if (!recipe) return <Empty icon="star-outline" title="Рецепт не найден" text="Возможно, он удалён." />;

  const today = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={90} style={{ flex: 1 }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 14 }}
      >
        <Scene />
        <Txt kind="title" style={{ textAlign: 'center' }}>
          Как получилось?
        </Txt>
        <Txt color={t.muted} style={{ textAlign: 'center' }}>
          {recipe.title}, {today}
        </Txt>
        <Txt kind="headline" style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">
          {score ? SCORES[score - 1] : 'Поставьте оценку'}
        </Txt>
        <View style={{ alignItems: 'center' }}>
          <Stars value={score} size={40} onChange={setScore} />
        </View>
        <TextInput
          value={note}
          onChangeText={setNote}
          multiline
          placeholder="Заметка на будущее: меньше соли, держать дольше…"
          placeholderTextColor={t.muted}
          accessibilityLabel="Заметка"
          style={[
            t.font.body,
            {
              backgroundColor: t.surface,
              color: t.text,
              borderRadius: 22,
              padding: 16,
              minHeight: 96,
              textAlignVertical: 'top',
            },
          ]}
        />
        <Button
          title="Сохранить оценку"
          disabled={!score}
          haptic="success"
          onPress={() => {
            rateCook(recipe.title, score, note);
            router.back();
          }}
        />
        <Button
          kind="soft"
          title="Без оценки"
          onPress={() => {
            clearProgress(recipe.title);
            router.back();
          }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
