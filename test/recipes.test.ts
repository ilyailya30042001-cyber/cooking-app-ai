import { beforeEach, expect, test, vi } from 'vitest';

vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('@/lib/storage', () => ({ storage: { get: () => null, set: () => {}, remove: () => {} } }));
vi.mock('@/lib/notify', () => ({ scheduleTimer: async () => null, cancelTimerNotification: async () => {} }));

import {
  cooksStore,
  productStatus,
  progressStore,
  rankRecipes,
  rateCook,
  removeBought,
  setBought,
  setServings,
  shopForRecipe,
  shoppingStore,
  toggleStep,
} from '@/lib/kitchen';
import { contrast, makeColors, PALETTES } from '@/lib/palette';

const soup = {
  title: 'Суп',
  description: '',
  servings: 2,
  time_minutes: 30,
  calories_per_serving: null,
  ingredients: [
    { name: 'Картофель', amount: 400, unit: 'г' },
    { name: 'Соль', amount: null, unit: 'по вкусу' },
  ],
  steps: [
    { text: 'Нарезать', timer_minutes: null },
    { text: 'Сварить', timer_minutes: 20 },
  ],
};
const status = (name: string) => productStatus(name, progressStore.get()['Суп'], shoppingStore.get());

beforeEach(() => {
  shoppingStore.set([]);
  progressStore.set({});
  cooksStore.set([]);
});

test('продукты: в список, куплено, убрано из списка — рецепт помнит', () => {
  shopForRecipe(soup, 'Соль');
  shopForRecipe(soup);
  shopForRecipe(soup);
  expect(shoppingStore.get().map((i) => [i.name, i.amount])).toEqual([
    ['Соль', null],
    ['Картофель', 400],
  ]);
  expect(status('Картофель')).toBe('listed');
  shoppingStore.set((l) => l.map((i) => ({ ...i, checked: i.name === 'Картофель' })));
  expect(status('Картофель')).toBe('bought');
  removeBought();
  expect(shoppingStore.get().map((i) => i.name)).toEqual(['Соль']);
  expect(status('Картофель')).toBe('bought');
  setBought(soup, 'Картофель', false);
  expect(status('Картофель')).toBe('none');
});

test('смена порций меняет количество в покупках', () => {
  shopForRecipe(soup);
  setServings(soup, 3);
  expect(shoppingStore.get()[0].amount).toBeCloseTo(600);
  setServings(soup, 1);
  expect(shoppingStore.get()[0].amount).toBeCloseTo(200);
  expect(shoppingStore.get()).toHaveLength(2);
});

test('шаги отмечаются, оценка сбрасывает отметки и попадает в рейтинг', () => {
  toggleStep(soup, 0);
  toggleStep(soup, 1);
  toggleStep(soup, 1);
  toggleStep(soup, 0, true);
  expect(progressStore.get()['Суп'].done).toEqual([0]);
  rateCook('Суп', 2, ' пересолено ');
  rateCook('Суп', 5, '');
  rateCook('Блины', 4, '');
  expect(progressStore.get()['Суп']).toBeUndefined();
  expect(rankRecipes(cooksStore.get()).map((r) => [r.title, r.average, r.count])).toEqual([
    ['Блины', 4, 1],
    ['Суп', 3.5, 2],
  ]);
  expect(cooksStore.get().at(-1)!.note).toBe('пересолено');
});

const themes = (['ios', 'android'] as const).flatMap((look) =>
  PALETTES.flatMap(({ id }) => [false, true].map((dark) => [look, id, dark] as const)),
);
test.each(themes)('палитра читается: %s, %s, тёмная %s', (look, id, dark) => {
  const c = makeColors(look, id, dark);
  const pairs = {
    text: [c.text, c.background],
    muted: [c.muted, c.background],
    mutedSurface: [c.muted, c.surface],
    button: [c.onPrimary, c.primary],
    soft: [c.ink, c.tint],
    ink: [c.ink, c.surface],
    inkBackground: [c.ink, c.background],
    accent: [c.accent, c.background],
    badge: [c.onAccent, c.accent],
    segment: [c.onThumb, c.thumb],
    segmentIdle: [c.text, look === 'android' ? c.tint : c.sunken],
  };
  for (const [name, [a, b]] of Object.entries(pairs))
    expect(contrast(a, b), `${name} ${a} ${b}`).toBeGreaterThanOrEqual(4.5);
});

test('розовая палитра: точные цвета кнопок и плиток', () => {
  for (const look of ['ios', 'android'] as const) {
    expect(makeColors(look, 'pink', false)).toMatchObject({ primary: '#FF91A4', tint: '#F4C2C2' });
    expect(makeColors(look, 'pink', true)).toMatchObject({ primary: '#FF91A4', ink: '#F4C2C2' });
  }
});
