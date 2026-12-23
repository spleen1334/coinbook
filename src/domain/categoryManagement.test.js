import { describe, expect, it } from 'vitest';
import {
  canUseCategory,
  defaultCategoryId,
  editCategory,
  mergeCategories,
  setCategoryArchived
} from './categoryManagement.js';
import { categoryLabel } from '../selectors/expenseData.js';
import { normalizePersistedState } from '../persistence/localState.js';
import { parseJsonImport } from '../importExport/json.js';

const categories = [
  { id: 'food', name: 'Food', color: '#123456', favorite: true },
  { id: 'other', name: 'Other', color: '#123456', favorite: false },
  { id: 'travel', name: 'Travel', color: '#123456', favorite: false, archived: true }
];
const expenses = [
  {
    id: '1',
    categoryId: 'food',
    amount: 1,
    date: '2026-01-01',
    note: '',
    recurrence: { seriesId: 's', frequency: 'monthly', startDate: '2026-01-01', endDate: '2026-03-01' }
  },
  { id: '2', categoryId: 'other', amount: 2, date: '2026-01-02', note: '' }
];
const state = {
  categories,
  expenses,
  language: 'sr',
  categoryFilterId: 'food',
  addCategoryId: 'food',
  deletedEntry: { entry: { ...expenses[0], id: 'deleted' }, index: 0 }
};

describe('category management', () => {
  it('renames translated built-ins and keeps explicit colors, including the legacy fallback hex', () => {
    expect(editCategory(state, 'food', 'Travel', '#123456')).toEqual({ error: 'categoryNameDuplicate' });
    expect(editCategory(state, 'food', 'Остало', '#123456')).toEqual({ error: 'categoryNameDuplicate' });
    expect(editCategory(state, 'food', '', '#123456')).toEqual({ error: 'categoryNameInvalid' });
    const update = editCategory(state, 'food', 'Groceries', '#8a7355');
    const restored = normalizePersistedState({ ...state, ...update });
    expect(restored.categories[0]).toEqual({
      id: 'food',
      name: 'Groceries',
      color: '#8a7355',
      favorite: true,
      customName: true,
      customColor: true
    });
    for (const language of ['en', 'sr', 'ru'])
      expect(categoryLabel(restored.categories[0], language)).toBe('Groceries');
    expect(restored.expenses).toEqual(expenses);
    const json = JSON.stringify({ categories: restored.categories, expenses: restored.expenses });
    expect(parseJsonImport(json, []).categories).toEqual(restored.categories);
  });

  it('archives without modifying history, leaves archived records editable and restores active selection', () => {
    const archived = { ...state, ...setCategoryArchived(state, 'food', true) };
    expect(defaultCategoryId(archived.categories, 'food')).toBe('other');
    expect(canUseCategory(archived)).toBe(false);
    expect(canUseCategory({ ...archived, editingId: '1' })).toBe(true);
    expect(normalizePersistedState(archived).categories[0].archived).toBe(true);
    const unarchived = setCategoryArchived(archived, 'food', false);
    expect(unarchived.categories[0].archived).toBeUndefined();
    expect(defaultCategoryId(unarchived.categories)).toBe('food');
    expect(defaultCategoryId([])).toBeNull();
    expect(defaultCategoryId([{ id: 'food', archived: true }])).toBeNull();
    expect(canUseCategory({ ...state, categories: [], addCategoryId: 'other', editingId: '2' })).toBe(true);
  });

  it('merges all current and pending undo entries, preserves recurrence and favorites and remaps filters', () => {
    const update = mergeCategories(state, 'food', 'other');
    expect(update.categories.map((item) => item.id)).toEqual(['other', 'travel']);
    expect(update.categories[0].favorite).toBe(true);
    expect(update.expenses).toEqual([{ ...expenses[0], categoryId: 'other' }, expenses[1]]);
    expect(update.deletedEntry.entry).toEqual({ ...state.deletedEntry.entry, categoryId: 'other' });
    expect(update.categoryFilterId).toBe('other');
    expect(update.addCategoryId).toBe('other');
    expect(mergeCategories(state, 'other', 'food')).toEqual({ error: 'categoryMergeInvalid' });
    expect(mergeCategories(state, 'food', 'food')).toEqual({ error: 'categoryMergeInvalid' });
  });

  it('preserves local archival status on name-based JSON imports', () => {
    const json = JSON.stringify({
      categories: categories.map((category) => ({ ...category, archived: true })),
      expenses
    });
    expect(parseJsonImport(json, categories).categories).toEqual(categories);
  });
});
