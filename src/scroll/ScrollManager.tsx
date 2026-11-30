import { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { scrollSettings } from '../config/experienceConfig';
import { prefersReducedMotion } from '../lib/motionPref';
import { setRunActive, setRunProgress } from '../lib/scroll';

gsap.registerPlugin(ScrollTrigger);

interface ScrollManagerProps {
  /** entry flow completed — Lenis starts */
  running: boolean;
  /** a modal / drawer is open — Lenis pauses */
  paused?: boolean;
}

/**
 * Root scroll provider.
 * Lenis drives the native scroll position; GSAP's ticker drives Lenis;
 * ScrollTrigger reads the same positions. One trigger maps the pinned chapter
 * run to 0..1 progress, written straight into the scroll store (no re-renders).
 */
export function ScrollManager({ running, paused = false }: ScrollManagerProps) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    // honour the OS reduced-motion preference: native, immediate scrolling
    const reduced = prefersReducedMotion();
    const lenis = new Lenis({
      lerp: reduced ? 1 : scrollSettings.lenis.lerp,
      smoothWheel: reduced ? false : scrollSettings.lenis.smoothWheel,
      wheelMultiplier: reduced ? 1 : scrollSettings.lenis.wheelMultiplier,
    });
    lenisRef.current = lenis;
    lenis.stop();

    const onScroll = () => ScrollTrigger.update();
    lenis.on('scroll', onScroll);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    let trigger: ScrollTrigger | undefined;
    const run = document.querySelector<HTMLElement>('[data-scroll-run]');
    if (run) {
      trigger = ScrollTrigger.create({
        trigger: run,
        start: 'top top',
        end: 'bottom bottom',
        invalidateOnRefresh: true,
        onUpdate: (self) => setRunProgress(self.progress, self.direction, lenis.velocity),
        onToggle: (self) => setRunActive(self.isActive),
        onRefresh: (self) => setRunProgress(self.progress, self.direction, lenis.velocity),
      });
    }

    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener('resize', refresh);
    window.addEventListener('orientationchange', refresh);
    const settle = window.setTimeout(refresh, 500);

    return () => {
      window.clearTimeout(settle);
      window.removeEventListener('resize', refresh);
      window.removeEventListener('orientationchange', refresh);
      trigger?.kill();
      gsap.ticker.remove(tick);
      lenis.off('scroll', onScroll);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (running && !paused) {
      lenis.start();
      ScrollTrigger.refresh();
    } else {
      lenis.stop();
    }
  }, [running, paused]);

  return null;
}
