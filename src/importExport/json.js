import { mergeImportedCategories } from './categoryMerge.js';
import { ImportError, normalizeCategoryName, normalizeNote, validateImportedExpense } from '../utils/validate.js';
import { normalizeRecurrence } from '../utils/recurrence.js';

export function buildJsonExport(categories, expenses) {
  return JSON.stringify({ categories, expenses }, null, 2);
}

export function parseJsonImport(text, currentCategories) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ImportError('importInvalidJson');
  }
  if (!data || !Array.isArray(data.expenses)) throw new ImportError('importMissingExpenses');

  const { categories, catByName, catById } = mergeImportedCategories(
    currentCategories,
    Array.isArray(data.categories) ? data.categories : []
  );
  const importTick = Date.now();
  const importedSeriesIds = new Map();
  const expenses = data.expenses.map((r, i) => {
    if (!r || typeof r !== 'object' || Array.isArray(r)) throw new ImportError('importInvalidRecord', i + 1);
    const categoryName = normalizeCategoryName(r.category).toLowerCase();
    const recurrence = normalizeRecurrence(r.recurrence);
    if (recurrence && !importedSeriesIds.has(recurrence.seriesId)) {
      importedSeriesIds.set(recurrence.seriesId, `rimp${importTick}_${importedSeriesIds.size}`);
    }
    return {
      id: 'imp' + importTick + '_' + i,
      ...validateImportedExpense(r.amount, r.date, i + 1),
      categoryId: catByName.get(categoryName) || catById.get(r.categoryId) || 'other',
      note: normalizeNote(r.note),
      ...(recurrence ? { recurrence: { ...recurrence, seriesId: importedSeriesIds.get(recurrence.seriesId) } } : {})
    };
  });
  return { categories, expenses };
}
