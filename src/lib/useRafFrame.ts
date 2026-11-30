import { useEffect, useRef } from 'react';

/**
 * Runs a callback every animation frame (throttled to ~60fps by the browser),
 * with the elapsed time in seconds. Used by DOM layers that must follow the
 * scroll state without triggering React re-renders.
 */
export function useRafFrame(callback: (dt: number, elapsed: number) => void, enabled = true) {
  const cb = useRef(callback);
  cb.current = callback;

  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    let last = performance.now();
    const start = last;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      cb.current(dt, (now - start) / 1000);
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [enabled]);
}

/** Subscribes to discrete scroll-store changes (chapter, light mode, entry). */
export { subscribeScroll, getScrollVersion, scrollState } from './scroll';
