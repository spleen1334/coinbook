import { fuzzyMatch } from '../utils/search.js';

const MAX_SUGGESTIONS = 12;

export function createNoteSuggestionSelector() {
  let previousExpenses;
  let index = [];
  let previousQuery;
  let suggestions = [];

  return (expenses, input) => {
    const query = input.trim().toLowerCase();
    if (!query) return [];
    if (expenses !== previousExpenses) {
      const seen = new Set();
      index = expenses
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((expense) => ({ note: (expense.note || '').trim() }))
        .map(({ note }) => ({ note, key: note.toLowerCase() }))
        .filter(({ key }) => {
          if (!key || seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      previousExpenses = expenses;
      previousQuery = undefined;
    }
    if (query !== previousQuery) {
      suggestions = [];
      for (const { note, key } of index) {
        if (fuzzyMatch(query, key)) suggestions.push(note);
        if (suggestions.length === MAX_SUGGESTIONS) break;
      }
      previousQuery = query;
    }
    return suggestions;
  };
}
