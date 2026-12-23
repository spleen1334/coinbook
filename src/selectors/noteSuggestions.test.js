import { describe, expect, it } from 'vitest';
import { createNoteSuggestionSelector } from './noteSuggestions.js';

describe('note suggestion index', () => {
  it('deduplicates by normalized note, preserves newest spelling and caches matching queries', () => {
    const select = createNoteSuggestionSelector();
    const expenses = [
      { date: '2026-01-01', note: 'Coffee' },
      { date: '2026-03-01', note: 'COFFEE' },
      { date: '2026-02-01', note: 'Coffeemaker' },
      { date: '2026-04-01', note: 'Shopping' }
    ];
    const result = select(expenses, 'cof');
    expect(result).toEqual(['COFFEE', 'Coffeemaker']);
    expect(select(expenses, ' COF ')).toBe(result);
    expect(select([...expenses, { date: '2026-05-01', note: 'Coffee beans' }], 'cof')).toEqual([
      'Coffee beans',
      'COFFEE',
      'Coffeemaker'
    ]);
  });

  it('limits matching suggestions to twelve', () => {
    const select = createNoteSuggestionSelector();
    const expenses = Array.from({ length: 30 }, (_, index) => ({ date: '2026-01-01', note: `Coffee ${index}` }));
    expect(select(expenses, 'coffee')).toHaveLength(12);
  });
});
