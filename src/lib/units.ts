export type Ingredient = { name: string; amount: number | null; unit: string };

const BASE: Record<string, { unit: string; factor: number }> = {
  г: { unit: 'г', factor: 1 },
  гр: { unit: 'г', factor: 1 },
  грамм: { unit: 'г', factor: 1 },
  кг: { unit: 'г', factor: 1000 },
  мл: { unit: 'мл', factor: 1 },
  л: { unit: 'мл', factor: 1000 },
};

/** Приводит килограммы к граммам, а литры к миллилитрам, чтобы количества можно было складывать. */
export function toBase(amount: number | null, unit: string): { amount: number | null; unit: string } {
  const clean = unit.trim().toLowerCase();
  const base = BASE[clean.replace(/\.$/, '')];
  if (!base) return { amount, unit: clean };
  return { amount: amount === null ? null : amount * base.factor, unit: base.unit };
}

export function scaleIngredients(items: Ingredient[], from: number, to: number): Ingredient[] {
  const ratio = from > 0 ? to / from : 1;
  return items.map((i) => ({ ...i, amount: i.amount === null ? null : i.amount * ratio }));
}

const number = (value: number, digits: number) =>
  String(Number(value.toFixed(digits))).replace('.', ',');

/** «350 г», «1,2 кг», «1½ шт», «по вкусу». */
export function formatAmount(amount: number | null, unit: string): string {
  if (amount === null) return unit || 'по вкусу';
  const base = toBase(amount, unit);
  const value = base.amount ?? 0;
  if (base.unit === 'г' || base.unit === 'мл') {
    if (value >= 1000) return `${number(value / 1000, 2)} ${base.unit === 'г' ? 'кг' : 'л'}`;
    const rounded = value >= 100 ? Math.round(value / 5) * 5 : value >= 10 ? Math.round(value) : value;
    return `${number(rounded, 1)} ${base.unit}`;
  }
  const quarters = Math.max(1, Math.round(value * 4));
  const whole = Math.floor(quarters / 4);
  const fraction = ['', '¼', '½', '¾'][quarters % 4];
  return `${whole || ''}${fraction} ${base.unit}`.trim();
}

export type ShoppingItem = Ingredient & { id: string; checked: boolean };

/** Добавляет продукты в список; одинаковые некупленные позиции складываются. */
export function mergeShopping(
  list: ShoppingItem[],
  added: Ingredient[],
  makeId: () => string,
): ShoppingItem[] {
  const result = [...list];
  for (const item of added) {
    const name = item.name.trim();
    if (!name) continue;
    const { amount, unit } = toBase(item.amount, item.unit);
    const index = result.findIndex(
      (r) =>
        !r.checked &&
        r.name.toLowerCase() === name.toLowerCase() &&
        r.unit === unit &&
        (r.amount === null) === (amount === null),
    );
    if (index >= 0) {
      const existing = result[index];
      result[index] = {
        ...existing,
        amount: amount === null || existing.amount === null ? null : existing.amount + amount,
      };
    } else {
      result.push({ id: makeId(), name, amount, unit, checked: false });
    }
  }
  return result;
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** «1 порция», «2 порции», «5 порций». */
export function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  const word =
    mod10 === 1 && mod100 !== 11 ? one : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? few : many;
  return `${n} ${word}`;
}
