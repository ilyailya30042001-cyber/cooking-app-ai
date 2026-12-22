import { expect, test } from 'vitest';

import { formatAmount, formatClock, mergeShopping, plural, scaleIngredients } from '@/lib/units';

test('пересчёт порций', () => {
  const items = [
    { name: 'Рис', amount: 200, unit: 'г' },
    { name: 'Соль', amount: null, unit: 'по вкусу' },
  ];
  expect(scaleIngredients(items, 2, 5).map((i) => i.amount)).toEqual([500, null]);
});

test.each([
  [350, 'г', '350 г'],
  [1.2, 'кг', '1,2 кг'],
  [1500, 'мл', '1,5 л'],
  [333.3, 'г', '335 г'],
  [2.5, 'г', '2,5 г'],
  [1.5, 'шт', '1½ шт'],
  [0.05, 'ч. л.', '¼ ч. л.'],
  [null, 'по вкусу', 'по вкусу'],
])('формат %s %s', (amount, unit, expected) => {
  expect(formatAmount(amount, unit)).toBe(expected);
});

test('одинаковые покупки складываются с учётом единиц', () => {
  let n = 0;
  const id = () => String(++n);
  const list = mergeShopping([], [{ name: 'Мука', amount: 1, unit: 'кг' }], id);
  const next = mergeShopping(list, [{ name: 'мука', amount: 250, unit: 'г' }, { name: 'Мука', amount: 1, unit: 'шт' }], id);
  expect(next.map((i) => [i.amount, i.unit])).toEqual([[1250, 'г'], [1, 'шт']]);
  const bought = next.map((i) => ({ ...i, checked: true }));
  expect(mergeShopping(bought, [{ name: 'Мука', amount: 100, unit: 'г' }], id)).toHaveLength(3);
});

test('склонения и часы', () => {
  expect([1, 2, 5, 11, 12, 21, 22].map((n) => plural(n, 'порция', 'порции', 'порций').split(' ')[1])).toEqual([
    'порция', 'порции', 'порций', 'порций', 'порций', 'порция', 'порции',
  ]);
  expect(formatClock(61_000)).toBe('01:01');
  expect(formatClock(3_661_000)).toBe('1:01:01');
});
