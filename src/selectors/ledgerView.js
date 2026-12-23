import { MONTHS_BY_LANGUAGE, MONTHS } from '../data/i18n.js';
import { formatShortDate } from '../utils/date.js';
import { sumExpenses } from '../utils/money.js';
import { coinFace } from '../utils/coin.js';

function mkRow(app, r, catById, lang, cur, t) {
  const cat = catById[r.categoryId] || { id: 'other', name: 'Other', color: '#888' };
  const label = app.catLabel(cat);
  const isHovered = app.state.hoverCatId === cat.id;
  const isSwiping = app.state.swipingRowId === r.id;
  const offset = isSwiping ? app.state.swipeRowOffset : 0;
  return {
    id: r.id,
    catName: label,
    catInitial: label.charAt(0).toUpperCase(),
    catFace: coinFace(cat.color),
    note: r.note,
    hasNote: !!r.note,
    isRecurring: !!r.recurrence,
    recurrenceLabel: r.recurrence
      ? t[`repeats${r.recurrence.frequency[0].toUpperCase()}${r.recurrence.frequency.slice(1)}`]
      : '',
    amountParts: app.convertAndFormatParts(r.amount, cur),
    dateShort: formatShortDate(r.date, lang, MONTHS_BY_LANGUAGE, MONTHS),
    stampAnim: r.id === app.state.lastAddedId ? 'cbStampIn 0.35s ease-out' : 'none',
    requestDelete: (e) => {
      if (e && e.stopPropagation) e.stopPropagation();
      app.requestDelete(r.id);
    },
    requestEdit: () => app.requestEditEntry(r),
    swipeStart: (e) => app.rowSwipeStart(r.id, e),
    swipeMove: (e) => app.rowSwipeMove(r.id, e),
    swipeEnd: () => app.rowSwipeEnd(r.id),
    rowBg: isHovered ? 'rgba(181,67,46,0.12)' : '#f4ecd8',
    rowTransform: 'translateX(' + offset + 'px)' + (isHovered && !isSwiping ? ' scale(1.02)' : ''),
    rowTransition: isSwiping ? 'none' : 'transform 0.25s cubic-bezier(.34,1.56,.64,1), background 0.15s ease'
  };
}

export function buildGroupedList(app, filtered, catById, lang, cur, t) {
  const sortByDate = (rows, dir = 'desc') =>
    rows.slice().sort((a, b) => (dir === 'asc' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
  const sortByAmount = (rows, dir = 'desc') =>
    rows
      .slice()
      .sort((a, b) =>
        dir === 'asc'
          ? a.amount - b.amount || a.date.localeCompare(b.date)
          : b.amount - a.amount || b.date.localeCompare(a.date)
      );

  const grouping = app.state.listGrouping;
  if (grouping === 'category') {
    const byCat = new Map();
    sortByAmount(filtered, app.state.categorySortDir).forEach((e) => {
      if (!byCat.has(e.categoryId)) byCat.set(e.categoryId, []);
      byCat.get(e.categoryId).push(e);
    });
    return Array.from(byCat.entries())
      .map(([catId, rows]) => {
        const cat = catById[catId] || { id: 'other', name: 'Other' };
        const sum = sumExpenses(rows);
        return {
          key: catId,
          dateLabel: app.catLabel(cat),
          totalParts: app.convertAndFormatParts(sum, cur),
          showHeader: true,
          sortKey: sum,
          rows: rows.map((r) => ({ ...mkRow(app, r, catById, lang, cur, t), showDateInline: true }))
        };
      })
      .sort((a, b) => (app.state.categorySortDir === 'asc' ? a.sortKey - b.sortKey : b.sortKey - a.sortKey));
  }

  if (grouping === 'none') {
    return filtered.length
      ? [
          {
            key: 'all',
            dateLabel: '',
            showHeader: false,
            rows: sortByAmount(filtered, app.state.ungroupedSortDir).map((r) => ({
              ...mkRow(app, r, catById, lang, cur, t),
              showDateInline: true
            }))
          }
        ]
      : [];
  }

  const byDate = new Map();
  sortByDate(filtered, app.state.dateSortDir).forEach((e) => {
    if (!byDate.has(e.date)) byDate.set(e.date, []);
    byDate.get(e.date).push(e);
  });
  return Array.from(byDate.entries()).map(([date, rows]) => ({
    key: date,
    dateLabel: formatShortDate(date, lang, MONTHS_BY_LANGUAGE, MONTHS),
    showHeader: true,
    rows: rows.map((r) => ({ ...mkRow(app, r, catById, lang, cur, t), showDateInline: false }))
  }));
}
