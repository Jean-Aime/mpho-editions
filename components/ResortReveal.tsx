'use client';

import { useRef } from 'react';
import Image from 'next/image';
import { m, useScroll, useSpring, useTransform } from 'framer-motion';
import { RESORT_CONTENT } from '@/lib/content';
import { REVEAL_POSTER_PATH, SEQUENCE_PATHS, getFrameUrl } from '@/lib/constants';
import { SequenceCanvas } from './SequenceCanvas';

interface ResortRevealProps {
  images: (HTMLImageElement | null)[];
  totalFrames: number;
  isLiteMode: boolean;
  prefersReducedMotion: boolean;
  onFrameFocus: (frameIndex: number) => void;
}

export function ResortReveal({
  images,
  totalFrames,
  isLiteMode,
  prefersReducedMotion,
  onFrameFocus,
}: ResortRevealProps) {
  const containerRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 30,
    mass: 0.7,
    restDelta: 0.0005,
  });

  const entryScrimOpacity = useTransform(smoothProgress, [0, 0.12], [0.75, 0]);
  const textOpacity = useTransform(smoothProgress, [0.5, 0.65, 0.88, 0.98], [0, 1, 1, 0]);
  const textY = useTransform(smoothProgress, [0.5, 0.65, 0.98], [32, 0, -28]);
  const crossFadeOpacity = useTransform(smoothProgress, [0.85, 1], [0, 1]);

  const fallbackFrame = getFrameUrl(
    isLiteMode ? SEQUENCE_PATHS.seq2Mobile : SEQUENCE_PATHS.seq2Desktop,
    Math.max(0, totalFrames - 1)
  );

  if (prefersReducedMotion) {
    return (
      <section className="relative flex min-h-[85vh] items-center justify-center overflow-hidden bg-ink">
        <div className="absolute inset-0">
          <Image
            src={REVEAL_POSTER_PATH}
            alt="Aerial view of the Ikirezi lodge set in Rwandan rainforest"
            fill
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-ink/50" />
        </div>
        <div className="relative z-10 mx-auto max-w-3xl px-6 text-center">
          <span className="mb-4 block text-[11px] uppercase tracking-luxury text-gold">
            {RESORT_CONTENT.reveal.eyebrow}
          </span>
          <h2 className="font-serif text-4xl font-light text-ivory sm:text-6xl">
            {RESORT_CONTENT.reveal.title}
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-sm font-light leading-relaxed text-ivory/80 sm:text-base">
            {RESORT_CONTENT.reveal.subtitle}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={containerRef}
      aria-label="Aerial reveal of the resort sanctuary"
      className="relative h-[320vh] bg-ink"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden">
        {/* Sub-80 KB poster guarantees first paint here even before frames stream */}
        <Image
          src={REVEAL_POSTER_PATH}
          alt="Aerial view of the Ikirezi lodge set in Rwandan rainforest"
          fill
          sizes="100vw"
          className="z-0 object-cover"
        />

        <div className="relative z-[1] h-full w-full">
          <SequenceCanvas
            images={images}
            totalFrames={totalFrames}
            progress={smoothProgress}
            posterSrc={REVEAL_POSTER_PATH}
            reducedMotionFallback={fallbackFrame}
            ariaLabel="Rainforest canopy rising to reveal an aerial view of the thatched-roof lodge"
            prefersReducedMotion={false}
            onFrameFocus={onFrameFocus}
          />
        </div>

        <div className="pointer-events-none absolute inset-0 z-[2] bg-radial-vignette" />
        <m.div
          style={{ opacity: entryScrimOpacity }}
          className="pointer-events-none absolute inset-0 z-[2] bg-ink"
        />

        <m.div
          style={{ opacity: textOpacity, y: textY }}
          className="pointer-events-none absolute inset-0 z-[3] flex flex-col items-center justify-center px-6 text-center"
        >
          <span className="mb-4 text-[10px] uppercase tracking-luxury text-gold sm:text-[11px]">
            {RESORT_CONTENT.reveal.eyebrow}
          </span>
          <h2 className="max-w-3xl font-serif text-4xl font-light tracking-wide text-ivory sm:text-6xl lg:text-7xl">
            {RESORT_CONTENT.reveal.title}
          </h2>
          <p className="mt-6 max-w-xl text-sm font-light leading-relaxed text-ivory/80 sm:text-base">
            {RESORT_CONTENT.reveal.subtitle}
          </p>
        </m.div>

        <m.div
          style={{ opacity: crossFadeOpacity }}
          className="pointer-events-none absolute inset-0 z-[4] bg-ink"
        />
      </div>
    </section>
  );
}
