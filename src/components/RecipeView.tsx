import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import {
  cooksStore,
  productStatus,
  rankRecipes,
  type Recipe,
  type RecipeData,
  recipesStore,
  saveRecipe,
  setBought,
  setServings,
  shopForRecipe,
  shoppingStore,
  toggleStep,
  useProgress,
} from '@/lib/kitchen';
import { useTheme } from '@/lib/theme';
import { formatAmount, plural, scaleIngredients } from '@/lib/units';

import { Press } from './Press';
import { Scene } from './Scene';
import { Progress } from './dots';
import { Button, Stars, Stepper, Txt } from './ui';

export const recipeMeta = (r: RecipeData) =>
  [
    `${Math.round(r.time_minutes)} мин`,
    r.calories_per_serving !== null && `≈ ${Math.round(r.calories_per_serving)} ккал на порцию`,
  ]
    .filter(Boolean)
    .join(' · ');

const PRODUCT = {
  none: { icon: 'cart-outline', hint: 'Добавить в покупки' },
  listed: { icon: 'ellipse-outline', hint: 'В списке покупок. Отметить купленным' },
  bought: { icon: 'checkmark-circle', hint: 'Куплено. Снять отметку' },
} as const;

/** Рецепт с котиком, отметками шагов и продуктов: и карточка в чате, и отдельный экран. */
export function RecipeView({ recipe, card }: { recipe: RecipeData | Recipe; card?: boolean }) {
  const t = useTheme();
  const progress = useProgress(recipe);
  const shopping = shoppingStore.use();
  const saved = recipesStore.use().some((r) => r.title === recipe.title);
  const rated = rankRecipes(cooksStore.use().filter((c) => c.title === recipe.title))[0];
  const { servings, done } = progress;
  const ingredients = scaleIngredients(recipe.ingredients, recipe.servings, servings);
  const statuses = ingredients.map((i) => productStatus(i.name, progress, shopping));
  const missing = statuses.filter((s) => s === 'none').length;
  const bought = statuses.filter((s) => s === 'bought').length;
  const finished = done.length > 0 && done.length >= recipe.steps.length;

  // Эти экраны открываются по id, поэтому рецепт из чата сначала сохраняем.
  const open = (pathname: '/cook/[id]' | '/rate/[id]') => {
    const { id } = 'id' in recipe ? recipe : saveRecipe(recipe);
    router.push({ pathname, params: { id } });
  };

  return (
    <View style={[{ gap: 8 }, card && { backgroundColor: t.surface, borderRadius: t.radius, padding: 16 }]}>
      <Scene />
      <Txt kind="title" style={{ marginTop: 6 }}>
        {recipe.title}
      </Txt>
      <Txt kind="note" color={t.muted}>
        {recipeMeta(recipe)}
      </Txt>
      {rated && (
        <View style={styles.rated}>
          <Stars value={rated.average} />
          <Txt kind="note" color={t.muted}>
            {rated.average.toFixed(1).replace('.', ',')} · {plural(rated.count, 'готовка', 'готовки', 'готовок')}
          </Txt>
        </View>
      )}
      {!!recipe.description && <Txt>{recipe.description}</Txt>}

      <View style={styles.head}>
        <Txt kind="headline">Ингредиенты</Txt>
        <Stepper
          value={servings}
          onChange={(value) => setServings(recipe, value)}
          label={Number.isInteger(servings) ? plural(servings, 'порция', 'порции', 'порций') : `${servings} порции`}
        />
      </View>
      {ingredients.map((item, index) => {
        const status = statuses[index];
        const { icon, hint } = PRODUCT[status];
        return (
          <Press
            key={index}
            accessibilityRole="checkbox"
            haptic="select"
            accessibilityState={{ checked: status === 'bought' }}
            accessibilityLabel={`${item.name}, ${formatAmount(item.amount, item.unit)}`}
            accessibilityHint={hint}
            onPress={() =>
              status === 'none' ? shopForRecipe(recipe, item.name) : setBought(recipe, item.name, status === 'listed')
            }
            style={[styles.ingredient, { borderColor: t.border }]}
          >
            <Ionicons name={icon} size={22} color={status === 'none' ? t.muted : t.ink} />
            <Txt color={status === 'bought' ? t.muted : t.text} style={{ flex: 1 }}>
              {item.name}
            </Txt>
            <Txt style={[t.bold, { fontVariant: ['tabular-nums'] }]}>{formatAmount(item.amount, item.unit)}</Txt>
          </Press>
        );
      })}
      <Button
        kind="soft"
        icon={missing ? 'cart-outline' : 'checkmark'}
        title={
          missing
            ? 'В покупки'
            : bought === ingredients.length
              ? 'Всё куплено'
              : `Куплено ${bought} из ${ingredients.length}`
        }
        disabled={!missing}
        onPress={() => shopForRecipe(recipe)}
      />

      <View style={styles.head}>
        <Txt kind="headline">Приготовление</Txt>
        <Txt kind="note" color={t.muted}>
          {done.length} из {recipe.steps.length}
        </Txt>
      </View>
      <Progress
        value={recipe.steps.length ? done.length / recipe.steps.length : 0}
        color={t.look === 'nothing' ? t.text : t.primary}
      />
      {recipe.steps.map((step, index) => {
        const checked = done.includes(index);
        return (
          <Press
            key={index}
            accessibilityRole="checkbox"
            haptic="select"
            accessibilityState={{ checked }}
            accessibilityLabel={`Шаг ${index + 1}. ${step.text}`}
            onPress={() => toggleStep(recipe, index)}
            style={styles.step}
          >
            <View style={[styles.number, { borderColor: t.ink, backgroundColor: checked ? t.primary : 'transparent' }]}>
              {checked ? (
                <Ionicons name="checkmark" size={18} color={t.onPrimary} />
              ) : (
                <Txt kind="note" color={t.ink} style={t.bold}>
                  {index + 1}
                </Txt>
              )}
            </View>
            <View style={{ flex: 1, gap: 2, paddingTop: 3 }}>
              <Txt color={checked ? t.muted : t.text}>{step.text}</Txt>
              {step.timer_minutes !== null && (
                <View style={styles.time}>
                  <Ionicons name="timer-outline" size={15} color={t.accent} />
                  <Txt kind="note" color={t.accent}>
                    {step.timer_minutes} мин
                  </Txt>
                </View>
              )}
            </View>
          </Press>
        );
      })}

      <View style={styles.actions}>
        {finished ? (
          <Button grow title="Оценить блюдо" icon="star" onPress={() => open('/rate/[id]')} />
        ) : (
          <Button grow title={done.length ? 'Продолжить' : 'Готовить'} icon="play" onPress={() => open('/cook/[id]')} />
        )}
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
  rated: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  head: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    gap: 8,
  },
  ingredient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 46,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  step: { flexDirection: 'row', gap: 12, paddingVertical: 8 },
  number: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  time: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
});
