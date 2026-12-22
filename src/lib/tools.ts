import { z } from 'zod';

import {
  addToShopping,
  cancelTimer,
  recipesStore,
  settingsStore,
  shoppingStore,
  startTimer,
  timeLeft,
  timersStore,
} from './kitchen';
import { formatAmount } from './units';

const ingredient = z.object({
  name: z.string().describe('Название продукта, например «куриное филе»'),
  amount: z.number().nullable().describe('Количество числом; null, если «по вкусу»'),
  unit: z.string().describe('г, кг, мл, л, шт, ст. л., ч. л., зубчик и т. п.; для null — «по вкусу»'),
});

export const recipeSchema = z.object({
  title: z.string(),
  description: z.string().describe('Одно-два предложения о блюде'),
  servings: z.number().describe('На сколько порций указаны количества'),
  time_minutes: z.number().describe('Общее время приготовления в минутах'),
  calories_per_serving: z.number().nullable().describe('Примерная оценка ккал на порцию или null'),
  ingredients: z.array(ingredient),
  steps: z.array(
    z.object({
      text: z.string(),
      timer_minutes: z.number().nullable().describe('Минуты для таймера, если шаг требует ожидания, иначе null'),
    }),
  ),
});

type ToolResult = { text: string; isError?: boolean };

function tool<S extends z.ZodType>(definition: {
  description: string;
  schema: S;
  run: (input: z.infer<S>) => ToolResult | Promise<ToolResult>;
}) {
  return definition;
}

const TOOLS = {
  show_recipe: tool({
    description:
      'Показать рецепт карточкой с ингредиентами, шагами, пересчётом порций и кнопками «Сохранить», «В покупки», «Готовить». Используй всегда, когда даёшь полный рецепт или пересчитываешь его, вместо того чтобы писать рецепт текстом.',
    schema: recipeSchema,
    run: (recipe) =>
      recipe.servings > 0 && recipe.ingredients.length > 0 && recipe.steps.length > 0
        ? { text: 'Карточка показана пользователю. Не повторяй рецепт текстом.' }
        : { text: 'Нужны хотя бы одна порция, один ингредиент и один шаг.', isError: true },
  }),
  add_to_shopping_list: tool({
    description:
      'Добавить продукты в список покупок. Вызывай, когда пользователь просит составить или дополнить список. Одинаковые позиции складываются сами.',
    schema: z.object({ items: z.array(ingredient) }),
    run: ({ items }) => {
      addToShopping(items);
      return { text: `Добавлено. Список сейчас: ${JSON.stringify(shoppingSummary())}` };
    },
  }),
  remove_from_shopping_list: tool({
    description: 'Удалить позиции из списка покупок по точным названиям из kitchen_state.',
    schema: z.object({ names: z.array(z.string()) }),
    run: ({ names }) => {
      const wanted = new Set(names.map((n) => n.trim().toLowerCase()));
      const before = shoppingStore.get().length;
      shoppingStore.set((list) => list.filter((i) => !wanted.has(i.name.toLowerCase())));
      const removed = before - shoppingStore.get().length;
      return { text: `Удалено позиций: ${removed}`, isError: removed === 0 };
    },
  }),
  start_timer: tool({
    description: 'Запустить таймер на телефоне. Вызывай, когда пользователь просит засечь время.',
    schema: z.object({
      label: z.string().describe('Короткое название, например «Паста»'),
      seconds: z.number(),
    }),
    run: async ({ label, seconds }) => {
      if (!(seconds >= 1 && seconds <= 86_400)) {
        return { text: 'Таймер можно поставить на время от 1 секунды до 24 часов.', isError: true };
      }
      const { id, notified } = await startTimer(label, Math.round(seconds));
      return {
        text: notified
          ? `Таймер запущен, id ${id}.`
          : `Таймер запущен, id ${id}, но уведомления недоступны: сигнал будет, только пока приложение открыто. Предупреди об этом пользователя.`,
      };
    },
  }),
  cancel_timer: tool({
    description: 'Отменить таймер по id из kitchen_state или из ответа start_timer.',
    schema: z.object({ id: z.string() }),
    run: async ({ id }) =>
      (await cancelTimer(id))
        ? { text: 'Таймер отменён.' }
        : { text: 'Таймера с таким id нет.', isError: true },
  }),
  get_saved_recipe: tool({
    description: 'Получить полный текст сохранённого рецепта по названию из kitchen_state.',
    schema: z.object({ title: z.string() }),
    run: ({ title }) => {
      const recipe = recipesStore.get().find((r) => r.title.toLowerCase() === title.trim().toLowerCase());
      return recipe ? { text: JSON.stringify(recipe) } : { text: 'Такого рецепта нет.', isError: true };
    },
  }),
};

export type ToolName = keyof typeof TOOLS;

export type JsonSchema = {
  type?: string | string[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  anyOf?: JsonSchema[];
  [key: string]: unknown;
};

export type ToolDefinition = { name: string; description: string; schema: JsonSchema };

export function defineTool(name: string, description: string, schema: z.ZodType): ToolDefinition {
  const { $schema: _, ...rest } = z.toJSONSchema(schema);
  return { name, description, schema: rest as JsonSchema };
}

export const toolDefinitions = Object.entries(TOOLS).map(([name, { description, schema }]) =>
  defineTool(name, description, schema),
);

export async function runTool(name: string, input: unknown): Promise<ToolResult> {
  if (!Object.hasOwn(TOOLS, name)) return { text: `Неизвестный инструмент ${name}`, isError: true };
  const { schema, run } = TOOLS[name as ToolName];
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { text: `Неверные параметры: ${z.prettifyError(parsed.error)}`, isError: true };
  try {
    return await (run as (value: unknown) => ToolResult | Promise<ToolResult>)(parsed.data);
  } catch (error) {
    return { text: `Ошибка на устройстве: ${String(error)}`, isError: true };
  }
}

const shoppingSummary = () =>
  shoppingStore
    .get()
    .map((i) => ({ name: i.name, amount: formatAmount(i.amount, i.unit), bought: i.checked }));

/** Снимок кухни, который уходит вместе с каждым сообщением пользователя. */
export function kitchenState(): string {
  const { servings, allergies, preferences } = settingsStore.get();
  return JSON.stringify({
    now: new Date().toString(),
    default_servings: servings,
    allergies: allergies || 'не указаны',
    preferences: preferences || 'не указаны',
    shopping_list: shoppingSummary(),
    timers: timersStore.get().map((t) => ({
      id: t.id,
      label: t.label,
      seconds_left: Math.round(timeLeft(t) / 1000),
      paused: t.pausedMs !== null,
    })),
    saved_recipes: recipesStore.get().map((r) => r.title),
  });
}
