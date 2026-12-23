import { PERSISTED_STATE_KEYS, pickPersistedState } from '../persistence/localState.js';
import {
  isValidDateString,
  normalizeAmount,
  normalizeCategoryName,
  normalizeColor,
  normalizeIdString,
  normalizeNote
} from '../utils/validate.js';
import { normalizeRecurrence } from '../utils/recurrence.js';

const BACKUP_FORMAT = 'coinbook-backup';
const BACKUP_VERSION = 1;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isId(value) {
  return !!value && normalizeIdString(value) === value;
}

function isValidCategory(category) {
  return (
    isRecord(category) &&
    isId(category.id) &&
    !!category.name &&
    normalizeCategoryName(category.name) === category.name &&
    normalizeColor(category.color, null) !== null &&
    typeof category.favorite === 'boolean' &&
    (category.archived === undefined || typeof category.archived === 'boolean') &&
    (category.customColor === undefined || typeof category.customColor === 'boolean') &&
    (category.customName === undefined || typeof category.customName === 'boolean')
  );
}

function isValidExpense(expense, categoryIds) {
  if (
    !isRecord(expense) ||
    !isId(expense.id) ||
    !isValidDateString(expense.date) ||
    typeof expense.amount !== 'number' ||
    normalizeAmount(expense.amount, null) !== expense.amount ||
    !categoryIds.has(expense.categoryId) ||
    !(typeof expense.note === 'string' && normalizeNote(expense.note) === expense.note)
  ) {
    return false;
  }
  if (expense.recurrence === undefined) return true;
  const recurrence = normalizeRecurrence(expense.recurrence);
  return recurrence !== null && Object.keys(recurrence).every((key) => recurrence[key] === expense.recurrence[key]);
}

function areValidSettings(state) {
  const { rates, numberFormat } = state;
  return (
    ['en', 'sr', 'ru'].includes(state.language) &&
    ['RSD', 'EUR', 'USD', 'RUB', 'CNY'].includes(state.currency) &&
    isRecord(rates) &&
    rates.RSD === 1 &&
    ['EUR', 'USD', 'RUB', 'CNY'].every(
      (code) =>
        typeof rates[code] === 'number' &&
        Number.isFinite(rates[code]) &&
        rates[code] > 0 &&
        Number.isFinite(1 / rates[code])
    ) &&
    isRecord(numberFormat) &&
    typeof numberFormat.thousands === 'boolean' &&
    [',', '.'].includes(numberFormat.thousandsChar) &&
    [0, 2].includes(numberFormat.decimals) &&
    [',', '.'].includes(numberFormat.decimalChar) &&
    ['date', 'category', 'none'].includes(state.listGrouping) &&
    ['day', 'week', 'month', 'year'].includes(state.period) &&
    ['dateSortDir', 'categorySortDir', 'ungroupedSortDir'].every((key) => ['asc', 'desc'].includes(state[key]))
  );
}

export function buildFullBackup(state) {
  const snapshot = pickPersistedState(state);
  const categoryIds = new Set(['other', ...snapshot.categories.map((category) => category.id)]);
  // Match local persistence for old entries that reference a missing category.
  snapshot.expenses = snapshot.expenses.map((expense) =>
    categoryIds.has(expense.categoryId) ? expense : { ...expense, categoryId: 'other' }
  );
  return JSON.stringify({ format: BACKUP_FORMAT, version: BACKUP_VERSION, state: snapshot }, null, 2);
}

export function parseFullBackup(text) {
  const backup = JSON.parse(text);
  if (
    !isRecord(backup) ||
    backup.format !== BACKUP_FORMAT ||
    backup.version !== BACKUP_VERSION ||
    !isRecord(backup.state)
  ) {
    throw new Error('Unsupported backup format');
  }
  const state = backup.state;
  if (
    !PERSISTED_STATE_KEYS.every((key) => Object.hasOwn(state, key)) ||
    !Array.isArray(state.categories) ||
    !state.categories.every(isValidCategory) ||
    !Array.isArray(state.expenses) ||
    !areValidSettings(state)
  ) {
    throw new Error('Invalid backup state');
  }

  const categoryIds = new Set(state.categories.map((category) => category.id));
  const expenseIds = new Set(state.expenses.map((expense) => expense?.id));
  if (categoryIds.size !== state.categories.length || expenseIds.size !== state.expenses.length) {
    throw new Error('Duplicate backup IDs');
  }
  // Older ledgers can use the implicit Other category even when no record exists.
  categoryIds.add('other');
  if (!state.expenses.every((expense) => isValidExpense(expense, categoryIds))) {
    throw new Error('Invalid backup expenses');
  }

  return pickPersistedState(state);
}
