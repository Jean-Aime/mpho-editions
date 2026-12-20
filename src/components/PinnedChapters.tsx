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
 * (see ScrollManager) maps the run to 0..1; copy opacity, heading reveals and
 * hotspot sway are driven per frame here, never through React state.
 *
 * Scrolling forward, the current copy lifts away and the next one fades and
 * rises in across the second half of the scroll step. Scrolling back, the
 * chapter being returned to rises in as the one being left fades out.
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
    const backward = scrollState.direction < 0;

    layers.current.forEach((layer, i) => {
      if (!layer) return;

      let opacity = 0;
      let lift = 0;

      if (i === index) {
        if (backward) {
          // returning upward: fade and rise in while the next chapter leaves
          const enter = smoothstep(1, 0.72, local);
          opacity = enter;
          lift = (1 - enter) * 26;
        } else {
          // forward: the copy lifts away as the scroll step nears its end
          const exit = smoothstep(0.52, 0.94, local);
          opacity = 1 - exit;
          lift = -exit * 18;
        }
      } else if (i === index + 1) {
        if (backward) {
          // the chapter being left fades out over the same window
          const exit = smoothstep(0.72, 1, local);
          opacity = exit;
          lift = (1 - exit) * 18;
        } else {
          // the next chapter fades and rises in before its heading is reached
          const enter = smoothstep(0.58, 0.97, local);
          opacity = enter;
          lift = (1 - enter) * 26;
        }
      }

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
