export function SearchPopup({ app, s, v, t, inert }) {
  return (
    <>
      <div className="cb-scrim cb-scrim-invisible" inert={inert} onClick={app.closeSearch} />
      <div
        className="cb-search-popup"
        inert={inert}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            app.closeSearch();
          }
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input
            type="search"
            aria-label={t.searchExpenses}
            placeholder={t.searchExpensesPlaceholder}
            value={s.searchQuery}
            onChange={app.onSearchInput}
            autoFocus
            className="cb-input cb-input-pill"
          />
          <button type="button" className="cb-round-btn hover-delete" onClick={app.closeSearch} aria-label={t.close}>
            ✕
          </button>
        </div>
        {v.isSearching && (
          <div style={{ fontSize: 10.5, letterSpacing: 1, color: '#8a7355', marginTop: 8, paddingLeft: 4 }}>
            {v.filtered.length} {v.filtered.length === 1 ? 'result' : 'results'}
          </div>
        )}
      </div>
    </>
  );
}
