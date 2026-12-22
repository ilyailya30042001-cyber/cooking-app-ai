import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { addToShopping, type Recipe, type RecipeData, recipesStore, saveRecipe } from '@/lib/kitchen';
import { useTheme } from '@/lib/theme';
import { formatAmount, plural, scaleIngredients } from '@/lib/units';

import { Button, Stepper, Txt } from './ui';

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
    <View style={[{ gap: 8 }, card && { backgroundColor: t.surface, borderRadius: t.radius, padding: 18 }]}>
      <Txt kind="title">{recipe.title}</Txt>
      <Txt kind="note" color={t.muted}>
        {recipeMeta(recipe)}
      </Txt>
      {!!recipe.description && <Txt>{recipe.description}</Txt>}

      <View style={styles.head}>
        <Txt kind="headline">Ингредиенты</Txt>
        <Stepper
          value={servings}
          onChange={(value) => {
            setServings(value);
            setAdded(null);
          }}
          label={Number.isInteger(servings) ? plural(servings, 'порция', 'порции', 'порций') : `${servings} порции`}
        />
      </View>
      {ingredients.map((item, index) => (
        <View key={index} style={[styles.ingredient, { borderColor: t.border }]}>
          <Txt style={{ flex: 1 }}>{item.name}</Txt>
          <Txt style={[t.bold, { fontVariant: ['tabular-nums'] }]}>{formatAmount(item.amount, item.unit)}</Txt>
        </View>
      ))}

      <Txt kind="headline" style={{ marginTop: 10 }}>
        Приготовление
      </Txt>
      {recipe.steps.map((step, index) => (
        <View key={index} style={styles.step}>
          <Txt
            kind={t.look === 'ios' ? 'headline' : 'title'}
            color={t.look === 'ios' ? t.primary : t.accent}
            style={{ minWidth: 20 }}
          >
            {index + 1}
          </Txt>
          <View style={{ flex: 1, gap: 2, paddingTop: t.look === 'ios' ? 0 : 5 }}>
            <Txt>{step.text}</Txt>
            {step.timer_minutes !== null && (
              <View style={styles.time}>
                <Ionicons name="timer-outline" size={15} color={t.accent} />
                <Txt kind="note" color={t.accent}>
                  {step.timer_minutes} мин
                </Txt>
              </View>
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
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, gap: 8 },
  ingredient: { flexDirection: 'row', gap: 12, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  step: { flexDirection: 'row', gap: 12, paddingVertical: 4 },
  time: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
});
