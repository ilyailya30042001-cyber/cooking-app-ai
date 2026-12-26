import { Platform } from 'react-native';

import { cancelTimerNotification, scheduleTimer } from './notify';
import type { PaletteId } from './palette';
import { DEFAULT_MODELS, type ProviderId } from './providers/catalog';
import { createStore, newId } from './store';
import { mergeShopping, scaleIngredients, type Ingredient, type ShoppingItem } from './units';

export type RecipeData = {
  title: string;
  description: string;
  servings: number;
  time_minutes: number;
  calories_per_serving: number | null;
  ingredients: Ingredient[];
  steps: { text: string; timer_minutes: number | null }[];
};
export type Recipe = RecipeData & { id: string };

export type Timer = {
  id: string;
  label: string;
  endsAt: number;
  /** Сколько осталось, если таймер на паузе. */
  pausedMs: number | null;
  notificationId: string | null;
  /** Полная длительность для полосы прогресса; у таймеров из старых версий её нет. */
  totalMs?: number;
};

export type Look = 'ios' | 'android' | 'nothing';
export type Scheme = 'system' | 'light' | 'dark';

/** Своя картинка для рецептов: имя файла в папке приложения и отношение ширины к высоте. */
export type MyScene = { id: string; file: string; ratio: number };

export type Settings = {
  look: Look;
  palette: PaletteId;
  /** Отметка, что старый выбор Gemini уже переведён на быстрые модели. */
  fastGemini?: boolean;
  scheme: Scheme;
  provider: ProviderId;
  /** Выбранная модель для каждой нейросети. */
  models: Record<ProviderId, string>;
  servings: number;
  motion: boolean;
  haptics: boolean;
  /** Картинка над рецептами: готовая (pixel, cozy, palette) или id своей. */
  scene: string;
  scenes: MyScene[];
  allergies: string;
  preferences: string;
};

export const settingsStore = createStore<Settings>('settings', {
  look: Platform.OS === 'ios' ? 'ios' : 'android',
  palette: 'green',
  scheme: 'system',
  provider: 'anthropic',
  models: DEFAULT_MODELS,
  servings: 2,
  motion: true,
  haptics: true,
  scene: 'pixel',
  scenes: [],
  allergies: '',
  preferences: '',
});

// В версии 1.0 модель была одна и лежала в поле model: сохраняем прежний выбор.
const legacy = settingsStore.get() as Settings & { model?: string };
if (legacy.model) {
  const { model, ...rest } = legacy;
  settingsStore.set({ ...rest, models: { ...rest.models, anthropic: model } });
}
// У добавленных позже нейросетей в старых настройках нет модели.
settingsStore.set((s) => ({ ...s, models: { ...DEFAULT_MODELS, ...s.models } }));
// До 1.3 по умолчанию стояли старшие модели Gemini, а они отвечают минутами из-за перегрузки.
if (!settingsStore.get().fastGemini) {
  settingsStore.set((s) => ({ ...s, fastGemini: true, models: { ...s.models, gemini: DEFAULT_MODELS.gemini } }));
}

export const recipesStore = createStore<Recipe[]>('recipes', []);
export const shoppingStore = createStore<ShoppingItem[]>('shopping', []);
export const timersStore = createStore<Timer[]>('timers', []);

export const addToShopping = (items: Ingredient[]) => shoppingStore.set((list) => mergeShopping(list, items, newId));

export function saveRecipe(data: RecipeData): Recipe {
  const existing = recipesStore.get().find((r) => r.title === data.title);
  const recipe: Recipe = { ...data, id: existing?.id ?? newId() };
  recipesStore.set((list) => [recipe, ...list.filter((r) => r.id !== recipe.id)]);
  return recipe;
}

/** Где человек остановился в рецепте. Ключ — название: у сохранённых рецептов оно уникально. */
export type RecipeProgress = {
  servings: number;
  /** Номера выполненных шагов. */
  done: number[];
  /** Продукты, отправленные в список покупок из этого рецепта. */
  added: string[];
  /** Купленные продукты, которые уже убрали из списка. */
  bought: string[];
};
export const progressStore = createStore<Record<string, RecipeProgress>>('progress', {});

const freshProgress = (recipe: RecipeData): RecipeProgress => ({
  servings: recipe.servings,
  done: [],
  added: [],
  bought: [],
});

export const useProgress = (recipe: RecipeData) => progressStore.use()[recipe.title] ?? freshProgress(recipe);

function changeProgress(recipe: RecipeData, change: (progress: RecipeProgress) => Partial<RecipeProgress>) {
  progressStore.set((all) => {
    const current = all[recipe.title] ?? freshProgress(recipe);
    return { ...all, [recipe.title]: { ...current, ...change(current) } };
  });
}

export const toggleStep = (recipe: RecipeData, step: number, done?: boolean) =>
  changeProgress(recipe, (p) => {
    const rest = p.done.filter((s) => s !== step);
    return { done: (done ?? !p.done.includes(step)) ? [...rest, step] : rest };
  });

export const clearProgress = (title: string) => progressStore.set(({ [title]: _, ...rest }) => rest);

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export type ProductStatus = 'none' | 'listed' | 'bought';

export function productStatus(name: string, progress: RecipeProgress, list: ShoppingItem[]): ProductStatus {
  if (progress.bought.some((n) => same(n, name))) return 'bought';
  if (!progress.added.some((n) => same(n, name))) return 'none';
  const items = list.filter((i) => same(i.name, name));
  if (!items.length) return 'none';
  return items.every((i) => i.checked) ? 'bought' : 'listed';
}

/** Добавляет в покупки то, чего из этого рецепта там ещё нет. */
export function shopForRecipe(recipe: RecipeData, only?: string) {
  const progress = progressStore.get()[recipe.title] ?? freshProgress(recipe);
  const missing = scaleIngredients(recipe.ingredients, recipe.servings, progress.servings).filter(
    (i) =>
      (only === undefined || same(i.name, only)) && productStatus(i.name, progress, shoppingStore.get()) === 'none',
  );
  addToShopping(missing);
  changeProgress(recipe, (p) => ({ added: [...new Set([...p.added, ...missing.map((i) => i.name)])] }));
}

/** Отметка «куплено» прямо в рецепте; список покупок меняется вместе с ней. */
export function setBought(recipe: RecipeData, name: string, bought: boolean) {
  shoppingStore.set((list) => list.map((i) => (same(i.name, name) ? { ...i, checked: bought } : i)));
  if (!bought) changeProgress(recipe, (p) => ({ bought: p.bought.filter((n) => !same(n, name)) }));
}

/** Убирает купленное из списка, но рецепты помнят, что эти продукты уже есть. */
export function removeBought() {
  const names = shoppingStore
    .get()
    .filter((i) => i.checked)
    .map((i) => i.name);
  progressStore.set((all) =>
    Object.fromEntries(
      Object.entries(all).map(([title, p]) => [
        title,
        { ...p, bought: [...new Set([...p.bought, ...p.added.filter((a) => names.some((n) => same(n, a)))])] },
      ]),
    ),
  );
  shoppingStore.set((list) => list.filter((i) => !i.checked));
}

/** Меняет порции; количества, уже отправленные в покупки, подстраиваются. */
export function setServings(recipe: RecipeData, servings: number) {
  const before = progressStore.get()[recipe.title] ?? freshProgress(recipe);
  const difference = scaleIngredients(recipe.ingredients, recipe.servings, servings - before.servings).filter(
    (i) => i.amount !== null && productStatus(i.name, before, shoppingStore.get()) === 'listed',
  );
  if (difference.length) {
    shoppingStore.set((list) =>
      mergeShopping(list, difference, newId).filter((i) => i.amount === null || i.amount > 0),
    );
  }
  changeProgress(recipe, () => ({ servings }));
}

/** Одна готовка с оценкой. Записи остаются, даже если рецепт удалён. */
export type Cook = { id: string; title: string; score: number; note: string; at: number };
export const cooksStore = createStore<Cook[]>('cooks', []);

export const SCORES = ['Ужасно', 'Не очень', 'Нормально', 'Хорошо', 'Отлично'];

export function rateCook(title: string, score: number, note: string) {
  cooksStore.set((list) => [{ id: newId(), title, score, note: note.trim(), at: Date.now() }, ...list]);
  clearProgress(title);
}

export type Rated = { title: string; average: number; count: number; last: Cook };

/** Рейтинг: сначала лучшие, при равенстве — те, что готовили чаще. */
export function rankRecipes(cooks: Cook[]): Rated[] {
  const groups = new Map<string, Cook[]>();
  for (const cook of cooks) groups.set(cook.title, [...(groups.get(cook.title) ?? []), cook]);
  return [...groups]
    .map(([title, list]) => ({
      title,
      count: list.length,
      average: list.reduce((sum, c) => sum + c.score, 0) / list.length,
      last: list.reduce((a, b) => (b.at > a.at ? b : a)),
    }))
    .sort((a, b) => b.average - a.average || b.count - a.count || b.last.at - a.last.at);
}

export const deleteRecipe = (id: string) => recipesStore.set((list) => list.filter((r) => r.id !== id));

export const timeLeft = (timer: Timer) => timer.pausedMs ?? Math.max(0, timer.endsAt - Date.now());

/** Ставит уведомление; если таймер за это время удалили или изменили, отменяет его. */
async function attachNotification(id: string): Promise<boolean> {
  const timer = timersStore.get().find((t) => t.id === id);
  if (!timer || timer.pausedMs !== null) return false;
  const notificationId = await scheduleTimer(timer.label, timer.endsAt);
  const current = timersStore.get().find((t) => t.id === id);
  if (!current || current.endsAt !== timer.endsAt || current.pausedMs !== null) {
    await cancelTimerNotification(notificationId);
    return false;
  }
  timersStore.set((list) => list.map((t) => (t.id === id ? { ...t, notificationId } : t)));
  return notificationId !== null;
}

export async function startTimer(label: string, seconds: number) {
  const id = newId();
  const endsAt = Date.now() + seconds * 1000;
  timersStore.set((list) => [
    ...list,
    { id, label, endsAt, pausedMs: null, notificationId: null, totalMs: seconds * 1000 },
  ]);
  return { id, notified: await attachNotification(id) };
}

export async function cancelTimer(id: string): Promise<boolean> {
  const timer = timersStore.get().find((t) => t.id === id);
  if (!timer) return false;
  timersStore.set((list) => list.filter((t) => t.id !== id));
  await cancelTimerNotification(timer.notificationId);
  return true;
}

async function changeTimer(id: string, change: (timer: Timer) => Partial<Timer>) {
  const timer = timersStore.get().find((t) => t.id === id);
  if (!timer) return;
  timersStore.set((list) => list.map((t) => (t.id === id ? { ...t, ...change(t), notificationId: null } : t)));
  await cancelTimerNotification(timer.notificationId);
  await attachNotification(id);
}

export const togglePause = (id: string) =>
  changeTimer(id, (t) =>
    t.pausedMs === null ? { pausedMs: timeLeft(t) } : { pausedMs: null, endsAt: Date.now() + t.pausedMs },
  );

export const addMinute = (id: string) =>
  changeTimer(id, (t) =>
    t.pausedMs === null
      ? { endsAt: Math.max(Date.now(), t.endsAt) + 60_000, totalMs: (t.totalMs ?? 0) + 60_000 }
      : { pausedMs: t.pausedMs + 60_000, totalMs: (t.totalMs ?? 0) + 60_000 },
  );
