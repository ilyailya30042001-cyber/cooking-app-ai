import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RecipeView } from '@/components/RecipeView';
import { confirm, Empty, IconButton } from '@/components/ui';
import { deleteRecipe, recipesStore } from '@/lib/kitchen';

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const recipe = recipesStore.use().find((r) => r.id === id);
  if (!recipe) return <Empty icon="book-outline" title="Рецепт не найден" text="Возможно, он удалён." />;
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <IconButton
              icon="trash-outline"
              label="Удалить рецепт"
              onPress={() =>
                confirm('Удалить рецепт?', recipe.title, 'Удалить', () => {
                  router.back();
                  deleteRecipe(recipe.id);
                })
              }
            />
          ),
        }}
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}>
        <RecipeView recipe={recipe} />
      </ScrollView>
    </View>
  );
}
