import React from 'react';
import { LedgerRow } from './LedgerRow.jsx';
import { GroupIcon } from './PeriodIcon.jsx';

export const LedgerScreen = React.memo(function LedgerScreen({ swipeTick, anim, groupingOptions, groupedList, t }) {
  return (
    <div>
      <div className="cb-group-row">
        {groupingOptions.map((g) => (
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
        {groupedList.length ? (
          groupedList.map((grp) => (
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
                <LedgerRow key={row.id} row={row} t={t} />
              ))}
            </React.Fragment>
          ))
        ) : (
          <div className="cb-empty">{t.noEntries}</div>
        )}
      </div>
    </div>
  );
});
