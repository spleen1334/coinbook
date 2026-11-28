import { ImportError, normalizeColor } from '../utils/validate.js';
import { hashCatColor } from '../utils/coin.js';

const MAX_NAME_LENGTH = 100;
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

  categories.forEach((c) => {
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
    const name = (typeof c.name === 'string' ? c.name : '').trim().slice(0, MAX_NAME_LENGTH);
    if (!name) return;

    const nameKey = name.toLowerCase();
    if (catByName.has(nameKey)) {
      if (sourceId) catById.set(sourceId, catByName.get(nameKey));
      return;
    }

    const id = sourceId && !usedIds.has(sourceId) ? sourceId : 'custom_' + importTick + '_' + i;
    usedIds.add(id);
    catByName.set(nameKey, id);
    if (sourceId) catById.set(sourceId, id);
    catById.set(id, id);
    categories.push({
      id,
      name,
      color: normalizeColor(c.color, hashCatColor(name)),
      favorite: c.favorite === true
    });
  });

  return { categories, catByName, catById };
}
