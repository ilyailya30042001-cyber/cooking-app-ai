import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import { recipeMeta } from '@/components/RecipeView';
import { useBarSpace } from '@/components/TabBar';
import { Button, Empty, Group, ScreenTitle, Txt } from '@/components/ui';
import { recipesStore } from '@/lib/kitchen';
import { useTheme } from '@/lib/theme';

export default function RecipesScreen() {
  const t = useTheme();
  const recipes = recipesStore.use();
  const barSpace = useBarSpace();
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: barSpace + 16 }}>
      <ScreenTitle title="Рецепты" />
      {recipes.length === 0 ? (
        <Empty icon="book-outline" title="Здесь будут ваши рецепты" text="Попросите у помощника рецепт и нажмите «Сохранить» на карточке.">
          <Button title="Спросить рецепт" onPress={() => router.navigate('/')} />
        </Empty>
      ) : (
        <Group style={{ marginHorizontal: 16 }}>
          {recipes.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="link"
              onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: item.id } })}
              style={({ pressed }) => [
                { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
                pressed && { backgroundColor: t.tint },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Txt kind="headline">{item.title}</Txt>
                <Txt kind="note" color={t.muted}>
                  {recipeMeta(item)}
                </Txt>
              </View>
              <Ionicons name="chevron-forward" size={18} color={t.muted} />
            </Pressable>
          ))}
        </Group>
      )}
    </ScrollView>
  );
}
