import { describe, it, expect } from 'vitest';
import { buildCsvExport, parseCsvImport } from './csv.js';

const categories = [
  { id: 'food', name: 'Food', color: '#8a5a3b' },
  { id: 'other', name: 'Other', color: '#888888' }
];

describe('buildCsvExport', () => {
  it('produces a header row and one row per expense', () => {
    const expenses = [{ date: '2026-07-01', categoryId: 'food', amount: 4.5, note: 'Coffee' }];
    const csv = buildCsvExport(categories, expenses);
    expect(csv).toBe('date,category,amount,note\n2026-07-01,Food,4.50,Coffee');
  });

  it('escapes a formula-like note to prevent spreadsheet injection', () => {
    const expenses = [{ date: '2026-07-01', categoryId: 'food', amount: 1, note: '=SUM(A1:A9)' }];
    const csv = buildCsvExport(categories, expenses);
    expect(csv).toContain("'=SUM(A1:A9)");
  });

  it('round-trips memos with carriage returns, newlines, commas, and quotes', () => {
    const note = 'First\rSecond\r\nThird\n"Fourth, quoted"';
    const csv = buildCsvExport(categories, [{ date: '2026-07-01', categoryId: 'food', amount: 1, note }]);
    expect(parseCsvImport(csv, categories).expenses.map((expense) => expense.note)).toEqual([note]);
  });

  it('falls back to "Other" for an unknown categoryId', () => {
    const expenses = [{ date: '2026-07-01', categoryId: 'ghost', amount: 1, note: '' }];
    const csv = buildCsvExport(categories, expenses);
    expect(csv).toContain(',Other,');
  });
});

describe('parseCsvImport', () => {
  const header = 'date,category,amount,note';

  it('parses valid rows into expense records', () => {
    const text = `${header}\n2026-07-01,Food,42.50,Coffee`;
    const { expenses } = parseCsvImport(text, categories);
    expect(expenses).toHaveLength(1);
    expect(expenses[0]).toMatchObject({ amount: 42.5, date: '2026-07-01', categoryId: 'food', note: 'Coffee' });
  });

  it('throws when required headers are missing', () => {
    expect(() => parseCsvImport('a,b,c\n1,2,3', categories)).toThrow('importInvalidCsv');
  });

  it('throws on an empty file', () => {
    expect(() => parseCsvImport('', categories)).toThrow('importInvalidCsv');
  });

  it('reports malformed CSV quotes as a localizable import error', () => {
    const text = `${header}\r\n2026-07-01,Food,42.50,"unfinished\r\nnote`;
    expect(() => parseCsvImport(text, categories)).toThrow('importInvalidCsvQuotes (row 2)');
  });

  it.each(['', 'nope', '1abc', '0x20', '-2', '+2', '0', '0.004', '1e2', '"1,25"', '1000000000001'])(
    'rejects amount %j on logical row 3',
    (amount) => {
      const text = `${header}\n2026-07-01,Food,42.50,"first line\nsecond line"\n2026-07-02,Food,${amount},note`;
      expect(() => parseCsvImport(text, categories)).toThrow('importInvalidAmount (row 3)');
    }
  );

  it.each(['not-a-date', '2026-02-30', ''])('rejects invalid date %j', (date) => {
    const text = `${header}\n${date},Food,10,note`;
    expect(() => parseCsvImport(text, categories)).toThrow('importInvalidDate (row 2)');
  });

  it.each(['not a record', '""', '2026-07-01,Food,1,25,note'])('rejects malformed row %j', (row) => {
    expect(() => parseCsvImport(`${header}\n${row}`, categories)).toThrow('importInvalidRecord (row 2)');
  });

  it('does not silently drop an empty expense record', () => {
    expect(() => parseCsvImport(`${header}\n,,,`, categories)).toThrow('importInvalidAmount (row 2)');
  });

  it('creates a new category for an unrecognized category name', () => {
    const text = `${header}\n2026-07-01,Travel,10,note`;
    const { categories: merged, expenses } = parseCsvImport(text, categories);
    expect(merged.some((c) => c.name === 'Travel')).toBe(true);
    expect(expenses[0].categoryId).toBe(merged.find((c) => c.name === 'Travel').id);
  });

  it('falls back to the canonical "other" category when category cell is blank', () => {
    const text = `${header}\n2026-07-01,,10,note`;
    const { expenses } = parseCsvImport(text, categories);
    expect(expenses[0].categoryId).toBe('other');
  });

  it('leaves an existing favorited category untouched and adds new categories as non-favorite', () => {
    const favCategories = [{ id: 'food', name: 'Food', color: '#8a5a3b', favorite: true }];
    const text = `${header}\n2026-07-01,Food,10,note\n2026-07-02,Travel,5,note`;
    const { categories: merged } = parseCsvImport(text, favCategories);
    expect(merged.find((c) => c.name === 'Food').favorite).toBe(true);
    expect(merged.find((c) => c.name === 'Travel').favorite).toBe(false);
  });
});

it('uses the same normalized category name for merging and expense assignment', () => {
  const name = 'x'.repeat(101);
  const result = parseCsvImport(`date,category,amount,note\n2026-01-01,${name},10,`, []);
  expect(result.categories[0].name).toHaveLength(100);
  expect(result.expenses[0].categoryId).toBe(result.categories[0].id);
});
