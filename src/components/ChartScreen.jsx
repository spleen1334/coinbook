import { CurrencyBadge } from './CurrencyBadge.jsx';

export function ChartScreen({ anim, v, t, onOpenTrends }) {
  const selected = v.pieSegments.find((segment) => segment.selected);
  return (
    <div className="cb-chart-screen" style={{ animation: anim }}>
      <div className="cb-chart-hero">
        <div className="cb-chart-donut-wrap">
          <svg
            width="204"
            height="204"
            viewBox="0 0 100 100"
            aria-hidden="true"
            style={{
              transform: 'rotate(-90deg)',
              filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.2))',
              animation: 'cbPieIn 0.45s ease-out'
            }}
          >
            <circle cx="50" cy="50" r="38" fill="none" stroke="#dcd0ae" strokeWidth="19" />
            {v.pieSegments.map((seg) => (
              <circle
                key={seg.id}
                onClick={seg.onSelect}
                cx="50"
                cy="50"
                r="38"
                fill="none"
                stroke={seg.strokeColor}
                strokeWidth={seg.strokeWidth}
                strokeDasharray={seg.dasharray}
                strokeDashoffset={seg.dashoffset}
                strokeLinecap="butt"
                opacity={seg.opacity}
                style={{
                  cursor: 'pointer',
                  transition: 'stroke-width 0.15s ease, opacity 0.15s ease, stroke 0.15s ease',
                  animation: `cbSegFade 0.45s ease-out ${seg.delayMs}ms both`
                }}
              />
            ))}
          </svg>
          <div className="cb-donut-center">
            <div className="cb-donut-label">{v.donutCenterLabel}</div>
            <div className="cb-donut-value">
              <span
                className={`cb-donut-amount${v.donutCenterAmountBandClass ? ` ${v.donutCenterAmountBandClass}` : ''}`}
              >
                {v.donutCenterValue}
              </span>
              <CurrencyBadge currency={v.donutCenterCurrency} size="sm" />
            </div>
          </div>
        </div>
      </div>
      <div className="cb-chart-actions">
        <button type="button" className="cb-chart-action cb-trends-launch" onClick={onOpenTrends}>
          <span className="cb-trends-launch-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path
                d="M3 15.5h14M4.5 12v2M8 9v5M11.5 11v3M15 5.5V14"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="m4 8 4-3 4 1 4-4"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span>{t.spendingTrends}</span>
          <span className="cb-trends-launch-arrow" aria-hidden="true">
            ›
          </span>
        </button>
        {selected && (
          <button type="button" className="cb-btn-outline cb-chart-action" onClick={selected.onViewEntries}>
            {t.viewCategoryEntries}
          </button>
        )}
      </div>
      <div className="cb-chart-list">
        {!v.hasEntries && <div className="cb-empty cb-chart-empty">{t.nothingToChart}</div>}
        {v.pieSegments.map((seg) => (
          <button
            type="button"
            key={seg.id}
            className="cb-legend-row"
            onClick={seg.onSelect}
            aria-pressed={seg.selected}
            style={{ background: seg.legendBg, opacity: seg.legendOpacity }}
          >
            <span className="cb-coin-legend-face" style={{ background: seg.face }}>
              <span className="cb-coin-legend-rim" />
              <span className="cb-coin-legend-letter">{seg.initial}</span>
            </span>
            <span className="cb-legend-name">{seg.name}</span>
            <span className="cb-legend-percent">{seg.pctStr}</span>
            <span className="cb-legend-amount">{seg.amountParts.amount}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
