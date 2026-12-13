import { useRef, useState, useSyncExternalStore } from 'react';
import { chapters, totalScrollVh, type DrawerContent } from '../config/experienceConfig';
import {
  getScrollVersion,
  scrollState,
  smoothstep,
  subscribeScroll,
} from '../lib/scroll';
import { useRafFrame } from '../lib/useRafFrame';
import { ChapterCopy } from './ChapterCopy';

interface PinnedChaptersProps {
  onOpenDrawer: (content: DrawerContent) => void;
}

/**
 * One sticky stage holds all seven chapter beats. A single ScrollTrigger
 * (see ScrollManager) maps the run to 0..1; copy opacity, cipher reveals and
 * hotspot sway are driven per frame here, never through React state.
 */
export function PinnedChapters({ onOpenDrawer }: PinnedChaptersProps) {
  useSyncExternalStore(subscribeScroll, getScrollVersion, getScrollVersion);

  const layers = useRef<Array<HTMLDivElement | null>>([]);
  const upcomingRef = useRef<number | null>(null);
  const [upcoming, setUpcoming] = useState<number | null>(null);

  const activeIndex = scrollState.chapterIndex;

  useRafFrame(() => {
    const index = scrollState.chapterIndex;
    const { local } = scrollState;

    layers.current.forEach((layer, i) => {
      if (!layer) return;

      // scrolling back cuts to the previous chapter: no reverse crossfade
      const backward = scrollState.direction < 0;

      let opacity = 0;
      if (i === index) {
        opacity = backward ? 1 : 1 - smoothstep(0.82, 0.995, local);
      } else if (!backward && i === index + 1) {
        opacity = smoothstep(0.86, 1, local);
      }

      const lift = (1 - opacity) * 16;
      layer.style.opacity = String(opacity);
      layer.style.transform = `translate3d(0, ${lift}px, 0)`;
      layer.style.visibility = opacity < 0.004 ? 'hidden' : 'visible';
      layer.style.pointerEvents = opacity > 0.55 ? 'auto' : 'none';
    });

    const next = scrollState.transition > 0.35 && index < chapters.length - 1 ? index + 1 : null;
    if (next !== upcomingRef.current) {
      upcomingRef.current = next;
      setUpcoming(next);
    }
  });

  return (
    <section
      data-scroll-run
      className="relative z-10"
      style={{ height: `${totalScrollVh}vh` }}
      aria-label="Mpho Editions story"
    >
      <div className="stage-viewport sticky top-0 w-full overflow-hidden">
        {chapters.map((chapter, i) => (
          <div
            key={chapter.id}
            ref={(element) => {
              layers.current[i] = element;
            }}
            className="pointer-events-none absolute inset-0"
            style={{ opacity: i === 0 ? 1 : 0 }}
          >
            <ChapterCopy
              chapter={chapter}
              active={scrollState.entered && (i === activeIndex || i === upcoming)}
              onOpenDrawer={onOpenDrawer}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
