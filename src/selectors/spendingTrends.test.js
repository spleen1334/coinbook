import { describe, expect, it } from 'vitest';
import { buildSpendingTrends, shiftTrendMonth } from './spendingTrends.js';

const food = { id: 'food', name: 'Groceries', customName: true, archived: true, color: '#236a57' };
const categories = [food, { id: 'other', name: 'Other', color: '#777' }];
const expenses = [
  { date: '2025-09-30', amount: 1000, categoryId: 'food' },
  { date: '2025-10-01', amount: 1, categoryId: 'food' },
  { date: '2026-02-28', amount: 0.1, categoryId: 'food' },
  { date: '2026-02-28', amount: 0.2, categoryId: 'food' },
  { date: '2026-02-28', amount: 1, categoryId: 'other' },
  { date: '2026-03-31', amount: 0.4, categoryId: 'food', recurrence: { seriesId: 'a' } },
  { date: '2026-03-31', amount: 0.5, categoryId: 'missing' },
  { date: '2026-04-01', amount: 100, categoryId: 'food' }
];

describe('spending trends', () => {
  it('crosses year boundaries and includes whole calendar months, even archived categories and scheduled dates', () => {
    expect(shiftTrendMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftTrendMonth('2025-12', 1)).toBe('2026-01');
    const model = buildSpendingTrends(expenses, categories, '2026-03');
    expect(model.months).toEqual([
      { month: '2025-10', amount: 1 },
      { month: '2025-11', amount: 0 },
      { month: '2025-12', amount: 0 },
      { month: '2026-01', amount: 0 },
      { month: '2026-02', amount: 1.3 },
      { month: '2026-03', amount: 0.9 }
    ]);
    expect(model.current).toBe(0.9);
    expect(model.previous).toBe(1.3);
    expect(model.change).toBe(-0.4);
    expect(model.rows).toEqual([
      { category: categories[1], current: 0.5, previous: 1, change: -0.5 },
      { category: food, current: 0.4, previous: 0.3, change: 0.1 }
    ]);
  });

  it('filters each month, totals and comparison rows consistently', () => {
    const model = buildSpendingTrends(expenses, categories, '2026-03', 'food');
    expect(model.months.map((item) => item.amount)).toEqual([1, 0, 0, 0, 0.3, 0.4]);
    expect(model.change).toBe(0.1);
    expect(model.rows).toEqual([{ category: food, current: 0.4, previous: 0.3, change: 0.1 }]);
  });

  it('retains disappeared categories and shows empty ranges', () => {
    const model = buildSpendingTrends(expenses, categories, '2025-11');
    expect(model.rows).toEqual([{ category: food, current: 0, previous: 1, change: -1 }]);
    const empty = buildSpendingTrends([], categories, '2026-03');
    expect(empty.months.every((item) => item.amount === 0)).toBe(true);
    expect(empty.rows).toEqual([]);
    expect(empty.change).toBe(0);
  });
});
