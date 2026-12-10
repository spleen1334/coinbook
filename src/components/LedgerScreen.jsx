import React from 'react';
import { GroupIcon } from './PeriodIcon.jsx';

export function LedgerScreen({ swipeTick, anim, v, t }) {
  return (
    <div>
      <div className="cb-group-row">
        {v.groupingOptions.map((g) => (
          <button
            key={g.id}
            type="button"
            className="cb-group-tab hover-lift"
            onClick={g.select}
            aria-pressed={g.active}
            aria-label={
              g.active ? `${g.label}, ${g.direction === 'desc' ? t.sortDescending : t.sortAscending}` : undefined
            }
            style={{ border: g.border, background: g.bg, color: g.fg, boxShadow: g.shadow }}
          >
            <GroupIcon id={g.id} />
            <span>
              {g.label}
              {g.active && <span aria-hidden="true">{g.direction === 'desc' ? ' ↓' : ' ↑'}</span>}
            </span>
          </button>
        ))}
      </div>

      <div key={swipeTick} className="cb-ledger-entries" style={{ animation: anim }}>
        {v.hasEntries ? (
          v.groupedList.map((grp) => (
            <React.Fragment key={grp.key}>
              {grp.showHeader && (
                <div className="cb-group-header">
                  <div className="cb-group-bar" />
                  <div className="cb-group-title">
                    <div className="cb-group-label">{grp.dateLabel}</div>
                    {grp.totalParts && <div className="cb-group-total">{grp.totalParts.amount}</div>}
                  </div>
                  <div className="cb-group-rule" />
                </div>
              )}
              {grp.rows.map((row) => (
                <div key={row.id} className="cb-row-outer">
                  <div className="cb-row-delete-bg" aria-hidden="true">
                    <span>✕</span>
                  </div>
                  <div
                    className="cb-row hover-lift press-96"
                    onClick={(event) => {
                      if (event.target === event.currentTarget) row.requestEdit();
                    }}
                    onTouchStart={row.swipeStart}
                    onTouchMove={row.swipeMove}
                    onTouchEnd={row.swipeEnd}
                    style={{
                      background: row.rowBg,
                      transform: row.rowTransform,
                      animation: row.stampAnim,
                      transition: row.rowTransition
                    }}
                  >
                    <button
                      type="button"
                      className="cb-row-edit"
                      onClick={row.requestEdit}
                      aria-label={[
                        t.editEntry,
                        row.catName,
                        row.amountParts.amount,
                        row.dateShort,
                        row.recurrenceLabel,
                        row.note
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    >
                      <span className="cb-coin-badge-ring" aria-hidden="true">
                        <span className="cb-coin-badge-face" style={{ background: row.catFace }}>
                          <span className="cb-coin-badge-rim" />
                          <span className="cb-coin-badge-letter">{row.catInitial}</span>
                        </span>
                      </span>
                      <span style={{ flex: 1, minWidth: 0, display: 'grid' }}>
                        <span className="cb-row-category">
                          <span>{row.catName}</span>
                          {row.isRecurring && (
                            <span
                              className="cb-row-recurrence"
                              role="img"
                              aria-label={row.recurrenceLabel}
                              title={row.recurrenceLabel}
                            >
                              <img
                                className="cb-row-recurrence-icon"
                                src={`${import.meta.env.BASE_URL}icons/recurring-payment.png`}
                                alt=""
                                aria-hidden="true"
                              />
                            </span>
                          )}
                        </span>
                        {row.showDateInline && <span style={{ fontSize: 11, color: '#a8987a' }}>{row.dateShort}</span>}
                        {row.hasNote && <span style={{ fontSize: 12, color: '#7a6a55' }}>{row.note}</span>}
                      </span>
                      <span className="cb-row-amount">
                        <span>{row.amountParts.amount}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="cb-round-btn cb-round-btn-sm hover-delete press-96"
                      aria-label={`${t.deleteEntry}, ${row.catName}, ${row.amountParts.amount}, ${row.dateShort}`}
                      onClick={row.requestDelete}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </React.Fragment>
          ))
        ) : (
          <div className="cb-empty">{t.noEntries}</div>
        )}
      </div>
    </div>
  );
}
