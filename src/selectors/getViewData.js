import { UI_TEXT } from '../data/i18n.js';
import { amountBandClass } from '../utils/amountBand.js';
import { buildAccentToggle, buildPillToggle } from './viewOptions.js';
import { buildGroupedList } from './ledgerView.js';
import { buildPieSegments } from './chartView.js';
import { buildCategoryPicker } from './categoryPickerView.js';
import { buildSettingsOptions } from './settingsView.js';

export function buildViewData(app, expenseData = app.getExpenseData()) {
  const lang = app.state.language;
  const cur = app.state.currency;
  const t = UI_TEXT[lang] || UI_TEXT.en;
  const { catById, filtered, total } = expenseData;

  const query = (app.state.searchQuery || '').trim().toLowerCase();
  const isSearching = query.length > 0;
  const hasEntries = filtered.length > 0;

  const groupedList = buildGroupedList(app, filtered, catById, lang, cur, t);
  const { pieSegments, hoverCat } = buildPieSegments(app, filtered, catById, cur, total);
  const donutCenterLabel = hoverCat ? app.catLabel(hoverCat.cat) : t.totalSpent;
  const donutCenterValue = hoverCat
    ? app.convertAndFormat(hoverCat.amt, cur, false)
    : app.convertAndFormat(total, cur, false);
  const donutCenterCurrency = cur;
  const donutCenterAmountBandClass = hoverCat ? '' : amountBandClass(total);

  const periods = buildAccentToggle(
    [
      { id: 'day', label: t.periodDay },
      { id: 'week', label: t.periodWeek },
      { id: 'month', label: t.periodMonth },
      { id: 'year', label: t.periodYear }
    ],
    app.state.period,
    (id) => () => app.selectPeriod(id),
    { activeBorderWidth: 2.5, activeShadowWidth: 3, includeScale: true }
  );

  const { listGrouping, dateSortDir, categorySortDir, ungroupedSortDir } = app.state;
  const groupingOptionsBase = [
    { id: 'date', label: t.date, direction: dateSortDir },
    { id: 'category', label: t.category, direction: categorySortDir },
    { id: 'none', label: t.amount, direction: ungroupedSortDir }
  ].map((o) => ({ ...o, active: o.id === listGrouping }));
  const groupingOptions = buildAccentToggle(groupingOptionsBase, listGrouping, (id) => () => app.setListGrouping(id), {
    activeBorderWidth: 2,
    activeShadowWidth: 2,
    includeScale: false
  });

  const { categoriesForPicker, selectedCatObj, selectedCatLabel } = buildCategoryPicker(app, catById);

  const languageOptions = buildPillToggle(
    [
      { id: 'en', label: 'EN' },
      { id: 'sr', label: 'СР' },
      { id: 'ru', label: 'РУ' }
    ],
    lang,
    (id) => () => app.setLanguage(id)
  );

  const currencyOptions = buildPillToggle(
    [
      { id: 'RSD', label: 'RSD' },
      { id: 'EUR', label: '€ EUR' },
      { id: 'USD', label: '$ USD' },
      { id: 'RUB', label: '₽ RUB' },
      { id: 'CNY', label: '¥ CNY' }
    ],
    cur,
    (id) => () => app.setCurrency(id)
  );

  const deleteModalId = app.state.deleteModalId;
  const deleteEntry = deleteModalId ? app.state.expenses.find((e) => e.id === deleteModalId) : null;
  const deleteCat = deleteEntry ? catById[deleteEntry.categoryId] || { id: 'other', name: 'Other' } : null;

  const settingsOptions = buildSettingsOptions(app, t);
  const rateOptions = ['USD', 'EUR', 'RUB', 'CNY'].map((code) => ({
    code,
    value: Object.prototype.hasOwnProperty.call(app.state.rateInputs || {}, code)
      ? app.state.rateInputs[code]
      : (1 / app.state.rates[code]).toFixed(2),
    onChange: (e) => app.setRate(code, e),
    onBlur: () => app.finishRateEditing(code)
  }));

  return {
    lang,
    cur,
    t,
    catById,
    isSearching,
    filtered,
    hasEntries,
    groupedList,
    pieSegments,
    periods,
    groupingOptions,
    donutCenterLabel,
    donutCenterValue,
    donutCenterCurrency,
    donutCenterAmountBandClass,
    categoriesForPicker,
    selectedCatObj,
    selectedCatLabel,
    languageOptions,
    currencyOptions,
    deleteEntry,
    deleteCat,
    ...settingsOptions,
    rateOptions,
    contentAnim:
      app.state.lastAction === 'toHome'
        ? 'cbLedgerIn 0.55s cubic-bezier(.22,1,.36,1)'
        : app.state.lastAction === 'toGraph'
          ? 'cbChartIn 0.5s cubic-bezier(.22,1,.36,1)'
          : app.state.swipeDir > 0
            ? 'cbSlideInLeft 0.42s cubic-bezier(.2,.8,.3,1)'
            : app.state.swipeDir < 0
              ? 'cbSlideInRight 0.42s cubic-bezier(.2,.8,.3,1)'
              : 'cbFadeSlide 0.38s cubic-bezier(.2,.8,.3,1)'
  };
}

// Only state read by the model belongs here. Animation totals, bursts, and toast
// state render outside this model; callbacks invoke live App methods/state.
const VIEW_STATE_KEYS = [
  'language',
  'currency',
  'rates',
  'numberFormat',
  'rateInputs',
  'period',
  'listGrouping',
  'dateSortDir',
  'categorySortDir',
  'ungroupedSortDir',
  'hoverCatId',
  'swipingRowId',
  'swipeRowOffset',
  'lastAddedId',
  'addCategoryId',
  'deleteModalId',
  'lastAction',
  'swipeDir'
];

export function createViewDataSelector() {
  let previous;
  let result;
  return (app) => {
    // Domain identity includes categories, expenses, normalized search, language,
    // and freshly calculated calendar bounds, even when React state is unchanged.
    const domain = app.getExpenseData();
    const dependencies = [domain, ...VIEW_STATE_KEYS.map((key) => app.state[key])];
    if (!previous || dependencies.some((value, i) => value !== previous[i])) {
      result = buildViewData(app, domain);
      previous = dependencies;
    }
    return result;
  };
}
