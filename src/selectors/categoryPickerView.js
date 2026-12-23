import { UI_TEXT } from '../data/i18n.js';
import { coinFace } from '../utils/coin.js';
import { INK, PAPER_FG } from './viewOptions.js';

export function buildCategoryPicker(app, catById) {
  const originalCategoryId = app.state.expenses?.find((expense) => expense.id === app.state.editingId)?.categoryId;
  const orderedCategories = app.state.categories
    .filter((category) => !category.archived || category.id === originalCategoryId)
    .map((c, i) => ({ c, i }))
    .sort((a, b) => (b.c.favorite === true) - (a.c.favorite === true) || a.i - b.i)
    .map(({ c }) => c);
  const categoriesForPicker = orderedCategories.map((c) => {
    const selected = app.state.addCategoryId === c.id;
    const label = app.catLabel(c);
    return {
      id: c.id,
      name: label,
      initial: label.charAt(0).toUpperCase(),
      face: coinFace(c.color),
      select: () => app.setState({ addCategoryId: c.id, categoryPickerOpen: false }),
      chipBg: selected ? INK : 'transparent',
      chipFg: selected ? PAPER_FG : INK,
      favorite: c.favorite === true,
      toggleFavorite: (e) => {
        if (e && e.stopPropagation) e.stopPropagation();
        app.toggleCategoryFavorite(c.id);
      }
    };
  });
  const t = UI_TEXT[app.state.language] || UI_TEXT.en;
  const selectedCatObj =
    catById[app.state.addCategoryId] ||
    (originalCategoryId && originalCategoryId === app.state.addCategoryId
      ? { id: 'other', name: 'Other', color: '#888' }
      : { id: '', name: t.chooseCategory, color: '#888' });
  const selectedCatLabel = app.catLabel(selectedCatObj);
  return { categoriesForPicker, selectedCatObj, selectedCatLabel };
}
