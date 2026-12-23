export function SearchPopup({ app, s, v, t }) {
  return (
    <>
      <div
        className="cb-search-popup"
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
          <div
            role="status"
            style={{ fontSize: 10.5, letterSpacing: 1, color: '#8a7355', marginTop: 8, paddingLeft: 4 }}
          >
            {t.searchResultCount.replace('{count}', v.filtered.length)}
          </div>
        )}
      </div>
    </>
  );
}
