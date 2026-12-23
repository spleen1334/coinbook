import { useRef, useState } from 'react';

export function LedgerRow({ row, t }) {
  const gesture = useRef(null);
  const [offset, setOffset] = useState(0);
  const [active, setActive] = useState(false);
  const startSwipe = (event) => {
    const touch = event.touches[0];
    gesture.current = { x: touch.clientX, y: touch.clientY, offset: 0 };
    setActive(true);
    setOffset(0);
  };
  const moveSwipe = (event) => {
    const start = gesture.current;
    if (!start) return;
    const touch = event.touches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    start.offset = Math.abs(dx) > Math.abs(dy) ? Math.max(-90, Math.min(dx, 0)) : 0;
    setOffset(start.offset);
  };
  const cancelSwipe = () => {
    gesture.current = null;
    setOffset(0);
    setActive(false);
  };
  const endSwipe = () => {
    const shouldDelete = gesture.current?.offset < -60;
    cancelSwipe();
    if (shouldDelete) row.requestDelete();
  };

  return (
    <div className="cb-row-outer">
      <div className="cb-row-delete-bg" aria-hidden="true">
        <span>✕</span>
      </div>
      <div
        className="cb-row hover-lift press-96"
        onClick={(event) => {
          if (event.target === event.currentTarget) row.requestEdit();
        }}
        onTouchStart={startSwipe}
        onTouchMove={moveSwipe}
        onTouchEnd={endSwipe}
        onTouchCancel={cancelSwipe}
        style={{
          background: row.rowBg,
          transform: `translateX(${offset}px)${row.isHovered && !active ? ' scale(1.02)' : ''}`,
          animation: row.stampAnim,
          transition: active ? 'none' : 'transform 0.25s cubic-bezier(.34,1.56,.64,1), background 0.15s ease'
        }}
      >
        <button
          type="button"
          className="cb-row-edit"
          onClick={row.requestEdit}
          aria-label={[t.editEntry, row.catName, row.amountParts.amount, row.dateShort, row.recurrenceLabel, row.note]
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
  );
}
