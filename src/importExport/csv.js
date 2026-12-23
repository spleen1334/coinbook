import { csvEscape, CsvSyntaxError, parseCsv } from '../utils/csv.js';
import { mergeImportedCategories } from './categoryMerge.js';
import { ImportError, normalizeCategoryName, normalizeNote, validateImportedExpense } from '../utils/validate.js';

export function buildCsvExport(categories, expenses) {
  const catById = new Map();
  categories.forEach((c) => {
    catById.set(c.id, c);
  });
  const rows = [['date', 'category', 'amount', 'note']];
  expenses.forEach((e) => {
    rows.push([e.date, (catById.get(e.categoryId) || { name: 'Other' }).name, e.amount.toFixed(2), e.note || '']);
  });
  return rows.map((r) => r.map(csvEscape).join(',')).join('\n');
}

export function parseCsvImport(text, currentCategories) {
  let rows;
  try {
    rows = parseCsv(text);
  } catch (err) {
    if (!(err instanceof CsvSyntaxError)) throw err;
    throw new ImportError('importInvalidCsvQuotes', err.row);
  }
  if (!rows.length) throw new ImportError('importInvalidCsv');
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const dIdx = header.indexOf('date'),
    cIdx = header.indexOf('category'),
    aIdx = header.indexOf('amount'),
    nIdx = header.indexOf('note');
  if (dIdx < 0 || cIdx < 0 || aIdx < 0 || nIdx < 0) throw new ImportError('importInvalidCsv');

  const catNames = new Set(
    rows
      .slice(1)
      .map((r) => normalizeCategoryName(r[cIdx]))
      .filter(Boolean)
  );
  const { categories, catByName } = mergeImportedCategories(
    currentCategories,
    Array.from(catNames).map((name) => ({ name }))
  );
  const importTick = Date.now();
  const expenses = rows.slice(1).map((r, i) => {
    if (r.length !== header.length) throw new ImportError('importInvalidRecord', i + 2);
    return {
      id: 'imp' + importTick + '_' + i,
      ...validateImportedExpense(r[aIdx], r[dIdx], i + 2),
      categoryId: catByName.get(normalizeCategoryName(r[cIdx]).toLowerCase()) || 'other',
      note: normalizeNote(r[nIdx])
    };
  });
  return { categories, expenses };
}
