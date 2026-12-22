import { Platform } from 'react-native';

import { cancelTimerNotification, scheduleTimer } from './notify';
import { DEFAULT_MODELS, type ProviderId } from './providers/catalog';
import { createStore, newId } from './store';
import { mergeShopping, type Ingredient, type ShoppingItem } from './units';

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

export type Look = 'ios' | 'nothing';
export type Scheme = 'system' | 'light' | 'dark';

export type Settings = {
  look: Look;
  scheme: Scheme;
  provider: ProviderId;
  /** Выбранная модель для каждой нейросети. */
  models: Record<ProviderId, string>;
  servings: number;
  allergies: string;
  preferences: string;
};

export const settingsStore = createStore<Settings>('settings', {
  look: Platform.OS === 'ios' ? 'ios' : 'nothing',
  scheme: 'system',
  provider: 'anthropic',
  models: DEFAULT_MODELS,
  servings: 2,
  allergies: '',
  preferences: '',
});

// В версии 1.0 модель была одна и лежала в поле model: сохраняем прежний выбор.
const legacy = settingsStore.get() as Settings & { model?: string };
if (legacy.model) {
  const { model, ...rest } = legacy;
  settingsStore.set({ ...rest, models: { ...rest.models, anthropic: model } });
}
export const recipesStore = createStore<Recipe[]>('recipes', []);
export const shoppingStore = createStore<ShoppingItem[]>('shopping', []);
export const timersStore = createStore<Timer[]>('timers', []);

export const addToShopping = (items: Ingredient[]) =>
  shoppingStore.set((list) => mergeShopping(list, items, newId));

export function saveRecipe(data: RecipeData): Recipe {
  const existing = recipesStore.get().find((r) => r.title === data.title);
  const recipe: Recipe = { ...data, id: existing?.id ?? newId() };
  recipesStore.set((list) => [recipe, ...list.filter((r) => r.id !== recipe.id)]);
  return recipe;
}

export const deleteRecipe = (id: string) =>
  recipesStore.set((list) => list.filter((r) => r.id !== id));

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
  timersStore.set((list) => [...list, { id, label, endsAt, pausedMs: null, notificationId: null, totalMs: seconds * 1000 }]);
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
  timersStore.set((list) =>
    list.map((t) => (t.id === id ? { ...t, ...change(t), notificationId: null } : t)),
  );
  await cancelTimerNotification(timer.notificationId);
  await attachNotification(id);
}

export const togglePause = (id: string) =>
  changeTimer(id, (t) =>
    t.pausedMs === null
      ? { pausedMs: timeLeft(t) }
      : { pausedMs: null, endsAt: Date.now() + t.pausedMs },
  );

export const addMinute = (id: string) =>
  changeTimer(id, (t) =>
    t.pausedMs === null
      ? { endsAt: Math.max(Date.now(), t.endsAt) + 60_000, totalMs: (t.totalMs ?? 0) + 60_000 }
      : { pausedMs: t.pausedMs + 60_000, totalMs: (t.totalMs ?? 0) + 60_000 },
  );
