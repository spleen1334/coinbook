export const INK = '#2c2416';
const ACCENT = '#b5432e';
export const PAPER_FG = '#f4ecd8';

export function buildAccentToggle(options, activeId, selectFn, { activeBorderWidth, activeShadowWidth, includeScale }) {
  return options.map((o) => {
    const active = activeId === o.id;
    const base = {
      ...o,
      select: selectFn(o.id),
      bg: active ? ACCENT : '#f4ecd8',
      fg: active ? PAPER_FG : '#6b5636',
      border: active ? `${activeBorderWidth}px solid #7a2a1c` : '1.5px solid rgba(44,36,22,0.25)',
      shadow: active ? `0 ${activeShadowWidth}px 0 #7a2a1c` : '0 1px 0 rgba(44,36,22,0.1)'
    };
    return includeScale ? { ...base, scale: active ? 'scale(1.03)' : 'scale(1)' } : base;
  });
}

export function buildPillToggle(options, activeId, selectFn) {
  return options.map((o) => ({
    ...o,
    select: selectFn(o.id),
    bg: activeId === o.id ? INK : 'transparent',
    fg: activeId === o.id ? PAPER_FG : INK
  }));
}
