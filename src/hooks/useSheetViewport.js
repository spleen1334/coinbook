import { useEffect, useRef, useState } from 'react';
import { scrollDeltaToReveal, visibleAreaForControl } from '../utils/focusVisibility.js';

export function useSheetViewport({
  categoryPickerOpen,
  addingCategory,
  noteSuggestionCount,
  isExpanded,
  isMemoFocused
}) {
  const [viewportMetrics, setViewportMetrics] = useState(null);
  const sheetRef = useRef(null);
  const actionsRef = useRef(null);
  const visibilityFrameRef = useRef(null);
  const memoFocusRef = useRef(false);

  const keepFocusedFieldVisible = () => {
    if (visibilityFrameRef.current) window.cancelAnimationFrame(visibilityFrameRef.current);

    visibilityFrameRef.current = window.requestAnimationFrame(() => {
      visibilityFrameRef.current = window.requestAnimationFrame(() => {
        const sheet = sheetRef.current;
        const target = document.activeElement;
        if (!sheet || !(target instanceof HTMLElement) || !sheet.contains(target)) return;

        const sheetRect = sheet.getBoundingClientRect();
        const actionsRect = memoFocusRef.current ? null : actionsRef.current?.getBoundingClientRect();
        const visibleArea = visibleAreaForControl(sheetRect, actionsRect);
        if (visibleArea.bottom <= visibleArea.top) return;

        const delta = scrollDeltaToReveal(target.getBoundingClientRect(), visibleArea);
        if (delta) sheet.scrollBy({ top: delta, behavior: 'auto' });
      });
    });
  };

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;

    const updateViewportMetrics = () => {
      const shell = sheetRef.current?.closest('.cb-phone');
      if (!shell) return;

      const shellRect = shell.getBoundingClientRect();
      const shellFillsViewport = Math.abs(shellRect.left) <= 1 && shellRect.width >= window.innerWidth - 1;
      if (!shellFillsViewport) {
        setViewportMetrics(null);
        return;
      }

      const height = Math.round(viewport.height);
      const offsetTop = Math.round(viewport.offsetTop);
      const viewportBottom = offsetTop + height;
      const bottomOffset = Math.max(0, Math.round(shellRect.bottom - viewportBottom));
      setViewportMetrics({ height, bottomOffset });
      keepFocusedFieldVisible();
    };
    updateViewportMetrics();
    window.addEventListener('resize', updateViewportMetrics);
    viewport.addEventListener('resize', updateViewportMetrics);
    viewport.addEventListener('scroll', updateViewportMetrics);
    return () => {
      window.removeEventListener('resize', updateViewportMetrics);
      viewport.removeEventListener('resize', updateViewportMetrics);
      viewport.removeEventListener('scroll', updateViewportMetrics);
    };
  }, []);

  useEffect(() => {
    keepFocusedFieldVisible();
  }, [categoryPickerOpen, addingCategory, noteSuggestionCount, isExpanded, isMemoFocused]);

  useEffect(
    () => () => {
      if (visibilityFrameRef.current) window.cancelAnimationFrame(visibilityFrameRef.current);
    },
    []
  );

  return { viewportMetrics, sheetRef, actionsRef, memoFocusRef, keepFocusedFieldVisible };
}
