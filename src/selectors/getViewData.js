import { UI_TEXT } from '../data/i18n.js';
import { amountBandClass } from '../utils/amountBand.js';
import { buildAccentToggle } from './viewOptions.js';
import { buildGroupedList, buildGroupingOptions } from './ledgerView.js';
import { buildPieSegments } from './chartView.js';
import { buildCategoryPicker } from './categoryPickerView.js';
import { buildSettingsOptions } from './settingsView.js';

const directBuilders = {
  ledger: (app, domain, lang, cur, t) => ({
    groupedList: buildGroupedList(app, domain.filtered, domain.catById, lang, cur, t),
    groupingOptions: buildGroupingOptions(app, t)
  }),
  chart: (app, domain, cur) => buildPieSegments(app, domain.filtered, domain.catById, cur, domain.total),
  picker: (app, domain) => buildCategoryPicker(app, domain.catById),
  settings: (app, t) => buildSettingsOptions(app, t)
};

export function buildViewData(app, expenseData = app.getExpenseData(), builders = directBuilders, screenOnly = false) {
  const lang = app.state.language;
  const cur = app.state.currency;
  const t = UI_TEXT[lang] || UI_TEXT.en;
  const { catById, filtered, total } = expenseData;

  const query = (app.state.searchQuery || '').trim().toLowerCase();
  const isSearching = query.length > 0;
  const hasEntries = filtered.length > 0;

  const showLedger = !screenOnly || app.state.screen === 'home';
  const showChart = !screenOnly || app.state.screen === 'graph';
  const showSettings = !screenOnly || app.state.screen === 'settings';
  const showPicker = !screenOnly || app.state.showAdd;
  const ledger = showLedger ? builders.ledger(app, expenseData, lang, cur, t) : undefined;

  let chart;
  if (showChart) {
    const { pieSegments, hoverCat } = builders.chart(app, expenseData, cur);
    chart = {
      pieSegments,
      donutCenterLabel: hoverCat ? app.catLabel(hoverCat.cat) : t.totalSpent,
      donutCenterValue: app.convertAndFormat(hoverCat ? hoverCat.amt : total, cur, false),
      donutCenterCurrency: cur,
      donutCenterAmountBandClass: hoverCat ? '' : amountBandClass(total)
    };
  }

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

  const picker = showPicker ? builders.picker(app, expenseData) : undefined;

  const deleteModalId = app.state.deleteModalId;
  const deleteEntry = deleteModalId ? app.state.expenses.find((e) => e.id === deleteModalId) : null;
  const deleteCat = deleteEntry ? catById[deleteEntry.categoryId] || { id: 'other', name: 'Other' } : null;

  const settingsOptions = showSettings ? builders.settings(app, t) : undefined;

  return {
    lang,
    cur,
    t,
    catById,
    isSearching,
    filtered,
    hasEntries,
    ...ledger,
    ...chart,
    periods,
    ...picker,
    deleteEntry,
    deleteCat,
    ...settingsOptions,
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
  'lastAddedId',
  'addCategoryId',
  'editingId',
  'deleteModalId',
  'lastAction',
  'swipeDir'
];

function memoizeBuilder(build, dependenciesFor) {
  let previous;
  let result;
  return (...args) => {
    const dependencies = dependenciesFor(...args);
    if (!previous || dependencies.some((value, index) => value !== previous[index])) {
      result = build(...args);
      previous = dependencies;
    }
    return result;
  };
}

export function createViewDataSelector() {
  const builders = {
    ledger: memoizeBuilder(directBuilders.ledger, (app, domain) => [
      domain,
      app.state.language,
      app.state.currency,
      app.state.rates,
      app.state.numberFormat,
      app.state.listGrouping,
      app.state.dateSortDir,
      app.state.categorySortDir,
      app.state.ungroupedSortDir,
      app.state.hoverCatId,
      app.state.lastAddedId
    ]),
    chart: memoizeBuilder(directBuilders.chart, (app, domain) => [
      domain,
      app.state.language,
      app.state.currency,
      app.state.rates,
      app.state.numberFormat,
      app.state.hoverCatId
    ]),
    picker: memoizeBuilder(directBuilders.picker, (app) => [
      app.state.categories,
      app.state.language,
      app.state.addCategoryId,
      app.state.editingId,
      app.state.expenses
    ]),
    settings: memoizeBuilder(directBuilders.settings, (app) => [
      app.state.language,
      app.state.currency,
      app.state.numberFormat,
      app.state.rates,
      app.state.rateInputs
    ])
  };
  let previous;
  let result;
  return (app, screenOnly = false) => {
    // Domain identity includes categories, expenses, normalized search, language,
    // and freshly calculated calendar bounds, even when React state is unchanged.
    const domain = app.getExpenseData();
    const dependencies = [
      domain,
      screenOnly,
      screenOnly && app.state.screen,
      screenOnly && app.state.showAdd,
      ...VIEW_STATE_KEYS.map((key) => app.state[key])
    ];
    if (!previous || dependencies.some((value, i) => value !== previous[i])) {
      result = buildViewData(app, domain, builders, screenOnly);
      previous = dependencies;
    }
    return result;
  };
}
