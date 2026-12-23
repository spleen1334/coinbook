import { coinFace } from '../utils/coin.js';
import { INK, PAPER_FG } from './viewOptions.js';

export function buildCategoryPicker(app, catById) {
  const orderedCategories = app.state.categories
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
  const selectedCatObj = catById[app.state.addCategoryId] || { id: 'unsure', name: "I don't know", color: '#888' };
  const selectedCatLabel = app.catLabel(selectedCatObj);
  return { categoriesForPicker, selectedCatObj, selectedCatLabel };
}
