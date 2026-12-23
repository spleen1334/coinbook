import { memo, useMemo, useState } from 'react';
import { MONTHS, MONTHS_BY_LANGUAGE } from '../data/i18n.js';
import { categoryLabel } from '../selectors/expenseData.js';
import { buildSpendingTrends, shiftTrendMonth } from '../selectors/spendingTrends.js';
import { convertAndFormat } from '../utils/format.js';
import { coinFace } from '../utils/coin.js';
import { isoOf } from '../utils/date.js';
import { TrendsCategoryFilter } from './TrendsCategoryFilter.jsx';

function monthLabel(month, language) {
  const [year, number] = month.split('-');
  const names = MONTHS_BY_LANGUAGE[language] || MONTHS;
  return names[Number(number) - 1] + ' ' + year;
}

function sizeFor(amount, maximum) {
  return maximum ? (amount / maximum) * 100 + '%' : '0%';
}

function ComparisonLegend({ previousLabel, currentLabel }) {
  return (
    <div className="cb-trends-legend">
      <span>
        <i className="cb-trends-legend-key cb-trends-previous" aria-hidden="true" />
        {previousLabel}
      </span>
      <span>
        <i className="cb-trends-legend-key cb-trends-current" aria-hidden="true" />
        {currentLabel}
      </span>
    </div>
  );
}

function Change({ change, changePercent, format, percentFormat, t }) {
  const color = change > 0 ? 'cb-trends-up' : change < 0 ? 'cb-trends-down' : 'cb-trends-neutral';
  return (
    <div className={'cb-trends-change ' + color}>
      <strong>
        {change > 0 ? '+' : ''}
        {format(change)}
      </strong>
      {changePercent !== null ? (
        <span>{percentFormat.format(changePercent / 100)}</span>
      ) : change > 0 ? (
        <span>{t.noPreviousSpending}</span>
      ) : null}
    </div>
  );
}

function MonthlyChart({ data, month, language, format, onSelect }) {
  const maximum = Math.max(0, ...data.months.map((item) => item.amount));
  return (
    <div className="cb-trends-months cb-trends-monthly-chart">
      {data.months.map((item) => (
        <button
          key={item.month}
          type="button"
          className="cb-trends-bar-row"
          aria-label={monthLabel(item.month, language) + ': ' + format(item.amount)}
          title={monthLabel(item.month, language) + ': ' + format(item.amount)}
          aria-pressed={item.month === month}
          disabled={item.month < '0100-01'}
          onClick={() => onSelect(item.month)}
        >
          <span className="cb-trends-column-track" aria-hidden="true">
            <span
              className={'cb-trends-column ' + (item.month === month ? 'cb-trends-current' : 'cb-trends-previous')}
              style={{ height: sizeFor(item.amount, maximum) }}
            />
          </span>
          <span className="cb-trends-column-label">
            {monthLabel(item.month, language).split(' ')[0]}
            <small>’{item.month.slice(2, 4)}</small>
          </span>
        </button>
      ))}
    </div>
  );
}

function YearlyChart({ data, language, format, previousLabel, currentLabel, t }) {
  const maximum = Math.max(0, ...data.months.flatMap((item) => [item.amount, item.previous]));
  return (
    <>
      <ComparisonLegend previousLabel={previousLabel} currentLabel={currentLabel} />
      <div className="cb-trends-months cb-trends-yearly-chart">
        {data.months.map((item) => (
          <div
            key={item.month}
            className="cb-trends-year-group"
            role="img"
            aria-label={
              monthLabel(item.month, language).split(' ')[0] +
              ', ' +
              previousLabel +
              ': ' +
              format(item.previous) +
              ', ' +
              currentLabel +
              ': ' +
              format(item.amount)
            }
          >
            <span className="cb-trends-column-track" aria-hidden="true">
              <span
                className="cb-trends-column cb-trends-previous"
                style={{ height: sizeFor(item.previous, maximum) }}
              />
              <span className="cb-trends-column cb-trends-current" style={{ height: sizeFor(item.amount, maximum) }} />
            </span>
            <span className="cb-trends-column-label" aria-hidden="true">
              {item.month.slice(5)}
            </span>
          </div>
        ))}
      </div>
      <details className="cb-trends-month-details">
        <summary>{t.monthlyTotals}</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">{t.periodMonth}</th>
              <th scope="col">{previousLabel}</th>
              <th scope="col">{currentLabel}</th>
            </tr>
          </thead>
          <tbody>
            {data.months.map((item) => (
              <tr key={item.month}>
                <th scope="row">{monthLabel(item.month, language).split(' ')[0]}</th>
                <td>{format(item.previous)}</td>
                <td>{format(item.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

function CategoryComparison({ data, language, format, percentFormat, previousLabel, currentLabel, t }) {
  const maximum = data.rows.reduce((max, row) => Math.max(max, row.current, row.previous), 0);
  return (
    <section className="cb-trends-comparison">
      <h2 className="cb-section-label cb-trends-heading">{t.categoryComparison}</h2>
      {data.rows.length === 0 ? (
        <p className="cb-empty cb-trends-empty">{t.noTrendExpenses}</p>
      ) : (
        <div className="cb-trends-card">
          <ComparisonLegend previousLabel={previousLabel} currentLabel={currentLabel} />
          {data.rows.map((row) => {
            const name = categoryLabel(row.category, language);
            return (
              <article key={row.category.id} className="cb-trends-category-row">
                <div className="cb-trends-category-heading">
                  <span
                    className="cb-coin-legend-face"
                    style={{ background: coinFace(row.category.color) }}
                    aria-hidden="true"
                  >
                    <span className="cb-coin-legend-rim" />
                    <span className="cb-coin-legend-letter">{name.charAt(0).toUpperCase()}</span>
                  </span>
                  <h3>{name}</h3>
                  <Change
                    change={row.change}
                    changePercent={row.changePercent}
                    format={format}
                    percentFormat={percentFormat}
                    t={t}
                  />
                </div>
                {[
                  [previousLabel, row.previous, 'cb-trends-previous'],
                  [currentLabel, row.current, 'cb-trends-current']
                ].map(([label, amount, className]) => (
                  <div className="cb-trends-comparison-line" key={label}>
                    <span className="cb-trends-comparison-track" aria-hidden="true">
                      <span className={className} style={{ width: sizeFor(amount, maximum) }} />
                    </span>
                    <span className="cb-trends-comparison-value">
                      <span className="cb-trends-visually-hidden">{label}: </span>
                      {format(amount)}
                    </span>
                  </div>
                ))}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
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
  const [mode, setMode] = useState('month');
  const [selectedId, setSelectedId] = useState('');
  const yearly = mode === 'year';
  const offset = yearly ? 12 : 1;
  const categoryId = selectedId || null;
  const data = useMemo(
    () => buildSpendingTrends(expenses, categories, month, categoryId, mode),
    [expenses, categories, month, categoryId, mode]
  );
  const format = (amount) => convertAndFormat(amount, currency, rates, numberFormat);
  const percentFormat = useMemo(
    () => new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' }),
    [language]
  );
  const previousMonth = shiftTrendMonth(month, -offset);
  const currentLabel = yearly ? month.slice(0, 4) : monthLabel(month, language);
  const previousLabel = yearly ? previousMonth.slice(0, 4) : monthLabel(previousMonth, language);
  const isCurrent = yearly ? month.slice(0, 4) === currentMonth.slice(0, 4) : month === currentMonth;

  return (
    <section className="cb-trends-screen" aria-labelledby="cb-trends-title">
      <header className="cb-trends-top">
        <button type="button" className="cb-trends-back" onClick={onBack}>
          ‹ {t.navChart}
        </button>
        <h1 id="cb-trends-title">{t.spendingTrends}</h1>
      </header>
      <div className="cb-trends-switch" role="group" aria-label={t.trendsMode}>
        <button type="button" aria-pressed={!yearly} onClick={() => setMode('month')}>
          {t.monthOnMonth}
        </button>
        <button type="button" aria-pressed={yearly} onClick={() => setMode('year')}>
          {t.yearOnYear}
        </button>
      </div>
      <div className="cb-trends-month-nav">
        <button
          type="button"
          className="cb-trends-icon-button"
          aria-label={yearly ? t.previousYear : t.previousMonth}
          disabled={yearly ? month.slice(0, 4) <= '0100' : month <= '0100-01'}
          onClick={() => setMonth((value) => shiftTrendMonth(value, -offset))}
        >
          ‹
        </button>
        <div className="cb-trends-period">
          <span className="cb-trends-month" aria-live="polite">
            {currentLabel}
          </span>
          {!isCurrent && (
            <button type="button" className="cb-trends-reset" onClick={() => setMonth(currentMonth)}>
              {yearly ? t.currentYear : t.currentMonth}
            </button>
          )}
        </div>
        <button
          type="button"
          className="cb-trends-icon-button"
          aria-label={yearly ? t.nextYear : t.nextMonth}
          disabled={yearly ? month.slice(0, 4) >= '9999' : month >= '9999-12'}
          onClick={() => setMonth((value) => shiftTrendMonth(value, offset))}
        >
          ›
        </button>
      </div>
      <TrendsCategoryFilter
        categories={categories}
        language={language}
        selectedId={selectedId}
        onSelect={setSelectedId}
        t={t}
      />
      <div className="cb-trends-card cb-trends-summary">
        <div className="cb-trends-totals">
          <div>
            <span>{previousLabel}</span>
            <strong>{format(data.previous)}</strong>
          </div>
          <div>
            <span>{currentLabel}</span>
            <strong>{format(data.current)}</strong>
          </div>
        </div>
        <div className="cb-trends-summary-change">
          <span>{yearly ? t.yearlyChange : t.monthlyChange}</span>
          <Change
            change={data.change}
            changePercent={data.changePercent}
            format={format}
            percentFormat={percentFormat}
            t={t}
          />
        </div>
      </div>
      <p className="cb-trends-note">{t.trendsDateNote}</p>
      <section className="cb-trends-chart cb-trends-card">
        <h2 className="cb-section-label cb-trends-heading">{yearly ? t.yearlyTrend : t.sixMonthTrend}</h2>
        {yearly ? (
          <YearlyChart
            data={data}
            language={language}
            format={format}
            previousLabel={previousLabel}
            currentLabel={currentLabel}
            t={t}
          />
        ) : (
          <MonthlyChart data={data} month={month} language={language} format={format} onSelect={setMonth} />
        )}
      </section>
      <CategoryComparison
        data={data}
        language={language}
        format={format}
        percentFormat={percentFormat}
        previousLabel={previousLabel}
        currentLabel={currentLabel}
        t={t}
      />
    </section>
  );
});
