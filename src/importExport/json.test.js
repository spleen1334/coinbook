import { describe, it, expect } from 'vitest';
import { buildJsonExport, parseJsonImport } from './json.js';
import { hashCatColor } from '../utils/coin.js';

const categories = [
  { id: 'food', name: 'Food', color: '#8a5a3b' },
  { id: 'other', name: 'Other', color: '#888888' }
];

describe('buildJsonExport', () => {
  it('serializes categories and expenses as pretty JSON', () => {
    const json = buildJsonExport(categories, [{ id: 'e1', amount: 1, date: '2026-07-01', categoryId: 'food' }]);
    expect(JSON.parse(json)).toEqual({
      categories,
      expenses: [{ id: 'e1', amount: 1, date: '2026-07-01', categoryId: 'food' }]
    });
  });
});

describe('parseJsonImport', () => {
  it('parses valid expenses', () => {
    const text = JSON.stringify({ expenses: [{ amount: 42.5, date: '2026-07-01', category: 'Food', note: 'Coffee' }] });
    const { expenses } = parseJsonImport(text, categories);
    expect(expenses[0]).toMatchObject({ amount: 42.5, date: '2026-07-01', categoryId: 'food', note: 'Coffee' });
  });

  it('throws on malformed JSON', () => {
    expect(() => parseJsonImport('{not json', categories)).toThrow('importInvalidJson');
  });

  it('throws when expenses is missing or not an array', () => {
    expect(() => parseJsonImport('{}', categories)).toThrow('importMissingExpenses');
    expect(() => parseJsonImport('{"expenses":"nope"}', categories)).toThrow('importMissingExpenses');
  });

  it('rejects ambiguous source category IDs, including whitespace variants', () => {
    const text = JSON.stringify({
      categories: [
        { id: 'travel', name: 'Travel' },
        { id: 'travel ', name: 'Fuel' }
      ],
      expenses: [{ amount: 10, date: '2026-07-01', categoryId: 'travel' }]
    });
    expect(() => parseJsonImport(text, categories)).toThrow('importDuplicateCategoryId (row 2)');
  });

  it('still remaps a unique source category ID that collides with a local category', () => {
    const text = JSON.stringify({
      categories: [{ id: 'food', name: 'Travel' }],
      expenses: [{ amount: 10, date: '2026-07-01', categoryId: 'food' }]
    });
    const { categories: merged, expenses } = parseJsonImport(text, categories);
    expect(expenses[0].categoryId).toBe(merged.find((category) => category.name === 'Travel').id);
    expect(expenses[0].categoryId).not.toBe('food');
  });

  it('accepts canonical decimal strings and legacy exponent numbers', () => {
    const text = '{"expenses":[{"amount":" 12.345 ","date":"2024-02-29"},{"amount":1e2,"date":"2026-07-01"}]}';
    expect(parseJsonImport(text, categories).expenses.map((e) => e.amount)).toEqual([12.35, 100]);
  });

  it.each([undefined, null, true, [4], {}, '1abc', '1,25', '1e2', -5, 0, 0.004, 1e13].map((amount) => [amount]))(
    'rejects invalid amount %j',
    (amount) => {
      const text = JSON.stringify({ expenses: [{ amount, date: '2026-07-01' }] });
      expect(() => parseJsonImport(text, categories)).toThrow('importInvalidAmount (row 1)');
    }
  );

  it.each([undefined, 'garbage', '2026-02-29', 20260701])('rejects invalid date %j', (date) => {
    const text = JSON.stringify({ expenses: [{ amount: 1, date }] });
    expect(() => parseJsonImport(text, categories)).toThrow('importInvalidDate (row 1)');
  });

  it('resolves a categoryId of "__proto__" to the canonical "other" category without polluting Object', () => {
    const text = JSON.stringify({ expenses: [{ amount: 1, date: '2026-07-01', categoryId: '__proto__' }] });
    const { expenses } = parseJsonImport(text, categories);
    expect(expenses[0].categoryId).toBe('other');
    expect({}.polluted).toBeUndefined();
  });

  it.each([[null], [42], ['garbage'], [[]]])('rejects non-record expense %j', (entry) => {
    const text = JSON.stringify({ expenses: [{ amount: 1, date: '2026-07-01' }, entry] });
    expect(() => parseJsonImport(text, categories)).toThrow('importInvalidRecord (row 2)');
  });

  it('rejects a formula-like or unsafe imported category color', () => {
    const text = JSON.stringify({
      categories: [{ id: 'sketchy', name: 'Sketchy', color: 'javascript:alert(1)' }],
      expenses: []
    });
    const { categories: merged } = parseJsonImport(text, categories);
    expect(merged.find((c) => c.name === 'Sketchy').color).toBe(hashCatColor('Sketchy'));
  });

  it('preserves favorite through an export/import round trip', () => {
    const favCategories = [{ id: 'food', name: 'Food', color: '#8a5a3b', favorite: true }];
    const json = buildJsonExport(favCategories, []);
    const existing = [{ id: 'food', name: 'Food', favorite: false }];
    const { categories: merged } = parseJsonImport(json, existing);
    expect(merged.find((c) => c.name === 'Food').favorite).toBe(true);
    expect(existing[0].favorite).toBe(false);
  });

  it('preserves recurrence metadata while assigning imported series ids', () => {
    const text = JSON.stringify({
      expenses: [
        {
          amount: 10,
          date: '2026-01-01',
          categoryId: 'food',
          recurrence: { seriesId: 'r1', frequency: 'monthly', startDate: '2026-01-01', endDate: '2026-12-31' }
        },
        {
          amount: 10,
          date: '2026-02-01',
          categoryId: 'food',
          recurrence: { seriesId: 'r1', frequency: 'monthly', startDate: '2026-01-01', endDate: '2026-12-31' }
        }
      ]
    });
    const { expenses } = parseJsonImport(text, categories);
    expect(expenses[0].recurrence).toMatchObject({
      frequency: 'monthly',
      startDate: '2026-01-01',
      endDate: '2026-12-31'
    });
    expect(expenses[0].recurrence.seriesId).not.toBe('r1');
    expect(expenses[0].recurrence.seriesId).toBe(expenses[1].recurrence.seriesId);
  });
});
