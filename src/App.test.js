import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from './App.jsx';
import { parseJsonImport } from './importExport/json.js';
import { buildFullBackup } from './importExport/backup.js';
import { buildViewData } from './selectors/getViewData.js';
import { normalizePersistedState } from './persistence/localState.js';
import { UI_TEXT } from './data/i18n.js';
import * as recurrence from './utils/recurrence.js';
import * as persistence from './persistence/localState.js';

vi.mock('./utils/chaChing.js', () => ({ playChaChing: vi.fn() }));

describe('App ledger overlay focus', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each(['showAdd', 'deleteModalId'])('restores focus after %s closes', (field) => {
    const app = new App({});
    app._lastTotal = app.computeFilteredTotal();
    const opener = { isConnected: true, focus: vi.fn() };
    const flag = field === 'showAdd' ? true : 'expense-1';
    vi.stubGlobal('document', { activeElement: opener, body: {} });
    const prev = app.state;
    const open = { ...prev, [field]: flag };
    app.state = open;
    app.componentDidUpdate({}, prev, app.getSnapshotBeforeUpdate({}, prev));
    app.state = prev;
    app.componentDidUpdate({}, open);
    expect(opener.focus).toHaveBeenCalledWith({ preventScroll: true });
  });
});

describe('App expense selection cache', () => {
  afterEach(() => vi.useRealTimers());

  it('reuses selection across animation-only state updates and facade calls', () => {
    const app = new App({});
    const first = app.getExpenseData();
    app.state = { ...app.state, displayedTotal: 123, coinBurstTick: 4 };
    expect(app.getExpenseData()).toBe(first);
    expect(app.getFilteredExpenses()).toBe(first.filtered);
    expect(app.computeFilteredTotal()).toBe(first.total);
  });

  it('recomputes calendar bounds at rollover without a state update', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 31, 23, 59));
    const app = new App({});
    app.state = {
      ...app.state,
      period: 'day',
      expenses: [
        { id: 'a', date: '2026-01-31', amount: 1 },
        { id: 'b', date: '2026-02-01', amount: 2 }
      ]
    };
    const first = app.getExpenseData();
    expect(first.total).toBe(1);
    vi.setSystemTime(new Date(2026, 1, 1, 0, 1));
    expect(app.getExpenseData()).not.toBe(first);
    expect(app.computeFilteredTotal()).toBe(2);
  });
});

function deferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function persistenceApp() {
  const session = persistence.createPersistenceSession();
  const app = submissionApp({ persistenceSession: session });
  app._persistence = session;
  app._mounted = true;
  app._lastTotal = app.computeFilteredTotal();
  return app;
}

function changeExpenses(app) {
  const prev = app.state;
  app.state = { ...prev, expenses: [...prev.expenses] };
  app.componentDidUpdate({}, prev);
}

describe('App persistence hydration', () => {
  afterEach(() => vi.restoreAllMocks());

  it('hides the ledger and blocks saving until Retry loads the existing expenses', async () => {
    const retry = deferred();
    const load = vi
      .spyOn(persistence, 'loadPersistedState')
      .mockResolvedValueOnce(null)
      .mockReturnValueOnce(retry.promise);
    const save = vi.spyOn(persistence, 'savePersistedStateAsync').mockResolvedValue(true);
    const app = submissionApp({ showAdd: false, showSplash: false });
    const expenses = [{ id: 'existing', amount: 19, date: '2026-07-01', categoryId: 'other', note: 'Existing entry' }];
    app._mounted = true;
    await app.hydratePersistedState();
    const failure = app.state;
    const markup = renderToStaticMarkup(app.render());
    expect(markup).toContain(UI_TEXT.en.loadFailedMessage);
    expect(markup).toContain(`>${UI_TEXT.en.retryLoad}</button>`);
    expect(markup).not.toContain('cb-ledger');
    app._lastTotal = app.computeFilteredTotal();
    changeExpenses(app);
    expect(save).not.toHaveBeenCalled();

    const loading = app.retryPersistedState();
    app.retryPersistedState();
    expect(load).toHaveBeenCalledTimes(2);
    expect(app.state.persistenceSession).toBeNull();
    retry.resolve({ expenses });
    await loading;
    expect(app.state.expenses).toEqual(expenses);
    expect(app.state.failedPersistenceSession).toBeNull();
    app._lastTotal = app.computeFilteredTotal();
    app.componentDidUpdate({}, failure);
    expect(save).not.toHaveBeenCalled();
    changeExpenses(app);
    expect(save).toHaveBeenCalledOnce();
  });

  it('retains the existing demo state on a confirmed empty store', async () => {
    vi.spyOn(persistence, 'loadPersistedState').mockResolvedValue({});
    const app = new App({});
    const demoExpenses = app.state.expenses;
    app.setState = (update) => {
      app.state = { ...app.state, ...update(app.state) };
    };
    await app.hydratePersistedState();
    expect(app.state.expenses).toBe(demoExpenses);
    expect(app.state.persistenceSession).toBe(app._persistence);
    expect(app.state.failedPersistenceSession).toBeNull();
  });

  it.each(['old', 'new'])('only commits the live hydration when %s resolves first', async (first) => {
    const oldResult = deferred();
    const newResult = deferred();
    const load = vi
      .spyOn(persistence, 'loadPersistedState')
      .mockImplementationOnce(async (session) => {
        const state = await oldResult.promise;
        session.revision = 'old';
        return state;
      })
      .mockImplementationOnce(async (session) => {
        const state = await newResult.promise;
        session.revision = 'new';
        return state;
      });
    const save = vi.spyOn(persistence, 'savePersistedStateAsync').mockResolvedValue(true);
    const app = submissionApp();
    app._mounted = true;
    const initial = app.state;
    const oldHydration = app.hydratePersistedState();
    app.componentWillUnmount();
    app._mounted = true;
    const newHydration = app.hydratePersistedState();
    const [[oldSession], [newSession]] = load.mock.calls;
    expect(oldSession).not.toBe(newSession);

    if (first === 'old') {
      oldResult.resolve({ language: 'sr' });
      await oldHydration;
      expect(app.state.persistenceSession).toBeNull();
    }
    newResult.resolve({ language: 'ru' });
    await newHydration;
    if (first === 'new') oldResult.resolve({ language: 'sr' });
    await oldHydration;

    expect(app.state.language).toBe('ru');
    expect(app.state.persistenceSession).toBe(newSession);
    expect(app.state.expenses).toEqual([]);
    app._lastTotal = app.computeFilteredTotal();
    app.componentDidUpdate({}, initial);
    expect(save).not.toHaveBeenCalled();
    changeExpenses(app);
    expect(save).toHaveBeenCalledWith(app.state, newSession);
    expect(newSession.revision).toBe('new');
  });
});

describe('App persistence failure feedback', () => {
  it.each(['en', 'sr', 'ru'])('warns in %s when saving fails', async (language) => {
    const save = vi.spyOn(persistence, 'savePersistedStateAsync').mockResolvedValue(false);
    const app = persistenceApp();
    app.state.language = language;
    changeExpenses(app);
    await Promise.resolve();
    expect(app.showToast).toHaveBeenCalledOnce();
    expect(app.showToast).toHaveBeenCalledWith(UI_TEXT[language].saveFailedToast, 'error');
    expect(app.state.persistenceFailed).toBe(true);
    save.mockRestore();
  });

  it('does not warn when saving succeeds, including fallback success', async () => {
    const save = vi.spyOn(persistence, 'savePersistedStateAsync').mockResolvedValue(true);
    const app = persistenceApp();
    changeExpenses(app);
    await Promise.resolve();
    expect(app.showToast).not.toHaveBeenCalled();
    save.mockRestore();
  });

  it('shows a persistent export-and-reload warning and stops saving after a conflict', async () => {
    const save = vi.spyOn(persistence, 'savePersistedStateAsync').mockResolvedValue(persistence.SAVE_CONFLICT);
    const app = persistenceApp();
    changeExpenses(app);
    await Promise.resolve();
    expect(app.state.persistenceConflict).toBe(true);
    expect(app.showToast).not.toHaveBeenCalled();
    app.state.showSplash = false;
    expect(renderToStaticMarkup(app.render())).toContain(`<p role="alert">${UI_TEXT.en.saveConflictWarning}</p>`);
    changeExpenses(app);
    expect(save).toHaveBeenCalledOnce();
    save.mockRestore();
  });

  it('registers only one callback for a coalesced promise and does not retry on toast updates', async () => {
    const pending = deferred();
    const then = vi.fn((callback) => pending.promise.then(callback));
    const save = vi.spyOn(persistence, 'savePersistedStateAsync').mockReturnValue({ then });
    const app = persistenceApp();
    changeExpenses(app);
    changeExpenses(app);
    expect(save).toHaveBeenCalledTimes(2);
    expect(then).toHaveBeenCalledTimes(1);
    pending.resolve(false);
    await pending.promise;
    expect(app.showToast).toHaveBeenCalledOnce();
    app.componentDidUpdate({}, app.state);
    expect(save).toHaveBeenCalledTimes(2);
    save.mockRestore();
  });

  it('ignores stale outcomes and allows a later save to recover', async () => {
    const first = deferred();
    const second = deferred();
    const third = deferred();
    const save = vi
      .spyOn(persistence, 'savePersistedStateAsync')
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
      .mockReturnValueOnce(third.promise);
    const app = persistenceApp();
    changeExpenses(app);
    changeExpenses(app);
    first.resolve(false);
    await first.promise;
    expect(app.showToast).not.toHaveBeenCalled();
    second.resolve(false);
    await second.promise;
    expect(app.showToast).toHaveBeenCalledOnce();
    changeExpenses(app);
    third.resolve(true);
    await third.promise;
    expect(app.showToast).toHaveBeenCalledOnce();
    expect(app.state.persistenceFailed).toBe(false);
    save.mockRestore();
  });

  it('retries the current ledger and clears the persistent failure on success', async () => {
    const save = vi
      .spyOn(persistence, 'savePersistedStateAsync')
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    const app = persistenceApp();
    changeExpenses(app);
    await Promise.resolve();
    expect(app.state.persistenceFailed).toBe(true);
    app.saveCurrentState();
    await Promise.resolve();
    expect(save.mock.calls[1][1]).toBe(app._persistence);
    expect(save.mock.calls[1][0].expenses).toBe(app.state.expenses);
    expect(app.state.persistenceFailed).toBe(false);
    save.mockRestore();
  });

  it('does not notify after unmount', async () => {
    const pending = deferred();
    const save = vi.spyOn(persistence, 'savePersistedStateAsync').mockReturnValue(pending.promise);
    const app = persistenceApp();
    changeExpenses(app);
    app.componentWillUnmount();
    pending.resolve(false);
    await pending.promise;
    expect(app.showToast).not.toHaveBeenCalled();
    save.mockRestore();
  });
});

function submissionApp(overrides = {}) {
  const app = new App({});
  app.setState = (update) => {
    const next = typeof update === 'function' ? update(app.state, app.props) : update;
    app.state = { ...app.state, ...next };
  };
  app.showToast = vi.fn();
  app.requestExpenseTotalReplay = vi.fn();
  app.state = {
    ...app.state,
    expenses: [],
    showAdd: true,
    addAmount: '12.345',
    addDate: '2026-02-28',
    addCategoryId: 'food',
    addNote: '  lunch  ',
    ...overrides
  };
  return app;
}

function expectRoundtrip(app) {
  expect(normalizePersistedState({ categories: app.state.categories, expenses: app.state.expenses }).expenses).toEqual(
    app.state.expenses
  );
}

describe('App entry submission', () => {
  it('adds canonical values that survive reload', () => {
    const app = submissionApp();
    app.submitAdd();
    expect(app.state.showAdd).toBe(false);
    expect(app.state.expenses[0]).toMatchObject({ amount: 12.35, note: 'lunch', date: '2026-02-28' });
    expectRoundtrip(app);
  });

  it('edits in place and preserves recurrence metadata', () => {
    const existing = {
      id: 'e1',
      amount: 5,
      date: '2026-01-01',
      categoryId: 'food',
      note: '',
      recurrence: { seriesId: 'r1', frequency: 'monthly', startDate: '2026-01-01', endDate: '2026-03-01' }
    };
    const app = submissionApp({ editingId: 'e1', expenses: [existing] });
    app.submitAdd();
    expect(app.state.expenses[0]).toEqual({ ...existing, amount: 12.35, date: '2026-02-28', note: 'lunch' });
    expectRoundtrip(app);
  });

  it('adds a recurring series in order with canonical values', () => {
    const app = submissionApp({
      addRecurring: true,
      addRecurrenceFrequency: 'monthly',
      addRecurrenceEnd: '2026-04-30'
    });
    app.submitAdd();
    expect(app.state.expenses.map((entry) => entry.date)).toEqual(['2026-02-28', '2026-03-28', '2026-04-28']);
    expect(app.state.lastAddedId).toBe(app.state.expenses[0].id);
    expectRoundtrip(app);
  });

  it('rejects 521 occurrences without applying any, then saves a corrected 520-occurrence schedule', () => {
    const app = submissionApp({
      addRecurring: true,
      addRecurrenceFrequency: 'yearly',
      addRecurrenceEnd: '2546-02-28',
      language: 'ru'
    });
    const expenses = app.state.expenses;
    app.submitAdd();
    expect(app.state.expenses).toBe(expenses);
    expect(app.state.showAdd).toBe(true);
    expect(app.requestExpenseTotalReplay).not.toHaveBeenCalled();
    expect(app.showToast).toHaveBeenCalledWith(UI_TEXT.ru.recurrenceTooLargeToast, 'error');

    app.setState({ addRecurrenceEnd: '2545-02-28' });
    app.submitAdd();
    expect(app.state.expenses).toHaveLength(520);
    expect(app.state.showAdd).toBe(false);
  });

  it.each([
    [{ addAmount: 'Infinity' }, 'invalidAmountToast'],
    [{ addAmount: '1000000000001' }, 'invalidAmountToast'],
    [{ addAmount: '0' }, 'invalidAmountToast'],
    [{ addAmount: '-2' }, 'invalidAmountToast'],
    [{ addAmount: '0.004' }, 'invalidAmountToast'],
    [{ addDate: '2026-02-30' }, 'invalidDateToast'],
    [{ addNote: 'x'.repeat(301) }, 'noteTooLongToast'],
    [{ addRecurring: true, addRecurrenceFrequency: 'daily', addRecurrenceEnd: '2026-03-01' }, 'invalidRecurrenceToast'],
    [{ addRecurring: true, addRecurrenceEnd: '2026-02-30' }, 'invalidRecurrenceToast'],
    [{ addRecurring: true, addRecurrenceEnd: '2026-02-01' }, 'invalidRecurrenceToast']
  ])('rejects invalid submission %# without mutating expenses', (overrides, message) => {
    const existing = { id: 'e1', amount: 5, date: '2026-01-01', categoryId: 'food', note: '' };
    const app = submissionApp({ ...overrides, expenses: [existing], editingId: 'e1', language: 'ru' });
    const expenses = app.state.expenses;
    app.submitAdd();
    expect(app.state.expenses).toBe(expenses);
    expect(app.state.showAdd).toBe(true);
    expect(app.requestExpenseTotalReplay).not.toHaveBeenCalled();
    expect(app.showToast).toHaveBeenCalledWith(UI_TEXT.ru[message], 'error');
  });

  it('accepts a 300 character trimmed note', () => {
    const app = submissionApp({ addNote: `  ${'x'.repeat(300)}  ` });
    app.submitAdd();
    expect(app.state.expenses[0].note).toBe('x'.repeat(300));
    expectRoundtrip(app);
  });

  it('rejects an empty generated series without replay or changes', () => {
    const spy = vi.spyOn(recurrence, 'generateRecurringDates').mockReturnValueOnce([]);
    const app = submissionApp({ addRecurring: true, addRecurrenceEnd: '2026-03-01' });
    app.submitAdd();
    expect(app.state.expenses).toEqual([]);
    expect(app.state.showAdd).toBe(true);
    expect(app.requestExpenseTotalReplay).not.toHaveBeenCalled();
    expect(app.showToast).toHaveBeenCalledWith(UI_TEXT.en.invalidRecurrenceToast, 'error');
    spy.mockRestore();
  });
});

describe('App import failures', () => {
  it.each([
    ['onImportJsonFile', '{"expenses":[{"amount":10,"date":"2026-07-01"}]}'],
    ['onImportCsvFile', 'date,category,amount,note\n2026-07-01,Travel,10,']
  ])('confirms imports over 10 MiB and accepts exactly 10 MiB via %s', async (handler, text) => {
    const app = submissionApp({ language: 'sr' });
    const { categories, expenses } = app.state;
    app.readFileText = vi.fn().mockResolvedValue(text);
    const limit = 10 * 1024 * 1024;
    const confirm = vi.fn().mockReturnValue(false);
    vi.stubGlobal('window', { confirm });
    const target = { files: [{ size: limit + 1 }], value: 'import' };

    await app[handler]({ target });
    expect(target.value).toBe('');
    expect(app.readFileText).not.toHaveBeenCalled();
    expect(app.state.categories).toBe(categories);
    expect(app.state.expenses).toBe(expenses);
    expect(app.requestExpenseTotalReplay).not.toHaveBeenCalled();
    expect(confirm).toHaveBeenCalledWith(UI_TEXT.sr.importLargeConfirm);

    const file = { size: limit };
    await app[handler]({ target: { files: [file] } });
    expect(app.readFileText).toHaveBeenCalledExactlyOnceWith(file);
    expect(app.state.expenses).toHaveLength(1);
    confirm.mockReturnValue(true);
    await app[handler]({ target: { files: [{ size: limit + 1 }] } });
    expect(app.state.expenses).toHaveLength(2);
    vi.unstubAllGlobals();
  });

  it.each([
    [
      'onImportCsvFile',
      'date,category,amount,note\n2026-07-01,Travel,10,\n2026-07-02,Travel,10junk,',
      'importInvalidAmount',
      '3'
    ],
    [
      'onImportJsonFile',
      '{"categories":[{"name":"Travel"}],"expenses":[{"amount":10,"date":"2026-07-01"},{"amount":10,"date":"2026-02-30"}]}',
      'importInvalidDate',
      '2'
    ]
  ])('does not partially apply an invalid file via %s', async (handler, text, key, row) => {
    const existing = { id: 'e1', amount: 5, date: '2026-01-01', categoryId: 'food', note: '' };
    const app = submissionApp({ expenses: [existing], language: 'ru' });
    const { categories, expenses } = app.state;
    app.readFileText = vi.fn().mockResolvedValue(text);
    const target = { files: [{}], value: 'import' };
    await app[handler]({ target });
    expect(target.value).toBe('');
    expect(app.state.categories).toBe(categories);
    expect(app.state.expenses).toBe(expenses);
    expect(app.requestExpenseTotalReplay).not.toHaveBeenCalled();
    expect(app.showToast).toHaveBeenCalledWith(UI_TEXT.ru[key].replace('{row}', row), 'error');
  });

  it('distinguishes a file read failure from a bad file format', async () => {
    const app = submissionApp({ language: 'sr' });
    app.readFileText = vi.fn().mockRejectedValueOnce(new Error('read failed')).mockResolvedValueOnce('{}');
    await app.onImportJsonFile({ target: { files: [{}] } });
    await app.onImportJsonFile({ target: { files: [{}] } });
    expect(app.showToast.mock.calls).toEqual([
      [UI_TEXT.sr.importReadFailed, 'error'],
      [UI_TEXT.sr.importMissingExpenses, 'error']
    ]);
  });
});

describe('App category labels after JSON import', () => {
  it.each([
    ['en', 'Food'],
    ['sr', 'Храна'],
    ['ru', 'Еда']
  ])('keeps inherited-property IDs and translated built-ins safe in %s render models', (language, foodLabel) => {
    // Instantiate without mounting: no DOM, lifecycle timers, or mocked label logic.
    const app = new App({});
    const date = app.state.addDate;
    const categories = [
      { id: '__proto__', name: 'Custom prototype', color: '#123456' },
      { id: 'constructor', name: 'Custom constructor', color: '#654321' }
    ];
    const imported = parseJsonImport(
      JSON.stringify({
        categories,
        expenses: [...categories, { id: 'food' }].map((cat) => ({
          categoryId: cat.id,
          amount: 10,
          date
        }))
      }),
      app.state.categories
    );
    app.state = { ...app.state, ...imported, language, listGrouping: 'category', addCategoryId: '__proto__' };

    for (const cat of categories) {
      expect(imported.categories.find((c) => c.id === cat.id)?.name).toBe(cat.name);
      expect(imported.expenses.some((e) => e.categoryId === cat.id)).toBe(true);
      expect(app.catLabel(cat)).toBe(cat.name);
    }
    expect(app.catLabel({ id: 'food', name: 'Not the translated name' })).toBe(foodLabel);

    const view = buildViewData(app);
    const expectedLabels = [...categories.map((cat) => cat.name), foodLabel];
    expect(view.groupedList.map((group) => group.dateLabel)).toEqual(expect.arrayContaining(expectedLabels));
    expect(view.groupedList.flatMap((group) => group.rows.map((row) => row.catName))).toEqual(
      expect.arrayContaining(expectedLabels)
    );
    expect(view.pieSegments.map((segment) => segment.name)).toEqual(expect.arrayContaining(expectedLabels));
    expect(view.categoriesForPicker.map((cat) => cat.name)).toEqual(expect.arrayContaining(expectedLabels));
    expect(view.selectedCatLabel).toBe('Custom prototype');
  });
});

it('preserves a custom rate when its input is blurred without editing', async () => {
  const rates = { ...persistence.DEFAULT_RATES, EUR: 1 / 117.12345 };
  vi.spyOn(persistence, 'loadPersistedState').mockResolvedValue({ rates, expenses: [] });
  const app = submissionApp();
  await app.hydratePersistedState();
  app.finishRateEditing('EUR');
  expect(app.state.rates).toBe(rates);
  expect(app.state.rateInputs.EUR).toBe(String(1 / rates.EUR));
  vi.restoreAllMocks();
});

describe('Undo deletion', () => {
  afterEach(() => vi.useRealTimers());

  it('restores only the deleted record at its original position, preserving intervening edits', () => {
    vi.useFakeTimers();
    const first = { id: 'first', amount: 1 };
    const deleted = { id: 'deleted', amount: 2, recurrence: { seriesId: 'series' } };
    const last = { id: 'last', amount: 3 };
    const app = submissionApp({ expenses: [first, deleted, last], deleteModalId: deleted.id });
    app.confirmDeleteModal();
    expect(app.state.expenses).toEqual([first, last]);
    app.state.expenses = [{ ...first, amount: 5 }, last];
    app.undoDelete();
    expect(app.state.expenses).toEqual([{ ...first, amount: 5 }, deleted, last]);
    expect(app.state.deletedEntry).toBeNull();
  });

  it('expires the undo action after ten seconds', () => {
    vi.useFakeTimers();
    const app = submissionApp({ expenses: [{ id: 'deleted', amount: 2 }], deleteModalId: 'deleted' });
    app.confirmDeleteModal();
    vi.advanceTimersByTime(10000);
    app.undoDelete();
    expect(app.state.expenses).toEqual([]);
    expect(app.state.deletedEntry).toBeNull();
  });
});

describe('App full backup restore', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('replaces data and settings after confirmation, with new rate inputs and no stale filters or undo', async () => {
    const app = submissionApp({
      expenses: [{ id: 'old', amount: 10, date: '2026-12-23', categoryId: 'food', note: '' }],
      categoryFilterId: 'food',
      deletedEntry: { entry: { id: 'deleted' }, index: 0 },
      periodOffset: -2,
      searchOpen: true,
      searchQuery: 'old'
    });
    const restored = {
      ...persistence.pickPersistedState(app.state),
      expenses: [{ id: 'restored', amount: 23.45, date: '2026-12-21', categoryId: 'food', note: 'Restored' }],
      language: 'sr',
      currency: 'EUR',
      rates: { ...persistence.DEFAULT_RATES, EUR: 1 / 121.2345 },
      period: 'year'
    };
    const confirm = vi.fn().mockReturnValue(true);
    vi.stubGlobal('window', { confirm });
    app.readFileText = vi.fn().mockResolvedValue(buildFullBackup(restored));
    await app.onRestoreBackupFile({ target: { files: [{ size: 10 }], value: 'backup' } });
    expect(confirm).toHaveBeenCalledOnce();
    expect(persistence.pickPersistedState(app.state)).toEqual(restored);
    expect(app.state).toMatchObject({
      deletedEntry: null,
      categoryFilterId: null,
      searchQuery: '',
      searchOpen: false,
      periodOffset: 0,
      screen: 'settings',
      showAdd: false,
      rateInputs: { EUR: String(1 / restored.rates.EUR) }
    });
    expect(app._saveSuccessMessage).toBe(UI_TEXT.sr.backupRestored);
  });

  it('keeps the current data intact when restore is canceled or invalid', async () => {
    const app = submissionApp();
    const original = app.state;
    const confirm = vi.fn().mockReturnValue(false);
    vi.stubGlobal('window', { confirm });
    app.readFileText = vi.fn().mockResolvedValueOnce(buildFullBackup(original)).mockResolvedValueOnce('{}');
    await app.onRestoreBackupFile({ target: { files: [{}] } });
    expect(app.state).toBe(original);
    await app.onRestoreBackupFile({ target: { files: [{}] } });
    expect(app.state).toBe(original);
    expect(confirm).toHaveBeenCalledOnce();
    expect(app.showToast).toHaveBeenCalledWith(UI_TEXT.en.backupInvalid, 'error');
  });
});
