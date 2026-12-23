import { describe, expect, it } from 'vitest';
import { DEFAULT_RATES, PERSISTED_STATE_KEYS } from '../persistence/localState.js';
import { buildFullBackup, parseFullBackup } from './backup.js';

const state = {
  categories: [
    { id: 'custom_1', name: 'Books', color: '#123456', favorite: true, archived: true },
    { id: 'food', name: 'Food', color: 'hsl(23, 42%, 38%)', favorite: false }
  ],
  expenses: [
    {
      id: 'entry_1',
      categoryId: 'custom_1',
      date: '2026-12-23',
      amount: 12.34,
      note: 'A book',
      recurrence: { seriesId: 'series_1', frequency: 'monthly', startDate: '2026-12-23', endDate: '2027-01-23' }
    }
  ],
  language: 'sr',
  currency: 'EUR',
  rates: { ...DEFAULT_RATES, EUR: 1 / 118.12345 },
  numberFormat: { thousands: true, thousandsChar: '.', decimals: 2, decimalChar: ',' },
  listGrouping: 'category',
  period: 'week',
  dateSortDir: 'asc',
  categorySortDir: 'asc',
  ungroupedSortDir: 'desc'
};

describe('full backup', () => {
  it('round trips all persisted fields exactly, including archived categories and recurrence', () => {
    const backup = buildFullBackup({ ...state, persistenceSession: {}, rateInputs: {}, screen: 'settings' });
    expect(Object.keys(JSON.parse(backup).state)).toEqual(PERSISTED_STATE_KEYS);
    expect(parseFullBackup(backup)).toEqual(state);
  });

  it('can recover an empty ledger', () => {
    const empty = { ...state, expenses: [], categories: [] };
    expect(parseFullBackup(buildFullBackup(empty))).toEqual(empty);
  });

  it('preserves expenses with a missing category using the implicit Other category', () => {
    const orphaned = { ...state, categories: [] };
    expect(parseFullBackup(buildFullBackup(orphaned)).expenses[0]).toEqual({
      ...state.expenses[0],
      categoryId: 'other'
    });
  });

  it('rejects invalid or incompatible formats', () => {
    expect(() => parseFullBackup('invalid JSON')).toThrow();
    expect(() => parseFullBackup(JSON.stringify({ categories: state.categories, expenses: state.expenses }))).toThrow();
    const backup = JSON.parse(buildFullBackup(state));
    backup.version = 2;
    expect(() => parseFullBackup(JSON.stringify(backup))).toThrow();
  });

  it.each([
    (s) => delete s.currency,
    (s) => {
      s.language = 'de';
    },
    (s) => {
      s.rates.USD = 0;
    },
    (s) => {
      s.numberFormat.decimals = 1;
    },
    (s) => {
      s.dateSortDir = 'invalid';
    },
    (s) => {
      s.categories.push(s.categories[0]);
    },
    (s) => {
      s.categories[0].color = 'url(https://example.com)';
    },
    (s) => {
      s.categories[0].archived = 'true';
    },
    (s) => {
      s.expenses.push(s.expenses[0]);
    },
    (s) => {
      s.expenses[0].categoryId = 'unknown';
    },
    (s) => {
      s.expenses[0].date = '2026-02-30';
    },
    (s) => {
      s.expenses[0].amount = 0;
    },
    (s) => {
      s.expenses[0].recurrence.frequency = 'daily';
    }
  ])('rejects a malformed backup without returning a partial state', (mutate) => {
    const backup = JSON.parse(buildFullBackup(state));
    mutate(backup.state);
    expect(() => parseFullBackup(JSON.stringify(backup))).toThrow();
  });
});
