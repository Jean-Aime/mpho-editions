import { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { chapterRanges, scrollSettings } from '../config/experienceConfig';
import { prefersReducedMotion } from '../lib/motionPref';
import { setRunActive, setRunProgress } from '../lib/scroll';

gsap.registerPlugin(ScrollTrigger);

let activeLenis: Lenis | null = null;

/** Smoothly return to the top of the page (the hero section). */
export function scrollToTop(): void {
  const lenis = activeLenis;
  if (lenis && !lenis.isStopped) {
    if (prefersReducedMotion()) lenis.scrollTo(0, { immediate: true });
    else lenis.scrollTo(0, { duration: 1.2 });
    return;
  }
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

function clampScroll(top: number): number {
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  return Math.min(max, Math.max(0, top));
}

/** Move to a page scroll position. Drag updates pass immediate = true. */
export function scrollToY(top: number, immediate = false): void {
  const target = Math.round(clampScroll(top));
  const lenis = activeLenis;
  const reduce = immediate || prefersReducedMotion();
  if (lenis && !lenis.isStopped) {
    lenis.scrollTo(target, reduce ? { immediate: true } : { duration: 0.7, easing: easeInOutCubic });
    return;
  }
  window.scrollTo({ top: target, behavior: reduce ? 'auto' : 'smooth' });
}

/** Move one chapter heading, or one screen outside the story. */
export function scrollByStep(direction: 1 | -1): void {
  if (document.fullscreenElement) return;
  const geometry = stepGeometry();
  const y = window.scrollY;
  const anchor = geometry ? findAnchor(geometry, y, direction) : null;
  const target = anchor ?? Math.round(clampScroll(y + direction * window.innerHeight * 0.85));
  if (Math.abs(target - y) < 2) return;

  const lenis = activeLenis;
  if (lenis && !lenis.isStopped) {
    if (prefersReducedMotion()) lenis.scrollTo(target, { immediate: true });
    else lenis.scrollTo(target, { duration: 0.85, easing: easeInOutCubic });
    return;
  }
  window.scrollTo({ top: target, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

interface ScrollManagerProps {
  /** entry flow completed — Lenis starts */
  running: boolean;
  /** a modal / drawer is open — Lenis pauses */
  paused?: boolean;
}

interface StepGeometry {
  /** scroll position where each chapter starts, plus the next section after the chapters */
  anchors: number[];
  /** scroll position where the next section (stay estimator or footer) begins */
  zoneEnd: number;
  maxScroll: number;
}

const WHEEL_STEP_THRESHOLD = 26;
const WHEEL_GESTURE_GAP_MS = 160;
const STEP_LOCK_PADDING_MS = 240;

const UI_SELECTOR = 'input, textarea, select, [role="dialog"], [data-lenis-prevent]';
const KEY_SELECTOR =
  'button, a, input, textarea, select, summary, [role="button"], [role="dialog"], [contenteditable="true"]';

function matches(target: EventTarget | null, selector: string): boolean {
  return target instanceof Element && Boolean(target.closest(selector));
}

function stepGeometry(): StepGeometry | null {
  const run = document.querySelector<HTMLElement>('[data-scroll-run]');
  if (!run) return null;
  const vh = window.innerHeight;
  const runTop = run.getBoundingClientRect().top + window.scrollY;
  const runHeight = run.offsetHeight;
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
  const travel = Math.max(0, runHeight - vh);
  const anchors = chapterRanges.map((range) => runTop + range.start * travel);
  const zoneEnd = Math.min(runTop + runHeight, maxScroll);
  return { anchors, zoneEnd, maxScroll };
}

/** Which heading to land on for a scroll direction. */
function findAnchor(geometry: StepGeometry, y: number, direction: 1 | -1): number | null {
  const eps = 6;
  // Going down, the section after the story (the stay estimator) is the last
  // stop. Going up, skip that boundary and land on the chapter headings.
  const candidates = direction > 0 ? [...geometry.anchors, geometry.zoneEnd] : geometry.anchors;
  if (direction > 0) {
    const next = candidates.find((anchor) => anchor > y + eps);
    // Land just inside the chapter so the index counter matches the copy.
    return next === undefined ? null : Math.min(Math.ceil(next) + 1, geometry.maxScroll);
  }
  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    if (candidates[i] <= y - eps) {
      return Math.min(Math.ceil(candidates[i]) + 1, geometry.maxScroll);
    }
  }
  return null;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Root scroll provider.
 * Lenis drives the native scroll position; GSAP's ticker drives Lenis;
 * ScrollTrigger maps the pinned chapter run to 0..1 progress.
 *
 * Inside the story run, one wheel notch, swipe or arrow key glides to the
 * next (or previous) chapter heading, so a fast flick can never skip a section.
 * The stay estimator and footer below keep normal free scrolling.
 */
export function ScrollManager({ running, paused = false }: ScrollManagerProps) {
  const lenisRef = useRef<Lenis | null>(null);
  const stateRef = useRef({ running, paused });
  stateRef.current = { running, paused };

  useEffect(() => {
    // honour the OS reduced-motion preference: native, immediate scrolling
    const reduced = prefersReducedMotion();
    const lenis = new Lenis({
      lerp: reduced ? 1 : scrollSettings.lenis.lerp,
      smoothWheel: reduced ? false : scrollSettings.lenis.smoothWheel,
      wheelMultiplier: reduced ? 1 : scrollSettings.lenis.wheelMultiplier,
    });
    lenisRef.current = lenis;
    activeLenis = lenis;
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
        onUpdate: (self) => {
          setRunProgress(self.progress, self.direction);
          setRunActive(self.isActive);
        },
        onToggle: (self) => setRunActive(self.isActive),
        onRefresh: (self) => {
          setRunProgress(self.progress, self.direction);
          setRunActive(self.isActive);
        },
      });
    }

    /* ---- one-heading-per-gesture scrolling inside the story run ---- */
    let lockUntil = 0;
    let awaitingQuiet = false;
    let wheelAccum = 0;
    let lastWheelAt = 0;
    let touchStart: { x: number; y: number } | null = null;
    let touchStepped = false;

    const canStep = () =>
      stateRef.current.running && !stateRef.current.paused && !document.fullscreenElement;

    const inStepZone = (geometry: StepGeometry, y: number, direction: 1 | -1): boolean =>
      direction > 0
        ? y <= geometry.zoneEnd + 2
        : y <= geometry.zoneEnd + window.innerHeight;

    const animateStep = (target: number) => {
      const now = performance.now();
      const distance = Math.abs(target - window.scrollY);
      const vh = window.innerHeight;
      const reducedMotion = prefersReducedMotion();
      const duration = reducedMotion
        ? 0
        : Math.min(1.6, Math.max(0.85, 0.55 + distance / (2.4 * vh)));

      lockUntil = now + duration * 1000 + STEP_LOCK_PADDING_MS;
      awaitingQuiet = true;
      wheelAccum = 0;

      if (reducedMotion) lenis.scrollTo(target, { immediate: true });
      else lenis.scrollTo(target, { duration, easing: easeInOutCubic });
    };

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || !canStep()) return;
      const geometry = stepGeometry();
      if (!geometry) return;

      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      const deltaY = event.deltaY * unit;
      if (!deltaY) return;

      const y = window.scrollY;
      const direction: 1 | -1 = deltaY > 0 ? 1 : -1;
      if (!inStepZone(geometry, y, direction)) return;

      const now = performance.now();
      const target = findAnchor(geometry, y, direction);
      if (target === null && now >= lockUntil) return; // no heading left: normal scroll

      event.preventDefault();
      event.stopImmediatePropagation();

      if (now < lockUntil) {
        lastWheelAt = now;
        return;
      }

      if (awaitingQuiet) {
        if (now - lastWheelAt < WHEEL_GESTURE_GAP_MS) {
          lastWheelAt = now;
          return;
        }
        awaitingQuiet = false;
        wheelAccum = 0;
      }

      if (now - lastWheelAt > 240) wheelAccum = 0;
      lastWheelAt = now;
      wheelAccum += deltaY;

      if (Math.abs(wheelAccum) >= WHEEL_STEP_THRESHOLD) {
        wheelAccum = 0;
        if (target !== null) animateStep(target);
      }
    };

    const onTouchStart = (event: TouchEvent) => {
      touchStepped = false;
      if (!canStep() || event.touches.length !== 1 || matches(event.target, UI_SELECTOR)) {
        touchStart = null;
        return;
      }
      touchStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!touchStart || !canStep() || event.touches.length !== 1) return;
      const geometry = stepGeometry();
      if (!geometry) return;
      const now = performance.now();
      const y = window.scrollY;

      if (now < lockUntil && y <= geometry.zoneEnd + window.innerHeight) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }

      const touch = event.touches[0];
      const deltaY = touchStart.y - touch.clientY;
      const deltaX = touchStart.x - touch.clientX;
      if (Math.abs(deltaY) < 26 || Math.abs(deltaX) > Math.abs(deltaY)) return;

      const direction: 1 | -1 = deltaY > 0 ? 1 : -1;
      if (!inStepZone(geometry, y, direction)) return;
      const target = findAnchor(geometry, y, direction);
      if (target === null) return;

      event.preventDefault();
      event.stopImmediatePropagation();
      if (!touchStepped) {
        touchStepped = true;
        animateStep(target);
      }
    };

    const onTouchEnd = () => {
      touchStart = null;
      touchStepped = false;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (!canStep() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (matches(event.target, KEY_SELECTOR)) return;

      let direction: 1 | -1 | null = null;
      if (event.key === 'ArrowDown' || event.key === 'PageDown') direction = 1;
      else if (event.key === 'ArrowUp' || event.key === 'PageUp') direction = -1;
      else if (event.key === ' ' || event.key === 'Spacebar') direction = event.shiftKey ? -1 : 1;
      if (direction === null) return;

      const geometry = stepGeometry();
      if (!geometry) return;
      const y = window.scrollY;
      if (!inStepZone(geometry, y, direction)) return;
      const target = findAnchor(geometry, y, direction);
      if (target === null) return;

      event.preventDefault();
      if (performance.now() < lockUntil) return;
      animateStep(target);
    };

    window.addEventListener('wheel', onWheel, { passive: false, capture: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true, capture: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true, capture: true });
    window.addEventListener('keydown', onKeyDown);

    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener('resize', refresh);
    window.addEventListener('orientationchange', refresh);
    const settle = window.setTimeout(refresh, 500);

    return () => {
      window.clearTimeout(settle);
      window.removeEventListener('resize', refresh);
      window.removeEventListener('orientationchange', refresh);
      window.removeEventListener('wheel', onWheel, { capture: true });
      window.removeEventListener('touchstart', onTouchStart, { capture: true });
      window.removeEventListener('touchmove', onTouchMove, { capture: true });
      window.removeEventListener('touchend', onTouchEnd, { capture: true });
      window.removeEventListener('touchcancel', onTouchEnd, { capture: true });
      window.removeEventListener('keydown', onKeyDown);
      trigger?.kill();
      gsap.ticker.remove(tick);
      lenis.off('scroll', onScroll);
      lenis.destroy();
      lenisRef.current = null;
      if (activeLenis === lenis) activeLenis = null;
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
