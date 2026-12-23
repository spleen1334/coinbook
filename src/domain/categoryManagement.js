import { CATEGORY_NAMES_BY_LANGUAGE } from '../data/i18n.js';
import { categoryLabel } from '../selectors/expenseData.js';
import { normalizeCategoryName, MAX_CATEGORY_NAME_LENGTH } from '../utils/validate.js';

export function findCategoryByName(categories, name, language, excludedId) {
  const key = normalizeCategoryName(name).toLowerCase();
  return categories.find(
    (category) =>
      category.id !== excludedId &&
      (category.name.toLowerCase() === key || categoryLabel(category, language).toLowerCase() === key)
  );
}

export function defaultCategoryId(categories, preferredId) {
  const active = categories.filter((category) => !category.archived);
  return (
    active.find((category) => category.id === preferredId)?.id ||
    active.find((category) => category.id === 'food')?.id ||
    active[0]?.id ||
    null
  );
}

export function canUseCategory(state) {
  if (!state.addCategoryId) return false;
  const originalExpense = state.expenses.find((expense) => expense.id === state.editingId);
  return (
    originalExpense?.categoryId === state.addCategoryId ||
    state.categories.some((category) => category.id === state.addCategoryId && !category.archived)
  );
}

export function editCategory(state, id, rawName, color) {
  const category = state.categories.find((item) => item.id === id);
  if (!category) return { error: 'categoryUnavailable' };
  const name = normalizeCategoryName(rawName);
  if (!name || rawName.trim().length > MAX_CATEGORY_NAME_LENGTH) return { error: 'categoryNameInvalid' };
  if (name !== category.name && findCategoryByName(state.categories, name, state.language, id)) {
    return { error: 'categoryNameDuplicate' };
  }
  if (!/^#[0-9a-f]{6}$/i.test(color)) return { error: 'categoryColorInvalid' };
  return {
    categories: state.categories.map((item) => {
      if (item.id !== id) return item;
      const updated = { ...item, name, color, customColor: true };
      if (name !== item.name && Object.hasOwn(CATEGORY_NAMES_BY_LANGUAGE.en, id)) {
        if (name === CATEGORY_NAMES_BY_LANGUAGE.en[id]) delete updated.customName;
        else updated.customName = true;
      }
      return updated;
    })
  };
}

export function setCategoryArchived(state, id, archived) {
  return {
    categories: state.categories.map((category) => {
      if (category.id !== id) return category;
      if (archived) return { ...category, archived: true };
      const restored = { ...category };
      delete restored.archived;
      return restored;
    })
  };
}

export function mergeCategories(state, sourceId, targetId) {
  const source = state.categories.find((category) => category.id === sourceId);
  const target = state.categories.find((category) => category.id === targetId);
  if (sourceId === 'other' || !source || !target || source === target) {
    return { error: 'categoryMergeInvalid' };
  }
  const move = (expense) => (expense.categoryId === sourceId ? { ...expense, categoryId: targetId } : expense);
  const deletedEntry = state.deletedEntry;
  return {
    categories: state.categories
      .filter((category) => category.id !== sourceId)
      .map((category) =>
        category.id === targetId && source.favorite && !target.favorite ? { ...category, favorite: true } : category
      ),
    expenses: state.expenses.map(move),
    deletedEntry: deletedEntry ? { ...deletedEntry, entry: move(deletedEntry.entry) } : null,
    categoryFilterId: state.categoryFilterId === sourceId ? targetId : state.categoryFilterId,
    hoverCatId: state.hoverCatId === sourceId ? targetId : state.hoverCatId,
    addCategoryId: state.addCategoryId === sourceId ? targetId : state.addCategoryId
  };
}
