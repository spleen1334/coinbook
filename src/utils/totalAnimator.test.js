import { afterEach, expect, it, vi } from 'vitest';
import { createTotalAnimator } from './totalAnimator.js';

afterEach(() => vi.unstubAllGlobals());

it('sets the final total immediately instead of counting when reduced motion is requested', () => {
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }));
  const requestFrame = vi.fn();
  vi.stubGlobal('requestAnimationFrame', requestFrame);
  const setValue = vi.fn();
  const animator = createTotalAnimator({ getValue: () => 100, setValue });

  animator.animate(250, true);

  expect(globalThis.matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
  expect(setValue).toHaveBeenCalledExactlyOnceWith(250);
  expect(requestFrame).not.toHaveBeenCalled();
});
