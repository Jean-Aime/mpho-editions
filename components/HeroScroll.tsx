'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import { m, useScroll, useSpring, useTransform } from 'framer-motion';
import { RESORT_CONTENT } from '@/lib/content';
import { HERO_POSTER_PATH, SEQ2_UNLOCK_SCROLL_THRESHOLD } from '@/lib/constants';
import { SequenceCanvas } from './SequenceCanvas';

interface HeroScrollProps {
  images: (HTMLImageElement | null)[];
  totalFrames: number;
  prefersReducedMotion: boolean;
  onFrameFocus: (frameIndex: number) => void;
  onUnlockSeq2: () => void;
}

export function HeroScroll({
  images,
  totalFrames,
  prefersReducedMotion,
  onFrameFocus,
  onUnlockSeq2,
}: HeroScrollProps) {
  const containerRef = useRef<HTMLElement | null>(null);
  const unlockedRef = useRef(false);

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

  // sequence-2 requests nothing until the hero passes 30%
  useEffect(() => {
    const unsubscribe = scrollYProgress.on('change', (latest) => {
      if (!unlockedRef.current && latest >= SEQ2_UNLOCK_SCROLL_THRESHOLD) {
        unlockedRef.current = true;
        onUnlockSeq2();
      }
    });
    return () => unsubscribe();
  }, [onUnlockSeq2, scrollYProgress]);

  const introOpacity = useTransform(smoothProgress, [0, 0.05, 0.28, 0.4], [1, 1, 1, 0]);
  const introY = useTransform(smoothProgress, [0, 0.4], [0, -48]);

  const chapterOpacity = useTransform(smoothProgress, [0.44, 0.56, 0.78, 0.9], [0, 1, 1, 0]);
  const chapterY = useTransform(smoothProgress, [0.44, 0.56, 0.9], [36, 0, -32]);

  const promptOpacity = useTransform(smoothProgress, [0, 0.08], [1, 0]);
  const exitScrimOpacity = useTransform(smoothProgress, [0.85, 1], [0, 0.7]);

  if (prefersReducedMotion) {
    return (
      <section
        id="top"
        className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink"
      >
        <div className="absolute inset-0">
          <Image
            src={HERO_POSTER_PATH}
            alt="Mountain gorillas surrounded by misty Rwandan forest canopy"
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-radial-vignette" />
          <div className="absolute inset-0 bg-ink/45" />
        </div>
        <div className="relative z-10 mx-auto max-w-4xl px-6 text-center">
          <span className="mb-4 block text-[11px] uppercase tracking-luxury text-gold">
            {RESORT_CONTENT.hero.eyebrow}
          </span>
          <h1 className="font-serif text-5xl font-light tracking-wide text-ivory sm:text-7xl">
            {RESORT_CONTENT.hero.headline}
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base font-light leading-relaxed text-ivory/80 sm:text-lg">
            {RESORT_CONTENT.hero.subheadline}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section
      id="top"
      ref={containerRef}
      aria-label="Introduction: mountain gorillas in the Rwandan rainforest"
      className="relative h-[400vh] bg-ink"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden">
        {/* Priority poster paints at ~30 KB, so the screen is never a black void */}
        <Image
          src={HERO_POSTER_PATH}
          alt="Mountain gorillas emerging in misty Rwandan forest canopy"
          fill
          priority
          sizes="100vw"
          className="z-0 object-cover"
        />

        <div className="relative z-[1] h-full w-full">
          <SequenceCanvas
            images={images}
            totalFrames={totalFrames}
            progress={smoothProgress}
            posterSrc={HERO_POSTER_PATH}
            ariaLabel="Cinematic sequence of mountain gorillas rising into the Rwandan rainforest canopy"
            prefersReducedMotion={false}
            onFrameFocus={onFrameFocus}
          />
        </div>

        {/* Atmospheric vignette & depth gradients */}
        <div className="pointer-events-none absolute inset-0 z-[2] bg-radial-vignette" />
        <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-b from-ink/55 via-transparent to-ink/75" />
        <m.div
          style={{ opacity: exitScrimOpacity }}
          className="pointer-events-none absolute inset-0 z-[2] bg-ink"
        />

        {/* First editorial layer: brand and tagline */}
        <m.div
          style={{ opacity: introOpacity, y: introY }}
          className="pointer-events-none absolute inset-0 z-[3] flex flex-col items-center justify-center px-6 text-center"
        >
          <span className="mb-5 text-[10px] uppercase tracking-luxury text-gold sm:text-[11px]">
            {RESORT_CONTENT.hero.eyebrow}
          </span>
          <h1 className="font-serif text-5xl font-light tracking-wide text-ivory drop-shadow-sm sm:text-7xl lg:text-8xl">
            {RESORT_CONTENT.hero.headline}
          </h1>
          <p className="mt-6 max-w-lg text-sm font-light tracking-wide text-ivory/85 sm:text-base">
            {RESORT_CONTENT.hero.subheadline}
          </p>
        </m.div>

        {/* Second editorial layer: the ascent */}
        <m.div
          style={{ opacity: chapterOpacity, y: chapterY }}
          className="pointer-events-none absolute inset-0 z-[3] flex flex-col items-center justify-center px-6 text-center"
        >
          <span className="mb-4 text-[10px] uppercase tracking-luxury text-gold/90 sm:text-[11px]">
            {RESORT_CONTENT.hero.secondStageEyebrow}
          </span>
          <h2 className="font-serif text-4xl font-light italic tracking-wide text-ivory sm:text-6xl lg:text-7xl">
            {RESORT_CONTENT.hero.secondStageTitle}
          </h2>
        </m.div>

        {/* Scroll cue */}
        <m.div
          style={{ opacity: promptOpacity }}
          className="pointer-events-none absolute inset-x-0 bottom-10 z-[3] flex flex-col items-center gap-3"
        >
          <span className="text-[10px] uppercase tracking-luxury text-ivory/65">
            {RESORT_CONTENT.hero.scrollPrompt}
          </span>
          <div className="h-9 w-px bg-gradient-to-b from-gold to-transparent" />
        </m.div>
      </div>
    </section>
  );
}
