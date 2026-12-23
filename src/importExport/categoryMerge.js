import { ImportError, normalizeCategoryName, normalizeColor, isHexColor } from '../utils/validate.js';
import { hashCatColor } from '../utils/coin.js';

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

function safeSourceId(rawId) {
  const id = typeof rawId === 'string' ? rawId.trim() : '';
  return SAFE_ID_RE.test(id) ? id : '';
}

export function mergeImportedCategories(currentCategories, importedCategories) {
  const categories = [...currentCategories];
  const catByName = new Map();
  const catById = new Map();
  const usedIds = new Set();
  const categoryIndexes = new Map();

  categories.forEach((c, index) => {
    categoryIndexes.set(c.id, index);
    catByName.set(c.name.toLowerCase(), c.id);
    catById.set(c.id, c.id);
    usedIds.add(c.id);
  });

  const importTick = Date.now();
  const seenSourceIds = new Set();
  importedCategories.forEach((raw, i) => {
    const c = raw && typeof raw === 'object' ? raw : {};
    const sourceId = safeSourceId(c.id);
    if (sourceId) {
      if (seenSourceIds.has(sourceId)) throw new ImportError('importDuplicateCategoryId', i + 1);
      seenSourceIds.add(sourceId);
    }
    const name = normalizeCategoryName(c.name);
    if (!name) return;

    const nameKey = name.toLowerCase();
    if (catByName.has(nameKey)) {
      const id = catByName.get(nameKey);
      if (sourceId) catById.set(sourceId, id);
      const index = categoryIndexes.get(id);
      if (c.favorite === true && !categories[index].favorite)
        categories[index] = { ...categories[index], favorite: true };
      return;
    }

    let id = sourceId && !usedIds.has(sourceId) ? sourceId : 'custom_' + importTick + '_' + i;
    while (usedIds.has(id)) id += '_';
    usedIds.add(id);
    catByName.set(nameKey, id);
    if (sourceId) catById.set(sourceId, id);
    catById.set(id, id);
    categoryIndexes.set(id, categories.length);
    categories.push({
      id,
      name,
      color: normalizeColor(c.color, hashCatColor(name)),
      favorite: c.favorite === true,
      ...(c.archived === true ? { archived: true } : {}),
      ...(c.customName === true ? { customName: true } : {}),
      ...(isHexColor(c.color) && c.customColor === true ? { customColor: true } : {})
    });
  });

  return { categories, catByName, catById };
}
