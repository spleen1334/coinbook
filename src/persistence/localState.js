import { normalizeAmount, isHexColor, normalizeIdString, normalizeNote, isValidDateString } from '../utils/validate.js';
import { hashCatColor } from '../utils/coin.js';
import { normalizeRecurrence } from '../utils/recurrence.js';

export const STORAGE_KEY = 'coinbook_v1_state';
const DB_NAME = STORAGE_KEY;
const DB_VERSION = 1;
const STORE_NAME = 'snapshots';
export const DEFAULT_RATES = { RSD: 1, EUR: 1 / 117.36, USD: 1 / 102.73, RUB: 1 / 1.3, CNY: 1 / 15.17 };
const LEGACY_DEFAULT_RATES = { EUR: 0.00852051, USD: 0.0097202 };

function getLocalStorage() {
  return typeof window === 'undefined' ? null : window.localStorage;
}

const SORT_DIRS = ['asc', 'desc'];

function normalizeNumberFormat(value) {
  const format = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  return {
    thousands: typeof format.thousands === 'boolean' ? format.thousands : true,
    thousandsChar: [',', '.'].includes(format.thousandsChar) ? format.thousandsChar : ',',
    decimals: [0, 2].includes(format.decimals) ? format.decimals : 2,
    decimalChar: ['.', ','].includes(format.decimalChar) ? format.decimalChar : '.'
  };
}

function normalizeSortDir(value, fallback) {
  return SORT_DIRS.includes(value) ? value : fallback;
}

// A brief earlier version of this validator fell back to this exact hex value for every
// category whose color failed (then hex-only) validation, and that fallback got persisted
// back to storage as if it were real data. It's not one of CATEGORY_SWATCHES, so it can
// never be a genuine manual pick — treat it as corrupt so it self-heals like any other
// invalid color, instead of being trusted forever just because it happens to be hex.
const POISONED_FALLBACK_COLOR = '#8a7355';

function normalizeCategoryRecords(raw) {
  if (!Array.isArray(raw)) return null;
  const seenIds = new Set();
  const result = [];
  raw.forEach((c) => {
    if (!c || typeof c !== 'object') return;
    const id = normalizeIdString(c.id);
    const name = typeof c.name === 'string' ? c.name.trim().slice(0, 100) : '';
    if (!id || !name || seenIds.has(id)) return;
    seenIds.add(id);
    // Only a hex color (other than the poisoned fallback above) is treated as an
    // intentional user pick, since the swatch picker only ever produces hex. Anything
    // else — missing, invalid, hsl() from the old index-based or current name-hash
    // auto-coloring, or the poisoned fallback — is (re)derived from the name, so
    // previously auto-colored (or corrupted) categories self-heal on load.
    const hex = isHexColor(c.color) ? c.color.trim() : null;
    result.push({
      id,
      name,
      color: hex && hex !== POISONED_FALLBACK_COLOR ? hex : hashCatColor(name),
      favorite: c.favorite === true
    });
  });
  return result;
}

function normalizeExpenseRecords(raw, validCategoryIds) {
  if (!Array.isArray(raw)) return null;
  const seenIds = new Set();
  const result = [];
  raw.forEach((e) => {
    if (!e || typeof e !== 'object') return;
    const id = normalizeIdString(e.id);
    if (!id || seenIds.has(id)) return;
    if (!isValidDateString(e.date)) return;
    const amount = normalizeAmount(e.amount, null);
    if (amount === null) return;
    seenIds.add(id);
    const recurrence = normalizeRecurrence(e.recurrence);
    result.push({
      id,
      amount,
      date: e.date,
      categoryId: validCategoryIds.has(e.categoryId) ? e.categoryId : 'other',
      note: normalizeNote(e.note),
      ...(recurrence ? { recurrence } : {})
    });
  });
  return result;
}

export function normalizePersistedState(saved) {
  if (!saved || typeof saved !== 'object') return {};
  const out = {};
  const categories = normalizeCategoryRecords(saved.categories);
  if (categories) out.categories = categories;
  if (Array.isArray(saved.expenses)) {
    const validCategoryIds = new Set(['other', ...(categories || []).map((c) => c.id)]);
    out.expenses = normalizeExpenseRecords(saved.expenses, validCategoryIds);
  }
  if (['en', 'sr', 'ru'].includes(saved.language)) out.language = saved.language;
  if (['RSD', 'EUR', 'USD', 'RUB', 'CNY'].includes(saved.currency)) out.currency = saved.currency;
  if (saved.rates) out.rates = normalizeRates(saved.rates);
  if (saved.numberFormat !== undefined) out.numberFormat = normalizeNumberFormat(saved.numberFormat);
  if (['date', 'category', 'none'].includes(saved.listGrouping)) out.listGrouping = saved.listGrouping;
  if (['day', 'week', 'month', 'year'].includes(saved.period)) out.period = saved.period;
  if (saved.dateSortDir) out.dateSortDir = normalizeSortDir(saved.dateSortDir, 'desc');
  if (saved.categorySortDir) out.categorySortDir = normalizeSortDir(saved.categorySortDir, 'desc');
  if (saved.ungroupedSortDir) out.ungroupedSortDir = normalizeSortDir(saved.ungroupedSortDir, 'desc');
  return out;
}

function toPositiveNumber(value) {
  const number = Number(String(value).replace(',', '.'));
  return Number.isFinite(number) && number > 0 ? number : null;
}

export function normalizeRates(rates) {
  if (!rates || typeof rates !== 'object') return DEFAULT_RATES;

  const oldRsdPerUsd = toPositiveNumber(rates.RSD);
  const oldUsdPerUsd = toPositiveNumber(rates.USD);
  const oldEurPerUsd = toPositiveNumber(rates.EUR);

  if (oldRsdPerUsd && oldRsdPerUsd > 10 && oldUsdPerUsd && Math.abs(oldUsdPerUsd - 1) < 0.05) {
    return {
      RSD: 1,
      EUR: oldEurPerUsd ? oldEurPerUsd / oldRsdPerUsd : DEFAULT_RATES.EUR,
      USD: 1 / oldRsdPerUsd,
      RUB: DEFAULT_RATES.RUB,
      CNY: DEFAULT_RATES.CNY
    };
  }

  const normalized = {
    RSD: 1,
    EUR: toPositiveNumber(rates.EUR) || DEFAULT_RATES.EUR,
    USD: toPositiveNumber(rates.USD) || DEFAULT_RATES.USD,
    RUB: toPositiveNumber(rates.RUB) || DEFAULT_RATES.RUB,
    CNY: toPositiveNumber(rates.CNY) || DEFAULT_RATES.CNY
  };
  // Replace only the exact defaults from the prior release. Custom rates are
  // intentionally left untouched.
  if (Math.abs(normalized.USD - LEGACY_DEFAULT_RATES.USD) < 1e-9) normalized.USD = DEFAULT_RATES.USD;
  if (Math.abs(normalized.EUR - LEGACY_DEFAULT_RATES.EUR) < 1e-9) normalized.EUR = DEFAULT_RATES.EUR;
  return normalized;
}

function readFallback(storage) {
  const raw = storage?.getItem(STORAGE_KEY);
  if (raw == null) return undefined;
  const saved = JSON.parse(raw);
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw new Error('Invalid fallback snapshot');
  if (
    saved._revision === undefined
      ? saved._primaryRevision !== undefined
      : typeof saved._revision !== 'string' ||
        !saved._revision ||
        (saved._primaryRevision !== null && typeof saved._primaryRevision !== 'string')
  ) {
    throw new Error('Invalid fallback revision');
  }
  return saved;
}

function normalizeSnapshot(saved) {
  if (saved === undefined) return {};
  const state = normalizePersistedState(saved);
  if (
    !Object.keys(state).length ||
    (saved.expenses !== undefined && !state.expenses) ||
    (saved.categories !== undefined && !state.categories) ||
    (saved._revision !== undefined && (typeof saved._revision !== 'string' || !saved._revision))
  ) {
    throw new Error('Invalid stored snapshot');
  }
  return state;
}

function revision(snapshot) {
  if (snapshot === undefined) return null;
  // Only old clients write snapshots without a revision; detect changes to those too.
  return snapshot?._revision ?? JSON.stringify(snapshot);
}

function selectSnapshot(primary, fallback) {
  if (!fallback) return primary;
  if (fallback._revision) return fallback._primaryRevision === revision(primary) ? fallback : primary;
  // Unversioned fallbacks could be failed IDB saves from an older release.
  return primary?._revision ? primary : fallback;
}

function withStorageLock(callback) {
  const locks = typeof window === 'undefined' ? null : window.navigator?.locks;
  return locks ? locks.request(STORAGE_KEY, () => callback(true)) : callback(false);
}

function openDb() {
  return new Promise((resolve, reject) => {
    try {
      if (typeof window === 'undefined' || !window.indexedDB) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
      request.onblocked = () => reject(new Error('IndexedDB open blocked'));
    } catch (err) {
      reject(err);
    }
  });
}

async function readOrWritePrimary(update) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, update ? 'readwrite' : 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(STORAGE_KEY);
      let result;
      let error;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(error || tx.error || new Error('IndexedDB transaction aborted'));
      request.onsuccess = () => {
        try {
          if (!update) {
            result = request.result;
            return;
          }
          result = update(request.result);
          if (result && result !== SAVE_CONFLICT) store.put(result, STORAGE_KEY);
        } catch (err) {
          error = err;
          tx.abort();
        }
      };
    });
  } finally {
    db.close();
  }
}

export const SAVE_CONFLICT = 'conflict';

export function createPersistenceSession() {
  return { loaded: false, revision: null, pendingSave: null, queuedSave: null };
}

export async function loadPersistedState(session) {
  session.loaded = false;
  try {
    const { state, baseline } = await withStorageLock(async () => {
      const hasPrimary = typeof window !== 'undefined' && !!window.indexedDB;
      const [primary, fallback] = await Promise.all([
        hasPrimary ? readOrWritePrimary() : undefined,
        Promise.resolve().then(() => {
          const storage = getLocalStorage();
          if (!hasPrimary && !storage) throw new Error('No storage available');
          return readFallback(storage);
        })
      ]);
      const saved = selectSnapshot(primary, fallback);
      const state = normalizeSnapshot(saved);
      // Verified lineage can rule out a stale alternate even if its payload is damaged.
      if (fallback !== saved && fallback && !fallback._revision) normalizeSnapshot(fallback);
      if (!hasPrimary && fallback && saved !== fallback) throw new Error('Fallback primary cannot be verified');
      if (primary !== saved && !primary?._revision) normalizeSnapshot(primary);
      return { state, baseline: revision(saved) };
    });
    session.revision = baseline;
    session.loaded = true;
    return state;
  } catch {
    return null;
  }
}

async function saveSnapshot(state, session) {
  try {
    return await withStorageLock(async (locked) => {
      const storage = getLocalStorage();
      const fallback = readFallback(storage);
      if (fallback && !fallback._revision) normalizeSnapshot(fallback);
      let primaryRevision;
      let verified = false;
      const next = { ...state, _revision: Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-') };
      const compare = (primary) => {
        primaryRevision = revision(primary);
        if (revision(selectSnapshot(primary, fallback)) !== session.revision) return SAVE_CONFLICT;
        verified = true;
        return next;
      };
      try {
        const result = await readOrWritePrimary(compare);
        if (result === SAVE_CONFLICT) return SAVE_CONFLICT;
        if (locked && fallback) {
          try {
            storage.removeItem(STORAGE_KEY);
          } catch {
            // The revision makes leftover fallback data non-authoritative.
          }
        }
      } catch {
        // Without a lock, localStorage has no atomic compare-and-write.
        if (!locked || !storage) return false;
        // If the API exists but the read failed, its current snapshot is unknown.
        if (!verified) {
          if (window.indexedDB || (fallback?._revision && fallback._primaryRevision !== null)) return false;
          if (compare(undefined) === SAVE_CONFLICT) return SAVE_CONFLICT;
        }
        storage.setItem(STORAGE_KEY, JSON.stringify({ ...next, _primaryRevision: primaryRevision }));
      }
      session.revision = next._revision;
      return true;
    });
  } catch {
    return false;
  }
}

export function pickPersistedState(state) {
  return {
    expenses: state.expenses,
    categories: state.categories,
    language: state.language,
    currency: state.currency,
    rates: state.rates,
    numberFormat: state.numberFormat,
    listGrouping: state.listGrouping,
    period: state.period,
    dateSortDir: state.dateSortDir,
    categorySortDir: state.categorySortDir,
    ungroupedSortDir: state.ungroupedSortDir
  };
}

export function savePersistedStateAsync(state, session) {
  if (!session.loaded) return Promise.resolve(false);
  session.queuedSave = pickPersistedState(state);
  if (session.pendingSave) return session.pendingSave;

  session.pendingSave = Promise.resolve()
    .then(async () => {
      let saved = false;
      while (session.queuedSave) {
        const nextSave = session.queuedSave;
        session.queuedSave = null;
        saved = await saveSnapshot(nextSave, session);
        if (saved === SAVE_CONFLICT) {
          session.queuedSave = null;
          break;
        }
      }
      // All coalesced callers receive the durability outcome of the latest save.
      return saved;
    })
    .then((saved) => {
      session.pendingSave = null;
      // A save can arrive between the drain finishing and this settlement job.
      // Chain that drain so existing callers wait for its durability result too.
      return session.queuedSave ? savePersistedStateAsync(session.queuedSave, session) : saved;
    });

  return session.pendingSave;
}
