import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { addToShopping, recipesStore, saveRecipe, type Recipe, type RecipeData } from '@/lib/kitchen';
import { useTheme } from '@/lib/theme';
import { formatAmount, plural, scaleIngredients } from '@/lib/units';

import { Button, Stepper } from './ui';

export const recipeMeta = (r: RecipeData) =>
  [`${Math.round(r.time_minutes)} мин`, r.calories_per_serving !== null && `≈ ${Math.round(r.calories_per_serving)} ккал на порцию`]
    .filter(Boolean)
    .join(' · ');

/** Рецепт с пересчётом порций: и карточка в чате, и отдельный экран. */
export function RecipeView({ recipe, card }: { recipe: RecipeData | Recipe; card?: boolean }) {
  const t = useTheme();
  const [servings, setServings] = useState(recipe.servings);
  const [added, setAdded] = useState<number | null>(null);
  const saved = recipesStore.use().some((r) => r.title === recipe.title);
  const ingredients = scaleIngredients(recipe.ingredients, recipe.servings, servings);

  const cook = () => {
    // Шаги приготовления открываются по id, поэтому рецепт сначала сохраняем.
    const { id } = 'id' in recipe ? recipe : saveRecipe(recipe);
    router.push({ pathname: '/cook/[id]', params: { id, servings: String(servings) } });
  };

  return (
    <View
      style={[
        styles.box,
        card && { backgroundColor: t.surface, borderColor: t.border, borderWidth: StyleSheet.hairlineWidth, padding: 16 },
      ]}
    >
      <Text style={[styles.title, { color: t.text }]}>{recipe.title}</Text>
      <Text style={[styles.text, { color: t.muted }]}>{recipeMeta(recipe)}</Text>
      {!!recipe.description && <Text style={[styles.text, { color: t.text }]}>{recipe.description}</Text>}

      <View style={styles.head}>
        <Text style={[styles.subtitle, { color: t.text }]}>Ингредиенты</Text>
        <Stepper
          value={servings}
          onChange={(value) => {
            setServings(value);
            setAdded(null);
          }}
          label={
            Number.isInteger(servings) ? plural(servings, 'порция', 'порции', 'порций') : `${servings} порции`
          }
        />
      </View>
      {ingredients.map((item, index) => (
        <View key={index} style={[styles.ingredient, { borderColor: t.border }]}>
          <Text style={[styles.text, { color: t.text, flex: 1 }]}>{item.name}</Text>
          <Text style={[styles.text, styles.amount, { color: t.text }]}>{formatAmount(item.amount, item.unit)}</Text>
        </View>
      ))}

      <Text style={[styles.subtitle, { color: t.text, marginTop: 8 }]}>Приготовление</Text>
      {recipe.steps.map((step, index) => (
        <View key={index} style={styles.step}>
          <Text style={[styles.text, styles.stepNumber, { color: t.primary }]}>{index + 1}</Text>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.text, { color: t.text }]}>{step.text}</Text>
            {step.timer_minutes !== null && (
              <Text style={{ color: t.accent, fontSize: 14 }}>
                <Ionicons name="timer-outline" size={14} /> {step.timer_minutes} мин
              </Text>
            )}
          </View>
        </View>
      ))}

      <View style={styles.actions}>
        <Button grow title="Готовить" icon="play" onPress={cook} />
        <Button
          grow
          kind="soft"
          icon={added === servings ? 'checkmark' : 'cart-outline'}
          title={added === servings ? 'В списке' : 'В покупки'}
          disabled={added === servings}
          onPress={() => {
            addToShopping(ingredients);
            setAdded(servings);
          }}
        />
        {card && (
          <Button
            grow
            kind="soft"
            icon={saved ? 'bookmark' : 'bookmark-outline'}
            title={saved ? 'Сохранён' : 'Сохранить'}
            disabled={saved}
            onPress={() => saveRecipe(recipe)}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 18, gap: 8 },
  title: { fontSize: 22, fontWeight: '700' },
  subtitle: { fontSize: 17, fontWeight: '700' },
  text: { fontSize: 16, lineHeight: 23 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, gap: 8 },
  ingredient: { flexDirection: 'row', gap: 12, paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth },
  amount: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  step: { flexDirection: 'row', gap: 12, paddingVertical: 4 },
  stepNumber: { fontWeight: '700', minWidth: 18 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
});
