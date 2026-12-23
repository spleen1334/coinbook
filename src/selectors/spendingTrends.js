import { toMinorUnits } from '../utils/money.js';

export function shiftTrendMonth(month, offset) {
  const [year, number] = month.split('-').map(Number);
  const index = year * 12 + number - 1 + offset;
  return String(Math.floor(index / 12)).padStart(4, '0') + '-' + String((index % 12) + 1).padStart(2, '0');
}

// Group only the six calendar months under review. Each entry contributes once,
// including archived-category entries and scheduled expenses dated in the range.
export function buildSpendingTrends(expenses, categories, month, categoryId = null) {
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const buckets = Array.from({ length: 6 }, (_, index) => ({
    month: shiftTrendMonth(month, index - 5),
    total: 0n,
    byCategory: new Map()
  }));
  const byMonth = new Map(buckets.map((bucket) => [bucket.month, bucket]));
  for (const expense of expenses) {
    const bucket = byMonth.get(expense.date.slice(0, 7));
    if (!bucket) continue;
    const id = categoryById.has(expense.categoryId) ? expense.categoryId : 'other';
    const amount = toMinorUnits(expense.amount);
    bucket.total += amount;
    bucket.byCategory.set(id, (bucket.byCategory.get(id) || 0n) + amount);
  }

  const amountIn = (bucket, id) => bucket.byCategory.get(id) || 0n;
  const numberAmount = (minorUnits) => Number(minorUnits) / 100;
  const monthlyAmount = (bucket) => (categoryId === null ? bucket.total : amountIn(bucket, categoryId));
  const previous = buckets[4];
  const current = buckets[5];
  const categoryIds = new Set([...previous.byCategory.keys(), ...current.byCategory.keys()]);
  const rows = [...categoryIds]
    .filter((id) => categoryId === null || id === categoryId)
    .map((id) => {
      const currentAmount = amountIn(current, id);
      const previousAmount = amountIn(previous, id);
      return {
        category: categoryById.get(id) || { id: 'other', name: 'Other', color: '#888' },
        current: numberAmount(currentAmount),
        previous: numberAmount(previousAmount),
        change: numberAmount(currentAmount - previousAmount)
      };
    })
    .sort((a, b) => b.current - a.current || b.previous - a.previous);
  return {
    months: buckets.map((bucket) => ({ month: bucket.month, amount: numberAmount(monthlyAmount(bucket)) })),
    current: numberAmount(monthlyAmount(current)),
    previous: numberAmount(monthlyAmount(previous)),
    change: numberAmount(monthlyAmount(current) - monthlyAmount(previous)),
    rows
  };
}
