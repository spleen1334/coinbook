import { toMinorUnits } from '../utils/money.js';

export function shiftTrendMonth(month, offset) {
  const [year, number] = month.split('-').map(Number);
  const index = year * 12 + number - 1 + offset;
  return String(Math.floor(index / 12)).padStart(4, '0') + '-' + String((index % 12) + 1).padStart(2, '0');
}

function emptyBucket() {
  return { total: 0n, byCategory: new Map() };
}

function addAmount(bucket, id, amount) {
  bucket.total += amount;
  bucket.byCategory.set(id, (bucket.byCategory.get(id) || 0n) + amount);
}

function combineBuckets(buckets) {
  const result = emptyBucket();
  for (const bucket of buckets) {
    for (const [id, amount] of bucket.byCategory) addAmount(result, id, amount);
  }
  return result;
}

const amountIn = (bucket, id) => bucket.byCategory.get(id) || 0n;
const numberAmount = (minorUnits) => Number(minorUnits) / 100;

function comparison(current, previous) {
  return {
    current: numberAmount(current),
    previous: numberAmount(previous),
    change: numberAmount(current - previous),
    changePercent: previous > 0n ? (Number(current - previous) / Number(previous)) * 100 : null
  };
}

// Each dated entry contributes once, including scheduled expenses and archived
// categories. Year comparisons use complete calendar years (January–December).
export function buildSpendingTrends(expenses, categories, month, categoryId = null, mode = 'month') {
  const yearly = mode === 'year';
  const lastMonth = yearly ? month.slice(0, 4) + '-12' : month;
  const count = yearly ? 24 : 6;
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const buckets = Array.from({ length: count }, (_, index) => ({
    month: shiftTrendMonth(lastMonth, index - count + 1),
    ...emptyBucket()
  }));
  const byMonth = new Map(buckets.map((bucket) => [bucket.month, bucket]));
  for (const expense of expenses) {
    const bucket = byMonth.get(expense.date.slice(0, 7));
    if (!bucket) continue;
    const id = categoryById.has(expense.categoryId) ? expense.categoryId : 'other';
    addAmount(bucket, id, toMinorUnits(expense.amount));
  }

  const monthlyAmount = (bucket) => (categoryId === null ? bucket.total : amountIn(bucket, categoryId));
  const previous = yearly ? combineBuckets(buckets.slice(0, 12)) : buckets[4];
  const current = yearly ? combineBuckets(buckets.slice(12)) : buckets[5];
  const categoryIds = new Set([...previous.byCategory.keys(), ...current.byCategory.keys()]);
  const rows = [...categoryIds]
    .filter((id) => categoryId === null || id === categoryId)
    .map((id) => ({
      category: categoryById.get(id) || { id: 'other', name: 'Other', color: '#888' },
      ...comparison(amountIn(current, id), amountIn(previous, id))
    }))
    .sort((a, b) => b.current - a.current || b.previous - a.previous);

  const months = yearly
    ? buckets.slice(12).map((bucket, index) => ({
        month: bucket.month,
        amount: numberAmount(monthlyAmount(bucket)),
        previous: numberAmount(monthlyAmount(buckets[index]))
      }))
    : buckets.map((bucket) => ({ month: bucket.month, amount: numberAmount(monthlyAmount(bucket)) }));
  return { months, ...comparison(monthlyAmount(current), monthlyAmount(previous)), rows };
}
