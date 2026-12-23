import { useEffect, useRef, useState } from 'react';
import { categoryColorHex, coinFace } from '../utils/coin.js';
import { MAX_CATEGORY_NAME_LENGTH } from '../utils/validate.js';

const SWATCHES = [
  '#b5432e',
  '#a66a22',
  '#7d7024',
  '#3b714a',
  '#2f6b65',
  '#4666a8',
  '#405080',
  '#66527b',
  '#884565',
  '#815d40',
  '#626766',
  '#2c2416'
];

function CategoryEditor({ category, categories, count, labelFor, t, onSave, onArchive, onMerge, onBack }) {
  const originalLabel = labelFor(category);
  const [name, setName] = useState(originalLabel);
  const [color, setColor] = useState(() => categoryColorHex(category.color));
  const [targetId, setTargetId] = useState('');
  const [error, setError] = useState(null);
  const targets = categories.filter((item) => item.id !== category.id);

  function save(event) {
    event.preventDefault();
    const result = onSave(category.id, name.trim() === originalLabel ? category.name : name, color);
    if (result) setError(result);
    else onBack();
  }

  function merge() {
    const target = targets.find((item) => item.id === targetId);
    if (!target) return;
    if (
      !window.confirm(
        t.mergeCategoryConfirm
          .replace('{source}', originalLabel)
          .replace('{target}', labelFor(target))
          .replace('{count}', count)
      )
    )
      return;
    const result = onMerge(category.id, target.id);
    if (result) setError(result);
    else onBack();
  }

  return (
    <>
      <div className="cb-category-manager-heading">
        <span className="cb-manager-coin" aria-hidden="true" style={{ background: coinFace(color) }}>
          {name.trim().charAt(0).toUpperCase() || '?'}
        </span>
        <div>
          <h2>{originalLabel}</h2>
          <span>{t.categoryEntryCount.replace('{count}', count)}</span>
          {category.archived && <span> · {t.archivedCategories}</span>}
        </div>
      </div>
      <form className="cb-panel cb-category-manager-form" onSubmit={save}>
        <label htmlFor="cb-category-name">{t.categoryName}</label>
        <input
          id="cb-category-name"
          className="cb-input"
          value={name}
          maxLength={MAX_CATEGORY_NAME_LENGTH}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
          required
        />
        <label htmlFor="cb-category-color">{t.categoryColor}</label>
        <div className="cb-category-color-row">
          <input id="cb-category-color" type="color" value={color} onChange={(event) => setColor(event.target.value)} />
          <span>{color.toUpperCase()}</span>
        </div>
        <div className="cb-color-swatches" role="group" aria-label={t.categoryColor}>
          {SWATCHES.map((swatch) => (
            <button
              type="button"
              key={swatch}
              style={{ background: swatch }}
              aria-label={swatch.toUpperCase()}
              aria-pressed={color === swatch}
              onClick={() => setColor(swatch)}
            >
              {color === swatch ? '✓' : ''}
            </button>
          ))}
        </div>
        {error && (
          <p className="cb-manager-error" role="alert">
            {t[error]}
          </p>
        )}
        <button type="submit" className="cb-btn-solid">
          {t.saveChanges}
        </button>
      </form>

      <section className="cb-panel cb-category-manager-form">
        <div className="cb-section-label">{category.archived ? t.archivedCategories : t.activeCategories}</div>
        <p>{t.categoryArchiveHelp}</p>
        <button
          type="button"
          className="cb-btn-outline"
          onClick={() => {
            onArchive(category.id, !category.archived);
            onBack();
          }}
        >
          {category.archived ? t.unarchiveCategory : t.archiveCategory}
        </button>
      </section>

      <section className="cb-panel cb-category-manager-form">
        <div className="cb-section-label">{t.mergeCategory}</div>
        {category.id === 'other' ? (
          <p>{t.categoryMergeOtherHelp}</p>
        ) : (
          <>
            <p>{t.categoryMergeHelp}</p>
            <label htmlFor="cb-merge-target">{t.mergeCategoryTarget}</label>
            <select
              id="cb-merge-target"
              className="cb-input"
              value={targetId}
              onChange={(event) => setTargetId(event.target.value)}
            >
              <option value="">{t.chooseCategory}</option>
              {targets.map((target) => (
                <option key={target.id} value={target.id}>
                  {labelFor(target)}
                  {target.archived ? ' · ' + t.archivedCategories : ''}
                </option>
              ))}
            </select>
            <button type="button" className="cb-btn-outline" disabled={!targetId} onClick={merge}>
              {t.mergeCategory}
            </button>
          </>
        )}
      </section>
    </>
  );
}

export function CategoryManagement({ categories, expenses, t, labelFor, onSave, onArchive, onMerge, onBack }) {
  const [selectedId, setSelectedId] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const [query, setQuery] = useState('');
  const topRef = useRef(null);
  const category = categories.find((item) => item.id === selectedId);
  const counts = new Map();
  expenses.forEach((expense) => counts.set(expense.categoryId, (counts.get(expense.categoryId) || 0) + 1));
  const archivedCount = categories.filter((item) => item.archived).length;
  const filtered = categories
    .filter(
      (item) =>
        Boolean(item.archived) === showArchived && labelFor(item).toLowerCase().includes(query.trim().toLowerCase())
    )
    .sort((a, b) => labelFor(a).localeCompare(labelFor(b)));

  useEffect(() => {
    topRef.current?.scrollIntoView({ block: 'start' });
  }, [selectedId]);

  return (
    <div className="cb-settings-anim cb-category-manager" ref={topRef}>
      <div className="cb-manager-top">
        <button type="button" className="cb-btn-outline" onClick={category ? () => setSelectedId(null) : onBack}>
          ‹ {category ? t.categoryManagement : t.settingsTitle}
        </button>
        {!category && <h2>{t.categoryManagement}</h2>}
      </div>
      {category ? (
        <CategoryEditor
          key={category.id}
          category={category}
          categories={categories}
          count={counts.get(category.id) || 0}
          labelFor={labelFor}
          t={t}
          onSave={onSave}
          onArchive={onArchive}
          onMerge={onMerge}
          onBack={() => setSelectedId(null)}
        />
      ) : (
        <>
          <div className="cb-manager-tab-row">
            <button
              type="button"
              className="cb-btn-outline"
              aria-pressed={!showArchived}
              onClick={() => setShowArchived(false)}
            >
              {t.activeCategories} ({categories.length - archivedCount})
            </button>
            <button
              type="button"
              className="cb-btn-outline"
              aria-pressed={showArchived}
              onClick={() => setShowArchived(true)}
            >
              {t.archivedCategories} ({archivedCount})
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
          <div className="cb-manager-list">
            {filtered.map((item) => (
              <button type="button" className="cb-manager-row" key={item.id} onClick={() => setSelectedId(item.id)}>
                <span className="cb-manager-coin" aria-hidden="true" style={{ background: coinFace(item.color) }}>
                  {labelFor(item).charAt(0).toUpperCase()}
                </span>
                <span className="cb-manager-row-text">
                  <strong>{labelFor(item)}</strong>
                  <small>{t.categoryEntryCount.replace('{count}', counts.get(item.id) || 0)}</small>
                </span>
                <span aria-hidden="true">›</span>
              </button>
            ))}
            {!filtered.length && <p className="cb-empty">{t.noMatchingCategories}</p>}
          </div>
        </>
      )}
    </div>
  );
}
