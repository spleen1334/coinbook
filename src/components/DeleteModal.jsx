import { MONTHS_BY_LANGUAGE, MONTHS } from '../data/i18n.js';
import { formatShortDate } from '../utils/date.js';

export function DeleteModal({ app, s, v, t }) {
  return (
    <>
      <div className="cb-scrim" onClick={app.cancelDeleteModal} />
      <div
        className="cb-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cb-delete-title"
        aria-describedby="cb-delete-entry"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            app.cancelDeleteModal();
          }
        }}
      >
        <div id="cb-delete-title" className="cb-modal-title">
          {t.voidPrompt}
        </div>
        <div id="cb-delete-entry">
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 2 }}>
            {v.deleteCat ? app.catLabel(v.deleteCat) : ''} —{' '}
            {v.deleteEntry ? app.convertAndFormat(v.deleteEntry.amount, s.currency) : ''}
          </div>
          <div style={{ fontSize: 12, color: '#8a7355', marginBottom: 18 }}>
            {v.deleteEntry ? formatShortDate(v.deleteEntry.date, s.language, MONTHS_BY_LANGUAGE, MONTHS) : ''}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="cb-modal-btn cb-modal-btn-danger hover-lift"
            onClick={app.confirmDeleteModal}
          >
            {t.yes}
          </button>
          <button
            type="button"
            className="cb-modal-btn cb-modal-btn-outline hover-lift"
            onClick={app.cancelDeleteModal}
            autoFocus
          >
            {t.no}
          </button>
        </div>
      </div>
    </>
  );
}
