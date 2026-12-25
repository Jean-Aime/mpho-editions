import { useCallback, useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from 'react';
import { scrollByStep, scrollToY } from '../scroll/ScrollManager';

interface ScrollRailProps {
  visible: boolean;
  paused?: boolean;
}

interface RailMetrics {
  progress: number;
  thumb: number;
  maxScroll: number;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const chevron = (direction: 'up' | 'down') => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path
      d={direction === 'up' ? 'M2.2 7.6 6 3.8l3.8 3.8' : 'M2.2 4.4 6 8.2l3.8-3.8'}
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Visible browser-style scroll bar for mouse and touch users.
 * The native bar is hidden on the experience page, so this rail gives users a
 * large drag handle, clickable track and step buttons for moving up and down.
 */
export function ScrollRail({ visible, paused = false }: ScrollRailProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [metrics, setMetrics] = useState<RailMetrics>({ progress: 0, thumb: 0.2, maxScroll: 0 });
  const metricsRef = useRef(metrics);
  metricsRef.current = metrics;
  const dragRef = useRef<{ pointerId: number; grabOffset: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const measure = useCallback(() => {
    const viewport = window.innerHeight;
    const scrollHeight = Math.max(document.documentElement.scrollHeight, viewport);
    const maxScroll = Math.max(0, scrollHeight - viewport);
    const progress = maxScroll > 0 ? clamp01(window.scrollY / maxScroll) : 0;
    const thumb = maxScroll > 0 ? Math.min(1, Math.max(0.1, viewport / scrollHeight)) : 1;
    setMetrics((prev) =>
      Math.abs(prev.progress - progress) < 0.0005 &&
      Math.abs(prev.thumb - thumb) < 0.0005 &&
      prev.maxScroll === maxScroll
        ? prev
        : { progress, thumb, maxScroll },
    );
  }, []);

  useEffect(() => {
    if (!visible) return;
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    observer.observe(document.documentElement);
    schedule();
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      observer.disconnect();
    };
  }, [visible, measure]);

  const progressForPointer = useCallback((clientY: number, grabOffset: number) => {
    const track = trackRef.current;
    if (!track) return 0;
    const rect = track.getBoundingClientRect();
    const thumbHeight = rect.height * metricsRef.current.thumb;
    const travel = Math.max(1, rect.height - thumbHeight);
    return clamp01((clientY - rect.top - grabOffset) / travel);
  }, []);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (paused || metricsRef.current.maxScroll <= 0) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const track = trackRef.current;
    if (!track) return;
    event.preventDefault();

    const rect = track.getBoundingClientRect();
    const thumbHeight = rect.height * metricsRef.current.thumb;
    const thumb = track.querySelector<HTMLElement>('[data-scroll-thumb]');
    const onThumb =
      event.target instanceof HTMLElement && event.target.dataset.scrollThumb === 'true';
    const grabOffset =
      onThumb && thumb ? event.clientY - thumb.getBoundingClientRect().top : thumbHeight / 2;

    const progress = progressForPointer(event.clientY, grabOffset);
    scrollToY(progress * metricsRef.current.maxScroll, true);
    dragRef.current = { pointerId: event.pointerId, grabOffset };
    setDragging(true);
    track.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    const progress = progressForPointer(event.clientY, drag.grabOffset);
    scrollToY(progress * metricsRef.current.maxScroll, true);
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    const track = trackRef.current;
    if (track?.hasPointerCapture(event.pointerId)) track.releasePointerCapture(event.pointerId);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (paused) return;
    if (event.key === 'ArrowDown' || event.key === 'PageDown') scrollByStep(1);
    else if (event.key === 'ArrowUp' || event.key === 'PageUp') scrollByStep(-1);
    else if (event.key === 'Home') scrollToY(0);
    else if (event.key === 'End') scrollToY(metricsRef.current.maxScroll);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const shown = visible && !paused;
  const atTop = metrics.progress <= 0.001;
  const atBottom = metrics.maxScroll <= 0 || metrics.progress >= 0.999;
  const thumbPercent = metrics.thumb * 100;
  const topPercent = metrics.progress * (100 - thumbPercent);
  const buttonClass =
    'scroll-rail-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#F5F3EE]/70 transition-colors hover:bg-[#E5C99B] hover:text-[#0C1713] disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#F5F3EE]/70';

  return (
    <div
      data-lenis-prevent
      className={`scroll-rail fixed top-1/2 z-40 -translate-y-1/2 transition-all duration-300 ${
        shown ? 'pointer-events-auto translate-x-0 opacity-100' : 'pointer-events-none translate-x-2 opacity-0'
      }`}
      aria-hidden={!shown}
    >
      <div className="scroll-rail-frame flex h-[clamp(190px,38vh,320px)] w-10 touch-none select-none flex-col items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] p-1.5 text-white backdrop-blur-xl">
        <button
          type="button"
          onClick={() => scrollByStep(-1)}
          disabled={!shown || paused || atTop}
          aria-label="Scroll up one section"
          title="Scroll up"
          className={buttonClass}
        >
          {chevron('up')}
        </button>

        <div
          ref={trackRef}
          role="scrollbar"
          aria-label="Page scroll bar. Drag or click to move up and down."
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(metrics.progress * 100)}
          aria-valuetext={`${Math.round(metrics.progress * 100)}% of the page`}
          aria-disabled={paused || undefined}
          tabIndex={shown ? 0 : -1}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={handleKeyDown}
          className={`scroll-rail-track relative my-1 w-4 flex-1 touch-none rounded-full bg-white/15 before:absolute before:inset-x-[-8px] before:inset-y-0 before:content-[''] ${
            dragging ? 'cursor-grabbing' : 'cursor-pointer'
          }`}
        >
          <span
            data-scroll-thumb="true"
            className={`absolute left-0 w-full cursor-grab rounded-full shadow-[0_0_0_3px_rgba(229,201,155,0.16)] transition-colors ${
              dragging ? 'bg-[#F5F3EE]' : 'bg-[#E5C99B] hover:bg-[#F5F3EE]'
            }`}
            style={{ height: `${thumbPercent}%`, top: `${topPercent}%` }}
          />
        </div>

        <button
          type="button"
          onClick={() => scrollByStep(1)}
          disabled={!shown || paused || atBottom}
          aria-label="Scroll down one section"
          title="Scroll down"
          className={buttonClass}
        >
          {chevron('down')}
        </button>
      </div>
    </div>
  );
}
