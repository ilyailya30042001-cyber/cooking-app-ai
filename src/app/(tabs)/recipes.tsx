import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { recipeMeta } from '@/components/RecipeView';
import { Button, Empty } from '@/components/ui';
import { recipesStore } from '@/lib/kitchen';
import { useTheme } from '@/lib/theme';

export default function RecipesScreen() {
  const t = useTheme();
  const recipes = recipesStore.use();
  return (
    <FlatList
      data={recipes}
      keyExtractor={(r) => r.id}
      contentContainerStyle={{ padding: 16, gap: 10 }}
      ListEmptyComponent={
        <Empty icon="book-outline" title="Здесь будут ваши рецепты" text="Попросите у помощника рецепт и нажмите «Сохранить» на карточке.">
          <Button title="Спросить рецепт" onPress={() => router.navigate('/')} />
        </Empty>
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: item.id } })}
          style={[styles.item, { backgroundColor: t.surface, borderColor: t.border }]}
        >
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: t.text, fontSize: 17, fontWeight: '600' }}>{item.title}</Text>
            <Text style={{ color: t.muted, fontSize: 14 }}>{recipeMeta(item)}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={t.muted} />
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth },
});
