import { useEffect, useMemo, useRef, useState } from 'react';
import { categoryLabel } from '../selectors/expenseData.js';
import { coinFace } from '../utils/coin.js';
import { fuzzyMatch } from '../utils/search.js';

function CategoryCoin({ option }) {
  return (
    <span
      className="cb-manager-coin cb-trends-filter-coin"
      style={{ background: coinFace(option.color) }}
      aria-hidden="true"
    >
      {option.id ? option.label.charAt(0).toUpperCase() : '✦'}
    </span>
  );
}

function FilterDialog({ options, selectedId, onSelect, onClose, t }) {
  const dialogRef = useRef(null);
  const [query, setQuery] = useState('');
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    const viewport = window.visualViewport;
    const updateViewport = () => {
      if (!viewport) return;
      dialog.style.setProperty('--cb-trends-dialog-height', Math.min(560, viewport.height * 0.76) + 'px');
      dialog.style.setProperty(
        '--cb-trends-dialog-bottom',
        Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) + 'px'
      );
      dialog.style.setProperty('--cb-trends-dialog-top', viewport.offsetTop + 'px');
    };
    updateViewport();
    viewport?.addEventListener('resize', updateViewport);
    viewport?.addEventListener('scroll', updateViewport);
    return () => {
      viewport?.removeEventListener('resize', updateViewport);
      viewport?.removeEventListener('scroll', updateViewport);
      dialog.close();
    };
  }, []);
  const visible = options.filter(
    (option) => !option.id || fuzzyMatch(query.trim().toLowerCase(), option.label.toLowerCase())
  );

  return (
    <dialog
      ref={dialogRef}
      className="cb-trends-filter-dialog"
      aria-labelledby="cb-trends-filter-heading"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="cb-trends-filter-body">
        <div className="cb-trends-filter-heading">
          <h2 id="cb-trends-filter-heading">{t.category}</h2>
          <button type="button" className="cb-trends-icon-button" aria-label={t.close} onClick={onClose}>
            ×
          </button>
        </div>
        <input
          type="search"
          className="cb-input"
          aria-label={t.searchCategories}
          placeholder={t.searchCategoriesPlaceholder}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className="cb-trends-filter-list">
          {visible.map((option) => (
            <button
              type="button"
              key={option.id}
              className="cb-trends-filter-option"
              onClick={() => onSelect(option.id)}
              aria-pressed={option.id === selectedId}
            >
              <CategoryCoin option={option} />
              <span className="cb-trends-filter-option-name">
                {option.label}
                {option.archived && <small>{t.archivedCategories}</small>}
              </span>
              {option.id === selectedId && (
                <span aria-hidden="true" className="cb-trends-filter-check">
                  ✓
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </dialog>
  );
}

export function TrendsCategoryFilter({ categories, language, selectedId, onSelect, t }) {
  const [open, setOpen] = useState(false);
  const options = useMemo(() => {
    const list = [...categories];
    if (!list.some((category) => category.id === 'other')) list.push({ id: 'other', name: 'Other', color: '#777' });
    return [
      { id: '', label: t.allCategories, color: '#99723a' },
      ...list
        .map((category) => ({ ...category, label: categoryLabel(category, language) }))
        .sort((a, b) => a.label.localeCompare(b.label, language))
    ];
  }, [categories, language, t.allCategories]);
  const selected = options.find((option) => option.id === selectedId) || options[0];

  return (
    <>
      <button
        type="button"
        className="cb-trends-filter"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t.category + ': ' + selected.label}
        onClick={() => setOpen(true)}
      >
        <CategoryCoin option={selected} />
        <span className="cb-trends-filter-option-name">
          <small>{t.category}</small>
          <strong>{selected.label}</strong>
        </span>
        <span className="cb-trends-filter-chevron" aria-hidden="true">
          ⌄
        </span>
      </button>
      {open && (
        <FilterDialog
          options={options}
          selectedId={selectedId}
          onSelect={(id) => {
            onSelect(id);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
          t={t}
        />
      )}
    </>
  );
}
