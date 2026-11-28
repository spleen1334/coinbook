import { describe, expect, it } from 'vitest';
import { getDefaultRecurrenceEnd, generateRecurringDates } from './recurrence.js';

describe('getDefaultRecurrenceEnd', () => {
  it('uses the last day of the selected start year', () => {
    expect(getDefaultRecurrenceEnd('2026-09-20')).toBe('2026-12-31');
  });
});

describe('generateRecurringDates', () => {
  it('includes both weekly bounds', () => {
    expect(generateRecurringDates('2026-01-01', '2026-01-15', 'weekly')).toEqual([
      '2026-01-01',
      '2026-01-08',
      '2026-01-15'
    ]);
  });

  it('keeps the original monthly day when shorter months intervene', () => {
    expect(generateRecurringDates('2026-01-31', '2026-04-30', 'monthly')).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30'
    ]);
  });

  it('clamps leap day only in non-leap years', () => {
    expect(generateRecurringDates('2024-02-29', '2028-02-29', 'yearly')).toEqual([
      '2024-02-29',
      '2025-02-28',
      '2026-02-28',
      '2027-02-28',
      '2028-02-29'
    ]);
  });

  it('rejects an end date before the start date', () => {
    expect(() => generateRecurringDates('2026-02-01', '2026-01-31', 'monthly')).toThrow('end date');
  });

  it('accepts 520 occurrences through year 9999 and rejects 521', () => {
    const dates = generateRecurringDates('9480-01-01', '9999-12-31', 'yearly');
    expect(dates).toHaveLength(520);
    expect(dates.at(-1)).toBe('9999-01-01');
    expect(generateRecurringDates('9479-01-01', '9999-12-31', 'yearly')).toBeNull();
  });

  it('applies the cap to schedules starting before year 1000', () => {
    expect(generateRecurringDates('0100-01-01', '0619-01-01', 'yearly')).toHaveLength(520);
    expect(generateRecurringDates('0100-01-01', '0620-01-01', 'yearly')).toBeNull();
  });
});
