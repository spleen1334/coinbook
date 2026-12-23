import React from 'react';
import { CATEGORY_DEFINITIONS } from './data/categories.js';
import { DEMO_EXPENSES } from './data/demoExpenses.js';
import { MONTHS, MONTHS_BY_LANGUAGE, UI_TEXT } from './data/i18n.js';
import { LedgerScreen } from './components/LedgerScreen.jsx';
import { ChartScreen } from './components/ChartScreen.jsx';
import { TrendsScreen } from './components/TrendsScreen.jsx';
import { ChartPeriodControls } from './components/ChartPeriodControls.jsx';
import { SettingsScreen } from './components/SettingsScreen.jsx';
import { CategoryManagement } from './components/CategoryManagement.jsx';
import { AddSheet } from './components/AddSheet.jsx';
import { isoOf } from './utils/date.js';
import { getDefaultRecurrenceEnd } from './utils/recurrence.js';
import { buildExpenseEntries, validateExpenseSubmission } from './domain/expenseSubmission.js';
import {
  canUseCategory,
  defaultCategoryId,
  editCategory,
  findCategoryByName,
  mergeCategories,
  setCategoryArchived
} from './domain/categoryManagement.js';
import { ImportError, normalizeCategoryName } from './utils/validate.js';
import { getRange as getRange$, getPeriodLabel as getPeriodLabel$ } from './utils/period.js';
import {
  convertAndFormat as convertAndFormat$,
  convertAndFormatParts as convertAndFormatParts$
} from './utils/format.js';
import { downloadFile } from './utils/download.js';
import { categoryLabel, createExpenseDataSelector } from './selectors/expenseData.js';
import { fuzzyMatch } from './utils/search.js';
import { hashCatColor } from './utils/coin.js';
import {
  DEFAULT_RATES,
  PERSISTED_STATE_KEYS,
  SAVE_CONFLICT,
  createPersistenceSession,
  loadPersistedState,
  savePersistedStateAsync
} from './persistence/localState.js';
import { createTotalAnimator } from './utils/totalAnimator.js';
import { playChaChing } from './utils/chaChing.js';
import { createNoteSuggestionSelector } from './selectors/noteSuggestions.js';
import { createViewDataSelector } from './selectors/getViewData.js';
import { Splash } from './components/Splash.jsx';
import { AppHeader } from './components/AppHeader.jsx';
import { AppFooter } from './components/AppFooter.jsx';
import { DeleteModal } from './components/DeleteModal.jsx';
import { DeleteAllModal } from './components/DeleteAllModal.jsx';
import { SearchPopup } from './components/SearchPopup.jsx';
import { buildJsonExport, parseJsonImport } from './importExport/json.js';
import { buildCsvExport, parseCsvImport } from './importExport/csv.js';
import { buildFullBackup, parseFullBackup } from './importExport/backup.js';

function today() {
  return new Date();
}

function buildSeedExpenses() {
  return DEMO_EXPENSES.map((s, i) => {
    const [amount, dayOffset, categoryId, note] = s;
    const d = today();
    d.setDate(d.getDate() + dayOffset);
    return { id: 'e' + i, amount, date: isoOf(d), categoryId, note };
  });
}

function buildSeedCategories() {
  return CATEGORY_DEFINITIONS.map((c) => ({ id: c.id, name: c.name, color: hashCatColor(c.name), favorite: false }));
}

export default class App extends React.Component {
  constructor(props) {
    super(props);
    this._selectExpenseData = createExpenseDataSelector();
    this._selectViewData = createViewDataSelector();
    this._selectNoteSuggestions = createNoteSuggestionSelector();
    this._persistence = null;
    this.state = {
      period: 'month',
      periodOffset: 0,
      screen: 'home',
      language: 'en',
      currency: 'RSD',
      rates: DEFAULT_RATES,
      rateInputs: {},
      numberFormat: { thousands: true, thousandsChar: ',', decimals: 2, decimalChar: '.' },
      listGrouping: 'date',
      dateSortDir: 'desc',
      categorySortDir: 'desc',
      ungroupedSortDir: 'desc',
      hoverCatId: null,
      categoryFilterId: null,
      searchOpen: false,
      searchQuery: '',
      showAdd: false,
      deleteModalId: null,
      deletedEntry: null,
      lastAddedId: null,
      editingId: null,
      addAmount: '',
      addDate: isoOf(today()),
      addRecurring: false,
      addRecurrenceFrequency: 'monthly',
      addRecurrenceEnd: '',
      addCategoryId: 'food',
      addNote: '',
      addingCategory: false,
      newCatName: '',
      deleteAllOpen: false,
      deleteAllText: '',
      categoryPickerOpen: false,
      categoryPickerQuery: '',
      noteSuggestionsOpen: false,
      toastMsg: null,
      toastVariant: 'success',
      showSplash: true,
      splashFadingOut: false,
      displayedTotal: 0,
      coinBurstTick: 0,
      swipeDir: 0,
      swipeTick: 0,
      lastAction: null,
      sheetClosing: false,
      canInstallApp: false,
      persistenceSession: null,
      failedPersistenceSession: null,
      persistenceConflict: false,
      persistenceFailed: false,
      categories: buildSeedCategories(),
      expenses: buildSeedExpenses()
    };
    this._totalAnimator = createTotalAnimator({
      getValue: () => this.state.displayedTotal,
      setValue: (val) => this.setState({ displayedTotal: val })
    });
  }

  componentDidMount() {
    this._mounted = true;
    this._beforeInstallPromptHandler = (e) => {
      e.preventDefault();
      this._installPromptEvent = e;
      if (!this.isStandalone()) this.setState({ canInstallApp: true });
    };
    this._appInstalledHandler = () => {
      this._installPromptEvent = null;
      this.setState({ canInstallApp: false });
      this.showToast(this.getText().installedToast || 'Installed');
    };
    window.addEventListener('beforeinstallprompt', this._beforeInstallPromptHandler);
    window.addEventListener('appinstalled', this._appInstalledHandler);
    if (!this.isStandalone()) this.setState({ canInstallApp: true });
    this._splashFadeTimer = setTimeout(() => this.setState({ splashFadingOut: true }), 1400);
    this._splashTimer = setTimeout(() => this.setState({ showSplash: false }), 1800);
    this._lastTotal = this.computeFilteredTotal();
    this.animateTotal(this._lastTotal);
    this.hydratePersistedState();
  }

  componentWillUnmount() {
    this._mounted = false;
    this._persistence = null;
    this._pendingSave = null;
    this._saveSuccessMessage = null;
    if (this._splashFadeTimer) clearTimeout(this._splashFadeTimer);
    if (this._splashTimer) clearTimeout(this._splashTimer);
    if (this._toastTimer) clearTimeout(this._toastTimer);
    clearTimeout(this._undoTimer);
    this._totalAnimator.cancel();
    if (this._sheetCloseTimer) clearTimeout(this._sheetCloseTimer);
    if (this._beforeInstallPromptHandler) {
      window.removeEventListener('beforeinstallprompt', this._beforeInstallPromptHandler);
    }
    if (this._appInstalledHandler) window.removeEventListener('appinstalled', this._appInstalledHandler);
  }

  addButtonRef = React.createRef();
  searchButtonRef = React.createRef();

  getSnapshotBeforeUpdate(_prevProps, prev) {
    if ((!prev.showAdd && this.state.showAdd) || (!prev.deleteModalId && this.state.deleteModalId)) {
      return document.activeElement;
    }
    return null;
  }

  componentDidUpdate(_prevProps, prev, opener) {
    const s = this.state;
    if (opener && ((!prev.showAdd && s.showAdd) || (!prev.deleteModalId && s.deleteModalId))) {
      this._modalOpener = opener;
    }
    if ((prev.showAdd && !s.showAdd) || (prev.deleteModalId && !s.deleteModalId)) {
      const target = this._modalOpener;
      this._modalOpener = null;
      (target?.isConnected && target !== document.body ? target : this.addButtonRef.current)?.focus({
        preventScroll: true
      });
    }
    if (prev.searchOpen && !s.searchOpen) this.searchButtonRef.current?.focus({ preventScroll: true });
    if (
      this._persistence &&
      s.persistenceSession === this._persistence &&
      prev.persistenceSession === s.persistenceSession &&
      !s.persistenceConflict &&
      PERSISTED_STATE_KEYS.some((key) => prev[key] !== s[key])
    ) {
      this.saveCurrentState();
    }
    const newTotal = this.computeFilteredTotal();
    const shouldReplayExpenseAnimation = this._replayExpenseAnimation;
    this._replayExpenseAnimation = false;
    if (this._lastTotal === undefined || Math.abs(newTotal - this._lastTotal) > 1e-9 || shouldReplayExpenseAnimation) {
      this._lastTotal = newTotal;
      this.animateTotal(newTotal, this._countFromZero);
      this._countFromZero = false;
      this.setState((s2) => ({ coinBurstTick: (s2.coinBurstTick || 0) + 1 }));
    }
  }

  saveCurrentState = () => {
    if (!this._persistence || this.state.persistenceConflict) return;
    const pending = savePersistedStateAsync(this.state, this._persistence);
    if (pending === this._pendingSave) return;
    this._pendingSave = pending;
    pending.then((saved) => {
      if (!this._mounted || this._pendingSave !== pending) return;
      this._pendingSave = null;
      const message = this._saveSuccessMessage;
      this._saveSuccessMessage = null;
      if (saved === SAVE_CONFLICT) this.setState({ persistenceConflict: true, persistenceFailed: false });
      else if (!saved) {
        this.setState({ persistenceFailed: true });
        this.showToast(this.getText().saveFailedToast, 'error');
      } else {
        if (this.state.persistenceFailed) this.setState({ persistenceFailed: false });
        if (message) this.showToast(message);
      }
    });
  };

  // ---------- data helpers ----------

  async hydratePersistedState() {
    const session = createPersistenceSession();
    this._persistence = session;
    const persistedState = await loadPersistedState(session);
    if (this._persistence !== session) return;
    this.setState((state) => {
      if (this._persistence !== session) return null;
      if (persistedState === null) return { failedPersistenceSession: session };
      const rates = persistedState.rates || state.rates;
      const rateInputs = Object.fromEntries(
        ['USD', 'EUR', 'RUB', 'CNY'].map((code) => [code, String(1 / rates[code])])
      );
      return {
        ...persistedState,
        ...(Object.keys(persistedState).length && !persistedState.expenses ? { expenses: [] } : {}),
        rates,
        rateInputs,
        persistenceSession: session,
        failedPersistenceSession: null
      };
    });
  }

  retryPersistedState = () => {
    if (this._persistence && this._persistence === this.state.failedPersistenceSession) {
      return this.hydratePersistedState();
    }
  };

  isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  }

  getText() {
    return UI_TEXT[this.state.language] || UI_TEXT.en;
  }

  getRange() {
    return getRange$(this.state.period, this.state.periodOffset, today());
  }

  getPeriodLabel() {
    return getPeriodLabel$(
      this.state.period,
      this.state.periodOffset,
      this.state.language,
      today(),
      UI_TEXT,
      MONTHS_BY_LANGUAGE,
      MONTHS
    );
  }

  getExpenseData() {
    const [start, end] = this.getRange();
    return this._selectExpenseData(
      this.state.expenses,
      this.state.categories,
      this.state.language,
      this.state.searchQuery,
      start,
      end,
      this.state.categoryFilterId
    );
  }

  getFilteredExpenses() {
    return this.getExpenseData().filtered;
  }

  computeFilteredTotal() {
    return this.getExpenseData().total;
  }

  catLabel(cat) {
    return categoryLabel(cat, this.state.language);
  }

  convertAndFormat(amount, cur, includeCurrency = true) {
    return convertAndFormat$(amount, cur, this.state.rates, this.state.numberFormat, includeCurrency);
  }

  convertAndFormatParts(amount, cur) {
    return convertAndFormatParts$(amount, cur, this.state.rates, this.state.numberFormat);
  }

  // ---------- total counter animation ----------

  animateTotal = (target, fromZero) => {
    this._totalAnimator.animate(target, fromZero);
  };

  showToast = (msg, variant = 'success') => {
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this.setState({ toastMsg: msg, toastVariant: variant });
    this._toastTimer = setTimeout(() => this.setState({ toastMsg: null, toastVariant: 'success' }), 1800);
  };

  // ---------- navigation & period ----------

  selectPeriod = (p) => {
    const order = ['day', 'week', 'month', 'year'];
    const dir = order.indexOf(p) - order.indexOf(this.state.period);
    this._countFromZero = true;
    this.setState((s) => ({
      period: p,
      periodOffset: 0,
      hoverCatId: null,
      swipeDir: dir === 0 ? 1 : dir > 0 ? 1 : -1,
      lastAction: 'period',
      swipeTick: (s.swipeTick || 0) + 1
    }));
  };
  shiftPeriod = (dir) =>
    this.setState((s) => ({
      periodOffset: s.periodOffset + dir,
      hoverCatId: null,
      swipeDir: dir,
      lastAction: 'period',
      swipeTick: (s.swipeTick || 0) + 1
    }));

  handleSwipeStart = (e) => {
    const t = e.touches ? e.touches[0] : e;
    this._swipeX = t.clientX;
    this._swipeY = t.clientY;
  };
  handleSwipeEnd = (e) => {
    if (this._swipeX == null) return;
    const t = e.changedTouches ? e.changedTouches[0] : e;
    const dx = t.clientX - this._swipeX;
    const dy = t.clientY - this._swipeY;
    this._swipeX = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      this.shiftPeriod(dx < 0 ? 1 : -1);
    }
  };

  goHome = () =>
    this.setState((s) => ({
      screen: 'home',
      hoverCatId: null,
      swipeDir: 0,
      lastAction: 'toHome',
      swipeTick: (s.swipeTick || 0) + 1
    }));
  goGraph = () =>
    this.setState((s) => ({
      screen: 'graph',
      categoryFilterId: null,
      hoverCatId: null,
      swipeDir: 0,
      lastAction: 'toGraph',
      swipeTick: (s.swipeTick || 0) + 1
    }));
  goTrends = () => this.setState({ screen: 'trends', searchOpen: false, searchQuery: '', hoverCatId: null });
  openCategoryEntries = (categoryFilterId) =>
    this.setState((s) => ({
      screen: 'home',
      categoryFilterId,
      hoverCatId: null,
      swipeDir: 0,
      lastAction: 'toHome',
      swipeTick: (s.swipeTick || 0) + 1
    }));
  clearCategoryFilter = () => this.setState({ categoryFilterId: null });
  goSettings = () =>
    this.setState((s) => ({
      screen: s.screen === 'settings' ? 'home' : 'settings',
      searchOpen: false,
      searchQuery: '',
      hoverCatId: null
    }));
  goCategoryManagement = () =>
    this.setState({ screen: 'categories', searchOpen: false, searchQuery: '', hoverCatId: null });
  backToSettings = () => this.setState({ screen: 'settings' });
  saveCategory = (id, name, color) => {
    const update = editCategory(this.state, id, name, color);
    if (update.error) return update.error;
    this._saveSuccessMessage = this.getText().categorySaved;
    this.setState(update);
  };
  archiveCategory = (id, archived) => {
    this._saveSuccessMessage = this.getText().categorySaved;
    this.setState((s) => setCategoryArchived(s, id, archived));
  };
  mergeCategory = (sourceId, targetId) => {
    const update = mergeCategories(this.state, sourceId, targetId);
    if (update.error) return update.error;
    this._saveSuccessMessage = this.getText().categoryMerged;
    this.setState(update);
  };
  setListGrouping = (mode) =>
    this.setState((s) => ({
      listGrouping: mode,
      dateSortDir:
        mode === 'date' && s.listGrouping === 'date' ? (s.dateSortDir === 'desc' ? 'asc' : 'desc') : s.dateSortDir,
      categorySortDir:
        mode === 'category' && s.listGrouping === 'category'
          ? s.categorySortDir === 'desc'
            ? 'asc'
            : 'desc'
          : s.categorySortDir,
      ungroupedSortDir:
        mode === 'none' && s.listGrouping === 'none'
          ? s.ungroupedSortDir === 'desc'
            ? 'asc'
            : 'desc'
          : s.ungroupedSortDir,
      swipeDir: 0,
      lastAction: 'period',
      swipeTick: (s.swipeTick || 0) + 1
    }));
  toggleChartCategory = (id) => this.setState((s) => ({ hoverCatId: s.hoverCatId === id ? null : id }));
  toggleSearch = () =>
    this.setState((s) => ({
      searchOpen: !s.searchOpen,
      searchQuery: s.searchOpen ? '' : s.searchQuery,
      hoverCatId: null
    }));
  closeSearch = () => this.setState({ searchOpen: false, searchQuery: '', hoverCatId: null });
  onSearchInput = (e) => this.setState({ searchQuery: e.target.value, hoverCatId: null });
  setLanguage = (lang) => this.setState({ language: lang });
  setCurrency = (cur) => this.setState({ currency: cur });
  setRate = (code, e) => {
    const value = e.target.value;
    if (!/^\d*(?:[.,]\d*)?$/.test(value)) return;
    this.setState((s) => ({ rateInputs: { ...s.rateInputs, [code]: value } }));
  };
  finishRateEditing = (code) => {
    this.setState((s) => {
      const input = s.rateInputs?.[code] ?? '';
      if (input === String(1 / s.rates[code])) return null;
      const parsedRate = Number(String(input).replace(',', '.'));
      const rsdPerUnit =
        Number.isFinite(parsedRate) && parsedRate > 0 && Number.isFinite(1 / parsedRate)
          ? parsedRate
          : 1 / DEFAULT_RATES[code];
      return {
        rates: {
          ...s.rates,
          [code]: 1 / rsdPerUnit
        },
        rateInputs: { ...s.rateInputs, [code]: String(rsdPerUnit) }
      };
    });
  };
  setNumberFormat = (patch) => this.setState((s) => ({ numberFormat: { ...s.numberFormat, ...patch } }));

  installApp = async () => {
    const t = this.getText();
    const promptEvent = this._installPromptEvent;
    if (!promptEvent) {
      this.showToast(t.installFallback || 'Use browser menu to add to home screen');
      return;
    }

    promptEvent.prompt();
    const choice = promptEvent.userChoice ? await promptEvent.userChoice : null;
    if (!choice || choice.outcome === 'accepted') {
      this._installPromptEvent = null;
      this.setState({ canInstallApp: false });
    }
  };

  requestExpenseTotalReplay() {
    this._replayExpenseAnimation = true;
  }

  // ---------- import / export ----------

  exportJson = () => {
    downloadFile(
      buildJsonExport(this.state.categories, this.state.expenses),
      'coinbook-export.json',
      'application/json'
    );
  };
  exportCsv = () => {
    downloadFile(buildCsvExport(this.state.categories, this.state.expenses), 'coinbook-export.csv', 'text/csv');
  };
  exportFullBackup = () => {
    downloadFile(buildFullBackup(this.state), `coinbook-backup-${isoOf(today())}.json`, 'application/json');
  };

  onRestoreBackupFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024 && !window.confirm(this.getText().importLargeConfirm)) return;
    let text;
    try {
      text = await this.readFileText(file);
    } catch {
      this.showToast(this.getText().importReadFailed, 'error');
      return;
    }
    let restored;
    try {
      restored = parseFullBackup(text);
    } catch {
      this.showToast(this.getText().backupInvalid, 'error');
      return;
    }
    const confirmation = this.getText()
      .restoreConfirm.replace('{expenses}', restored.expenses.length)
      .replace('{categories}', restored.categories.length);
    if (!window.confirm(confirmation)) return;
    if (this.state.persistenceConflict) {
      this.showToast(this.getText().saveConflictWarning, 'error');
      return;
    }
    clearTimeout(this._undoTimer);
    clearTimeout(this._sheetCloseTimer);
    this.requestExpenseTotalReplay();
    this._saveSuccessMessage = UI_TEXT[restored.language].backupRestored;
    this.setState({
      ...restored,
      rateInputs: Object.fromEntries(
        ['USD', 'EUR', 'RUB', 'CNY'].map((code) => [code, String(1 / restored.rates[code])])
      ),
      periodOffset: 0,
      screen: 'settings',
      hoverCatId: null,
      categoryFilterId: null,
      searchOpen: false,
      searchQuery: '',
      showAdd: false,
      sheetClosing: false,
      editingId: null,
      addingCategory: false,
      categoryPickerOpen: false,
      categoryPickerQuery: '',
      noteSuggestionsOpen: false,
      deleteModalId: null,
      deleteAllOpen: false,
      deleteAllText: '',
      deletedEntry: null,
      lastAddedId: null
    });
  };

  readFileText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });
  }

  async importFile(e, parser) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024 && !window.confirm(this.getText().importLargeConfirm)) return;
    let text;
    try {
      text = await this.readFileText(file);
    } catch {
      this.showToast(this.getText().importReadFailed, 'error');
      return;
    }
    try {
      const { categories, expenses: imported } = parser(text, this.state.categories);
      this.requestExpenseTotalReplay();
      this.setState((s) => ({ categories, expenses: [...imported, ...s.expenses] }));
    } catch (err) {
      const t = this.getText();
      this.showToast(err instanceof ImportError ? t[err.key].replace('{row}', err.row) : t.importFailed, 'error');
    }
  }

  onImportJsonFile = (e) => this.importFile(e, parseJsonImport);
  onImportCsvFile = (e) => this.importFile(e, parseCsvImport);
  // ---------- add / edit sheet ----------

  openAdd = () =>
    this.setState({
      showAdd: true,
      sheetClosing: false,
      editingId: null,
      addAmount: '',
      addDate: this.state.period === 'day' ? this.getRange()[0] : isoOf(today()),
      addRecurring: false,
      addRecurrenceFrequency: 'monthly',
      addRecurrenceEnd: '',
      addCategoryId: defaultCategoryId(this.state.categories, this.state.categoryFilterId),
      addNote: '',
      addingCategory: false,
      categoryPickerOpen: false,
      categoryPickerQuery: '',
      noteSuggestionsOpen: false
    });
  requestCloseAdd = () => {
    if (this.state.sheetClosing) return;
    this.setState({ sheetClosing: true, categoryPickerQuery: '', noteSuggestionsOpen: false });
    if (this._sheetCloseTimer) clearTimeout(this._sheetCloseTimer);
    this._sheetCloseTimer = setTimeout(() => {
      this.setState({
        showAdd: false,
        sheetClosing: false,
        addingCategory: false,
        editingId: null,
        categoryPickerOpen: false,
        categoryPickerQuery: '',
        noteSuggestionsOpen: false
      });
    }, 220);
  };
  requestEditEntry = (entry) =>
    this.setState({
      showAdd: true,
      editingId: entry.id,
      addingCategory: false,
      categoryPickerOpen: false,
      categoryPickerQuery: '',
      noteSuggestionsOpen: false,
      addAmount: String(entry.amount),
      addDate: entry.date,
      addRecurring: false,
      addRecurrenceFrequency: 'monthly',
      addRecurrenceEnd: '',
      addCategoryId: entry.categoryId,
      addNote: entry.note || ''
    });
  toggleCategoryPicker = () =>
    this.setState((s) => ({
      categoryPickerOpen: !s.categoryPickerOpen,
      categoryPickerQuery: s.categoryPickerOpen ? '' : s.categoryPickerQuery
    }));
  onCategoryPickerQueryInput = (e) => this.setState({ categoryPickerQuery: e.target.value });
  onAmountInput = (e) => this.setState({ addAmount: e.target.value });
  onDateInput = (e) =>
    this.setState((s) => ({
      addDate: e.target.value,
      addRecurrenceEnd:
        s.addRecurring && (!s.addRecurrenceEnd || s.addRecurrenceEnd === getDefaultRecurrenceEnd(s.addDate))
          ? getDefaultRecurrenceEnd(e.target.value)
          : s.addRecurrenceEnd
    }));
  toggleRecurring = () =>
    this.setState((s) => ({
      addRecurring: !s.addRecurring,
      addRecurrenceEnd: s.addRecurring ? '' : getDefaultRecurrenceEnd(s.addDate)
    }));
  setRecurrenceFrequency = (frequency) => this.setState({ addRecurrenceFrequency: frequency });
  onRecurrenceEndInput = (e) => this.setState({ addRecurrenceEnd: e.target.value });
  onNoteInput = (e) => this.setState({ addNote: e.target.value, noteSuggestionsOpen: !!e.target.value.trim() });
  selectNoteSuggestion = (note) => this.setState({ addNote: note, noteSuggestionsOpen: false });
  onNewCatNameInput = (e) => this.setState({ newCatName: e.target.value });
  startNewCategory = () => this.setState({ addingCategory: true, newCatName: '' });
  cancelNewCategory = () => this.setState({ addingCategory: false });

  confirmNewCategory = () => {
    const name = normalizeCategoryName(this.state.newCatName);
    if (!name) return;
    const existing = findCategoryByName(this.state.categories, name, this.state.language);
    if (existing) {
      if (existing.archived) {
        this.showToast(this.getText().archivedCategoryExists, 'error');
        return;
      }
      this.setState({ addCategoryId: existing.id, addingCategory: false, newCatName: '', categoryPickerQuery: '' });
      this.showToast(UI_TEXT[this.state.language]?.categoryExistsToast || 'Category already exists');
      return;
    }
    const color = hashCatColor(name);
    const id = 'custom_' + Date.now();
    this.setState((s) => ({
      categories: [...s.categories, { id, name, color, favorite: false }],
      addCategoryId: id,
      addingCategory: false,
      newCatName: '',
      categoryPickerQuery: ''
    }));
  };

  toggleCategoryFavorite = (id) =>
    this.setState((s) => ({
      categories: s.categories.map((c) => (c.id === id ? { ...c, favorite: !c.favorite } : c))
    }));

  submitAdd = () => {
    const text = this.getText();
    const submission = validateExpenseSubmission(this.state);
    if (submission.error) {
      this.showToast(text[submission.error], 'error');
      return;
    }
    if (!canUseCategory(this.state)) {
      this.showToast(text.chooseCategory, 'error');
      return;
    }
    const { date, amt, note } = submission;
    const { editingId } = this.state;
    this.requestExpenseTotalReplay();
    if (editingId) {
      const editId = editingId;
      const categoryId = this.state.addCategoryId;
      this._saveSuccessMessage = text.savedToast;
      this.setState((s) => ({
        expenses: s.expenses.map((e) => (e.id === editId ? { ...e, amount: amt, date, categoryId, note } : e)),
        showAdd: false,
        addAmount: '',
        addNote: '',
        addingCategory: false,
        editingId: null
      }));
      playChaChing();
    } else {
      const entries = buildExpenseEntries(this.state, submission);
      this._saveSuccessMessage = this.convertAndFormat(amt, this.state.currency) + ' ' + text.addedToast;
      this.setState((s) => ({
        expenses: [...entries, ...s.expenses],
        showAdd: false,
        addAmount: '',
        addNote: '',
        addingCategory: false,
        lastAddedId: entries[0].id
      }));
      playChaChing();
    }
  };

  requestDelete = (id) => this.setState({ deleteModalId: id });
  cancelDeleteModal = () => this.setState({ deleteModalId: null });
  confirmDeleteModal = () => {
    this.requestExpenseTotalReplay();
    clearTimeout(this._undoTimer);
    this.setState((s) => {
      const index = s.expenses.findIndex((e) => e.id === s.deleteModalId);
      if (index < 0) return { deleteModalId: null };
      return {
        expenses: s.expenses.filter((e) => e.id !== s.deleteModalId),
        deletedEntry: { entry: s.expenses[index], index },
        deleteModalId: null
      };
    });
    this._undoTimer = setTimeout(() => this.setState({ deletedEntry: null }), 10000);
  };

  undoDelete = () => {
    clearTimeout(this._undoTimer);
    this.requestExpenseTotalReplay();
    this.setState((s) => {
      if (!s.deletedEntry) return null;
      const { entry, index } = s.deletedEntry;
      if (s.expenses.some((e) => e.id === entry.id)) return { deletedEntry: null };
      const expenses = [...s.expenses];
      expenses.splice(index, 0, entry);
      return { expenses, deletedEntry: null };
    });
  };

  openDeleteAll = () => this.setState({ deleteAllOpen: true, deleteAllText: '' });
  cancelDeleteAll = () => this.setState({ deleteAllOpen: false, deleteAllText: '' });
  onDeleteAllTextInput = (e) => this.setState({ deleteAllText: e.target.value });
  confirmDeleteAll = () => {
    if (this.state.deleteAllText !== 'Yes') return;
    this.requestExpenseTotalReplay();
    this.setState({
      expenses: [],
      deletedEntry: null,
      categories: buildSeedCategories(),
      categoryFilterId: null,
      hoverCatId: null,
      deleteAllOpen: false,
      deleteAllText: '',
      screen: 'settings'
    });
  };

  // ---------- derived view data ----------

  getViewData(screenOnly = false) {
    return this._selectViewData(this, screenOnly);
  }

  render() {
    const s = this.state;

    if (!s.persistenceSession || this._persistence !== s.persistenceSession) {
      const loadFailed = s.failedPersistenceSession && this._persistence === s.failedPersistenceSession;
      const t = this.getText();
      return (
        <div className="cb-outer">
          <div className="cb-phone">
            {loadFailed ? (
              <div className="cb-app">
                <div className="cb-content">
                  <p className="cb-empty" role="alert">
                    {t.loadFailedMessage}
                  </p>
                  <button className="cb-btn-outline" type="button" onClick={this.retryPersistedState}>
                    {t.retryLoad}
                  </button>
                </div>
              </div>
            ) : (
              <Splash />
            )}
          </div>
        </div>
      );
    }

    const v = this.getViewData(true);
    const t = v.t;
    const categoryQuery = (s.categoryPickerQuery || '').trim().toLowerCase();
    const categoriesForPicker = (v.categoriesForPicker || [])
      .filter((cat) => fuzzyMatch(categoryQuery, cat.name.toLowerCase()))
      .map((cat) => ({
        ...cat,
        select: () => {
          cat.select();
          this.setState({ categoryPickerQuery: '' });
        }
      }));
    const noteSuggestions =
      s.showAdd && s.noteSuggestionsOpen ? this._selectNoteSuggestions(s.expenses, s.addNote) : [];
    const recurrenceSubmission = s.showAdd && s.addRecurring ? validateExpenseSubmission(s) : null;
    const recurrencePreview =
      recurrenceSubmission && !recurrenceSubmission.error
        ? t.recurrencePreview
            .replace('{count}', recurrenceSubmission.dates.length)
            .replace(
              '{total}',
              this.convertAndFormat(recurrenceSubmission.amt * recurrenceSubmission.dates.length, 'RSD')
            )
        : recurrenceSubmission?.error === 'recurrenceTooLargeToast'
          ? t.recurrenceTooLargeToast
          : '';
    const isSettings = s.screen === 'settings';
    const isCategoryManagement = s.screen === 'categories';
    const isHome = s.screen === 'home';
    const isGraph = s.screen === 'graph';
    const isTrends = s.screen === 'trends';
    const ledgerModalOpen = s.showAdd || !!s.deleteModalId;

    return (
      <div className="cb-outer">
        <div className="cb-phone">
          {s.showSplash && <Splash fadingOut={s.splashFadingOut} />}

          <div className="cb-app" inert={ledgerModalOpen}>
            {/* ===== FIXED HEADER ===== */}
            <AppHeader app={this} s={s} v={v} t={t} searchButtonRef={this.searchButtonRef} />
            {s.persistenceConflict && <p role="alert">{t.saveConflictWarning}</p>}
            {s.persistenceFailed && (
              <div className="cb-save-warning" role="alert">
                <p>{t.saveFailedToast}</p>
                <button type="button" className="cb-btn-outline" onClick={this.saveCurrentState}>
                  {t.retrySave}
                </button>
                <button type="button" className="cb-btn-outline" onClick={this.exportFullBackup}>
                  {t.exportBackup}
                </button>
              </div>
            )}

            {s.searchOpen && (isHome || isGraph) && <SearchPopup app={this} s={s} v={v} t={t} />}
            {s.categoryFilterId && isHome && (
              <div className="cb-category-filter">
                <span>
                  {t.category}: {this.catLabel(v.catById[s.categoryFilterId] || { id: 'other', name: 'Other' })}
                </span>
                <button
                  type="button"
                  className="cb-round-btn hover-delete"
                  aria-label={t.clearCategoryFilter}
                  onClick={this.clearCategoryFilter}
                >
                  ✕
                </button>
              </div>
            )}

            {/* ===== SCROLLABLE CONTENT ===== */}
            <div className={`cb-content ${isGraph ? 'cb-content-graph' : ''}`}>
              {isSettings && (
                <SettingsScreen
                  t={t}
                  languageOptions={v.languageOptions}
                  currencyOptions={v.currencyOptions}
                  numberFormat={v.numberFormat}
                  thousandsToggle={v.thousandsToggle}
                  thousandsCharOptions={v.thousandsCharOptions}
                  decimalsOptions={v.decimalsOptions}
                  decimalCharOptions={v.decimalCharOptions}
                  numberFormatPreview={v.numberFormatPreview}
                  rateOptions={v.rateOptions}
                  onRateChange={this.setRate}
                  onRateBlur={this.finishRateEditing}
                  canInstallApp={s.canInstallApp}
                  onInstallApp={this.installApp}
                  onExportJson={this.exportJson}
                  onExportCsv={this.exportCsv}
                  onExportBackup={this.exportFullBackup}
                  onRestoreBackupFile={this.onRestoreBackupFile}
                  onImportJsonFile={this.onImportJsonFile}
                  onImportCsvFile={this.onImportCsvFile}
                  onDone={this.goHome}
                  onOpenDeleteAll={this.openDeleteAll}
                  onManageCategories={this.goCategoryManagement}
                />
              )}
              {isCategoryManagement && (
                <CategoryManagement
                  categories={s.categories}
                  expenses={s.expenses}
                  t={t}
                  labelFor={(category) => this.catLabel(category)}
                  onSave={this.saveCategory}
                  onArchive={this.archiveCategory}
                  onMerge={this.mergeCategory}
                  onBack={this.backToSettings}
                />
              )}
              {isHome && (
                <LedgerScreen
                  swipeTick={s.swipeTick}
                  anim={v.contentAnim}
                  groupingOptions={v.groupingOptions}
                  groupedList={v.groupedList}
                  t={t}
                />
              )}
              {isGraph && (
                <>
                  <ChartPeriodControls app={this} t={t} hidden={s.searchOpen || v.isSearching} />
                  <ChartScreen key={s.swipeTick} anim={v.contentAnim} v={v} t={t} onOpenTrends={this.goTrends} />
                </>
              )}
              {isTrends && (
                <TrendsScreen
                  t={t}
                  expenses={s.expenses}
                  categories={s.categories}
                  language={s.language}
                  currency={s.currency}
                  rates={s.rates}
                  numberFormat={s.numberFormat}
                  initialMonth={s.period === 'month' ? this.getRange()[0].slice(0, 7) : undefined}
                  onBack={this.goGraph}
                />
              )}
            </div>

            {s.deletedEntry && (
              <div className="cb-undo-banner">
                <span role="status">{t.entryDeleted}</span>
                <button type="button" onClick={this.undoDelete}>
                  {t.undoDelete}
                </button>
              </div>
            )}
            {/* ===== FIXED FOOTER ===== */}
            <AppFooter app={this} s={s} t={t} addButtonRef={this.addButtonRef} />
          </div>

          {s.toastMsg && (
            <div className={`cb-toast cb-toast-${s.toastVariant}`}>
              {s.toastVariant === 'error' ? '!' : '✓'} {s.toastMsg}
            </div>
          )}

          {s.showAdd && (
            <AddSheet
              t={t}
              isEditing={!!s.editingId}
              isClosing={s.sheetClosing}
              amount={s.addAmount}
              onAmountChange={this.onAmountInput}
              date={s.addDate}
              onDateChange={this.onDateInput}
              recurring={s.addRecurring}
              recurrenceFrequency={s.addRecurrenceFrequency}
              recurrenceEnd={s.addRecurrenceEnd}
              recurrencePreview={recurrencePreview}
              recurrenceInvalid={s.addRecurring && (!s.addRecurrenceEnd || s.addRecurrenceEnd < s.addDate)}
              onToggleRecurring={this.toggleRecurring}
              onRecurrenceFrequencyChange={this.setRecurrenceFrequency}
              onRecurrenceEndChange={this.onRecurrenceEndInput}
              selectedCategoryColor={v.selectedCatObj.color}
              selectedCategoryLabel={v.selectedCatLabel}
              categoryPickerOpen={s.categoryPickerOpen}
              onToggleCategoryPicker={this.toggleCategoryPicker}
              categoryPickerQuery={s.categoryPickerQuery}
              onCategoryPickerQueryChange={this.onCategoryPickerQueryInput}
              categoriesForPicker={categoriesForPicker}
              addingCategory={s.addingCategory}
              onStartNewCategory={this.startNewCategory}
              newCatName={s.newCatName}
              onNewCatNameChange={this.onNewCatNameInput}
              onConfirmNewCategory={this.confirmNewCategory}
              onCancelNewCategory={this.cancelNewCategory}
              note={s.addNote}
              onNoteChange={this.onNoteInput}
              noteSuggestions={noteSuggestions}
              onSelectNoteSuggestion={this.selectNoteSuggestion}
              onClose={this.requestCloseAdd}
              onSubmit={this.submitAdd}
            />
          )}

          {s.deleteModalId && <DeleteModal app={this} s={s} v={v} t={t} />}

          {s.deleteAllOpen && <DeleteAllModal app={this} s={s} t={t} />}
        </div>
      </div>
    );
  }
}
