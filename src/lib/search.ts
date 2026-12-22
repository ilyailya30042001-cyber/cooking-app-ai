import { z } from 'zod';

import { createProvider } from './ai';
import { streamingFetch } from './chat';
import { type RecipeData, settingsStore } from './kitchen';
import { PROVIDERS } from './providers/catalog';
import { ChatError } from './providers/types';
import { loadApiKey } from './secret';
import { defineTool, kitchenState, recipeSchema } from './tools';

const SYSTEM = `Ты подбираешь рецепты для приложения домашней готовки. Отвечай только вызовом инструмента, на языке запроса.
Используй проверенные, общеизвестные рецепты с реалистичными количествами и временем. Строго учитывай аллергии и по возможности вкусы из <kitchen_state>.`;

const optionsSchema = z.object({
  options: z.array(
    z.object({
      title: z.string().describe('Название блюда'),
      description: z.string().describe('Одна короткая фраза, чем этот вариант отличается'),
      time_minutes: z.number(),
    }),
  ),
});
export type RecipeOption = z.infer<typeof optionsSchema>['options'][number];

async function ask<S extends z.ZodType>(
  name: string,
  description: string,
  schema: S,
  text: string,
  signal: AbortSignal,
) {
  const { provider, models } = settingsStore.get();
  const key = await loadApiKey(provider);
  if (!key) throw new ChatError(`Добавьте ключ ${PROVIDERS[provider].name} в разделе «Профиль», чтобы искать рецепты.`);
  const client = createProvider(provider, key, streamingFetch);
  for (let attempt = 0; attempt < 2; attempt++) {
    const { calls } = await client.step({
      model: models[provider],
      system: SYSTEM,
      tools: [defineTool(name, description, schema)],
      messages: [{ role: 'user', content: `<kitchen_state>${kitchenState()}</kitchen_state>\n\n${text}` }],
      signal,
      onText: () => {},
      onActivity: () => {},
    });
    const parsed = schema.safeParse(calls[0]?.input);
    if (parsed.success) return parsed.data;
  }
  throw new ChatError('Не получилось найти рецепт. Попробуйте написать запрос иначе.');
}

/** Варианты по запросу: короткий список, чтобы ответ пришёл быстро. */
export async function searchRecipes(query: string, signal: AbortSignal): Promise<RecipeOption[]> {
  const { options } = await ask(
    'offer_recipes',
    'Показать найденные варианты',
    optionsSchema,
    `Найди рецепты по запросу: «${query}». Предложи до пяти разных вариантов, самый подходящий первым.`,
    signal,
  );
  if (!options.length) throw new ChatError('По этому запросу ничего не нашлось. Попробуйте написать иначе.');
  return options;
}

export async function loadRecipe(option: RecipeOption, signal: AbortSignal): Promise<RecipeData> {
  const { servings } = settingsStore.get();
  const recipe = await ask(
    'save_recipe',
    'Сохранить полный рецепт',
    recipeSchema,
    `Дай полный рецепт: «${option.title}» (${option.description}). Порций: ${servings}. Шаги подробные и по порядку: одно действие в шаге, с температурой, временем и признаком готовности.`,
    signal,
  );
  if (!recipe.ingredients.length || !recipe.steps.length)
    throw new ChatError('Рецепт пришёл неполным. Попробуйте ещё раз.');
  return { ...recipe, servings: recipe.servings > 0 ? recipe.servings : servings };
}
