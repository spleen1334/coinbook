import { toMinorUnits } from '../utils/money.js';
import { coinFace } from '../utils/coin.js';

const CIRC = 2 * Math.PI * 38;

export function buildPieSegments(app, filtered, catById, cur, total) {
  const catTotals = new Map();
  filtered.forEach((e) => {
    catTotals.set(e.categoryId, (catTotals.get(e.categoryId) || 0n) + toMinorUnits(e.amount));
  });
  const catArr = Array.from(catTotals.entries())
    .map(([id, minorUnits]) => ({
      id,
      amt: Number(minorUnits) / 100,
      cat: catById[id] || { id: 'other', name: 'Other', color: '#888' }
    }))
    .sort((a, b) => b.amt - a.amt);
  const hoverCatId = app.state.hoverCatId;

  let cum = 0;
  const pieSegments = catArr.map((c, idx) => {
    const pct = total > 0 ? (c.amt / total) * 100 : 0;
    const segLen = (pct / 100) * CIRC;
    const label = app.catLabel(c.cat);
    const isHovered = hoverCatId === c.id;
    const isDimmed = !!hoverCatId && !isHovered;
    const seg = {
      id: c.id,
      name: label,
      initial: label.charAt(0).toUpperCase(),
      face: coinFace(isDimmed ? '#c9b98f' : c.cat.color),
      amountParts: app.convertAndFormatParts(c.amt, cur),
      pctStr: Math.round(pct) + '%',
      dasharray: segLen.toFixed(2) + ' ' + (CIRC - segLen).toFixed(2),
      dashoffset: (-cum).toFixed(2),
      strokeWidth: isHovered ? 23 : 19,
      strokeColor: isDimmed ? '#c9b98f' : c.cat.color,
      opacity: isDimmed ? 0.55 : 1,
      delayMs: idx * 70,
      legendBg: isHovered ? 'rgba(181,67,46,0.12)' : 'transparent',
      legendOpacity: isDimmed ? 0.45 : 1,
      onEnter: () => app.setHoverCat(c.id),
      onLeave: () => app.clearHoverCat()
    };
    cum += segLen;
    return seg;
  });

  const hoverCat = hoverCatId ? catArr.find((c) => c.id === hoverCatId) : null;
  return { pieSegments, hoverCat, total };
}
