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
    expect(model.changePercent).toBeCloseTo((-40 / 130) * 100);
    expect(model.rows).toEqual([
      { category: categories[1], current: 0.5, previous: 1, change: -0.5, changePercent: -50 },
      { category: food, current: 0.4, previous: 0.3, change: 0.1, changePercent: (1 / 3) * 100 }
    ]);
  });

  it('filters each month, totals and comparison rows consistently', () => {
    const model = buildSpendingTrends(expenses, categories, '2026-03', 'food');
    expect(model.months.map((item) => item.amount)).toEqual([1, 0, 0, 0, 0.3, 0.4]);
    expect(model.change).toBe(0.1);
    expect(model.rows).toEqual([
      { category: food, current: 0.4, previous: 0.3, change: 0.1, changePercent: (1 / 3) * 100 }
    ]);
  });

  it('retains disappeared categories and shows empty ranges', () => {
    const model = buildSpendingTrends(expenses, categories, '2025-11');
    expect(model.rows).toEqual([{ category: food, current: 0, previous: 1, change: -1, changePercent: -100 }]);
    const empty = buildSpendingTrends([], categories, '2026-03');
    expect(empty.months.every((item) => item.amount === 0)).toBe(true);
    expect(empty.rows).toEqual([]);
    expect(empty.change).toBe(0);
    expect(empty.changePercent).toBeNull();
  });
  it('compares January through December with the preceding full calendar year', () => {
    const model = buildSpendingTrends(
      [
        ...expenses,
        { date: '2024-12-31', amount: 9999, categoryId: 'food' },
        { date: '2025-01-01', amount: 0.2, categoryId: 'other' },
        { date: '2025-12-31', amount: 2.5, categoryId: 'food' },
        { date: '2026-01-01', amount: 0.1, categoryId: 'food' },
        { date: '2026-12-31', amount: 1.25, categoryId: 'food' },
        { date: '2027-01-01', amount: 9999, categoryId: 'food' }
      ],
      categories,
      '2026-03',
      null,
      'year'
    );
    expect(model.current).toBe(103.55);
    expect(model.previous).toBe(1003.7);
    expect(model.change).toBe(-900.15);
    expect(model.changePercent).toBeCloseTo((-900.15 / 1003.7) * 100);
    expect(model.months).toHaveLength(12);
    expect(model.months[0]).toEqual({ month: '2026-01', amount: 0.1, previous: 0.2 });
    expect(model.months[11]).toEqual({ month: '2026-12', amount: 1.25, previous: 2.5 });
    expect(model.rows.map(({ category, current, previous }) => ({ id: category.id, current, previous }))).toEqual([
      { id: 'food', current: 102.05, previous: 1003.5 },
      { id: 'other', current: 1.5, previous: 0.2 }
    ]);
  });

  it('applies the category filter to both years and does not divide by zero', () => {
    const model = buildSpendingTrends(expenses, categories, '2026-08', 'other', 'year');
    expect(model.current).toBe(1.5);
    expect(model.previous).toBe(0);
    expect(model.changePercent).toBeNull();
    expect(model.months.filter((month) => month.amount > 0).map(({ month, amount }) => [month, amount])).toEqual([
      ['2026-02', 1],
      ['2026-03', 0.5]
    ]);
    expect(model.rows).toEqual([
      { category: categories[1], current: 1.5, previous: 0, change: 1.5, changePercent: null }
    ]);
  });
});
