import { memo, useMemo, useState } from 'react';
import { MONTHS, MONTHS_BY_LANGUAGE } from '../data/i18n.js';
import { categoryLabel } from '../selectors/expenseData.js';
import { buildSpendingTrends, shiftTrendMonth } from '../selectors/spendingTrends.js';
import { convertAndFormat } from '../utils/format.js';
import { isoOf } from '../utils/date.js';

function monthLabel(month, language) {
  const [year, number] = month.split('-');
  const names = MONTHS_BY_LANGUAGE[language] || MONTHS;
  return names[Number(number) - 1] + ' ' + year;
}

export const TrendsScreen = memo(function TrendsScreen({
  t,
  expenses,
  categories,
  language,
  currency,
  rates,
  numberFormat,
  initialMonth,
  onBack
}) {
  const currentMonth = isoOf(new Date()).slice(0, 7);
  const [month, setMonth] = useState(initialMonth || currentMonth);
  const [selectedId, setSelectedId] = useState('');
  const categoryId = selectedId || null;
  const data = useMemo(
    () => buildSpendingTrends(expenses, categories, month, categoryId),
    [expenses, categories, month, categoryId]
  );
  const options = useMemo(() => {
    const list = [...categories];
    if (!list.some((category) => category.id === 'other')) list.push({ id: 'other', name: 'Other' });
    return list
      .map((category) => ({ id: category.id, label: categoryLabel(category, language) }))
      .sort((a, b) => a.label.localeCompare(b.label, language));
  }, [categories, language]);
  const format = (amount) => convertAndFormat(amount, currency, rates, numberFormat);
  const signedFormat = (amount) => (amount > 0 ? '+' : '') + format(amount);
  const maximum = Math.max(0, ...data.months.map((item) => item.amount));
  const previousMonth = shiftTrendMonth(month, -1);

  return (
    <section className="cb-trends-screen" aria-labelledby="cb-trends-title">
      <button type="button" className="cb-btn-outline cb-trends-back" onClick={onBack}>
        ‹ {t.navChart}
      </button>
      <h1 className="cb-settings-title" id="cb-trends-title">
        {t.spendingTrends}
      </h1>
      <div className="cb-trends-month-nav">
        <button
          type="button"
          className="cb-btn-outline"
          aria-label={t.previousMonth}
          disabled={month <= '0100-01'}
          onClick={() => setMonth((value) => shiftTrendMonth(value, -1))}
        >
          ‹
        </button>
        <span className="cb-trends-month" aria-live="polite">
          {monthLabel(month, language)}
        </span>
        <button
          type="button"
          className="cb-btn-outline"
          aria-label={t.nextMonth}
          disabled={month >= '9999-12'}
          onClick={() => setMonth((value) => shiftTrendMonth(value, 1))}
        >
          ›
        </button>
      </div>
      {month !== currentMonth && (
        <button type="button" className="cb-trends-reset" onClick={() => setMonth(currentMonth)}>
          {t.currentMonth}
        </button>
      )}
      <div className="cb-trends-category">
        <label htmlFor="cb-trends-category">{t.category}</label>
        <select
          id="cb-trends-category"
          className="cb-input"
          value={selectedId}
          onChange={(event) => setSelectedId(event.target.value)}
        >
          <option value="">{t.allCategories}</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <p className="cb-trends-note">{t.trendsDateNote}</p>
      <div className="cb-panel cb-trends-summary">
        <div>
          <span>{monthLabel(previousMonth, language)}</span>
          <strong>{format(data.previous)}</strong>
        </div>
        <div>
          <span>{monthLabel(month, language)}</span>
          <strong>{format(data.current)}</strong>
        </div>
        <div className="cb-trends-change">
          <span>{t.monthlyChange}</span>
          <strong className={data.change > 0 ? 'cb-trends-up' : data.change < 0 ? 'cb-trends-down' : ''}>
            {signedFormat(data.change)}
          </strong>
        </div>
      </div>
      <h2 className="cb-section-label cb-trends-heading">{t.sixMonthTrend}</h2>
      <div className="cb-panel cb-trends-months">
        {data.months.map((item) => (
          <div key={item.month} className="cb-trends-bar-row">
            <span>{monthLabel(item.month, language)}</span>
            <strong>{format(item.amount)}</strong>
            <div className="cb-trends-track" aria-hidden="true">
              <div
                className={item.month === month ? 'cb-trends-bar cb-trends-bar-current' : 'cb-trends-bar'}
                style={{ width: maximum ? (item.amount / maximum) * 100 + '%' : 0 }}
              />
            </div>
          </div>
        ))}
      </div>
      <h2 className="cb-section-label cb-trends-heading">{t.categoryComparison}</h2>
      {data.rows.length === 0 ? (
        <p className="cb-empty">{t.noTrendExpenses}</p>
      ) : (
        <div className="cb-trends-comparison">
          {data.rows.map((row) => (
            <article key={row.category.id} className="cb-panel cb-trends-category-row">
              <h3>
                <span className="cb-trends-dot" style={{ background: row.category.color }} aria-hidden="true" />
                {categoryLabel(row.category, language)}
              </h3>
              <dl>
                <div>
                  <dt>{monthLabel(previousMonth, language)}</dt>
                  <dd>{format(row.previous)}</dd>
                </div>
                <div>
                  <dt>{monthLabel(month, language)}</dt>
                  <dd>{format(row.current)}</dd>
                </div>
                <div>
                  <dt>{t.monthlyChange}</dt>
                  <dd className={row.change > 0 ? 'cb-trends-up' : row.change < 0 ? 'cb-trends-down' : ''}>
                    {signedFormat(row.change)}
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      )}
    </section>
  );
});
