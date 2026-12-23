import { CATEGORY_NAMES_BY_LANGUAGE, MONTHS_BY_LANGUAGE, MONTHS } from '../data/i18n.js';
import { formatShortDate } from '../utils/date.js';
import { sumExpenses } from '../utils/money.js';
import { fuzzyMatch } from '../utils/search.js';

export function categoryLabel(cat, language) {
  const names = CATEGORY_NAMES_BY_LANGUAGE[language] || CATEGORY_NAMES_BY_LANGUAGE.en;
  return Object.hasOwn(names, cat.id) && cat.customName !== true ? names[cat.id] : cat.name;
}

export function selectExpenseData(expenses, categories, language, query, start, end, categoryFilterId = null) {
  const catById = Object.create(null);
  categories.forEach((cat) => {
    catById[cat.id] = cat;
  });
  const normalizedQuery = (query || '').trim().toLowerCase();
  const filtered = expenses.filter((expense) => {
    if (categoryFilterId && expense.categoryId !== categoryFilterId) return false;
    if (!normalizedQuery) return expense.date >= start && expense.date <= end;
    const cat = catById[expense.categoryId] || { id: 'other', name: 'Other' };
    const hay = [
      expense.note,
      categoryLabel(cat, language),
      formatShortDate(expense.date, language, MONTHS_BY_LANGUAGE, MONTHS),
      expense.date,
      String(expense.amount)
    ]
      .join(' ')
      .toLowerCase();
    return fuzzyMatch(normalizedQuery, hay);
  });
  return { catById, filtered, total: sumExpenses(filtered) };
}

export function createExpenseDataSelector() {
  let previousArgs;
  let result;
  return (expenses, categories, language, query, start, end, categoryFilterId = null) => {
    const args = [expenses, categories, language, (query || '').trim().toLowerCase(), start, end, categoryFilterId];
    if (!previousArgs || args.some((arg, i) => arg !== previousArgs[i])) {
      result = selectExpenseData(...args);
      previousArgs = args;
    }
    return result;
  };
}
