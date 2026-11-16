'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { LazyMotion, domAnimation } from 'framer-motion';
import { useImagePreloader } from '@/hooks/useImagePreloader';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { SmoothScrollProvider, useSmoothScroll } from './SmoothScrollProvider';
import { Preloader } from './Preloader';
import { Navbar } from './Navbar';
import { HeroScroll } from './HeroScroll';
import { ResortReveal } from './ResortReveal';
import { About } from './About';
import { Footer } from './Footer';

/**
 * Below-the-fold sections are code-split so the hero ships the smallest
 * possible initial bundle. `ssr` stays on so the markup is still server
 * rendered, only the JS arrives later.
 */
const Experiences = dynamic(() => import('./Experiences').then((mod) => mod.Experiences), {
  loading: () => <SectionFallback label="Experiences" />,
});
const Villas = dynamic(() => import('./Villas').then((mod) => mod.Villas), {
  loading: () => <SectionFallback label="Villas" />,
});
const InquirySection = dynamic(() => import('./InquirySection').then((mod) => mod.InquirySection), {
  loading: () => <SectionFallback label="Reservations" />,
});

function SectionFallback({ label }: { label: string }) {
  return (
    <section className="bg-ink px-6 py-24" aria-label={label}>
      <div className="mx-auto max-w-6xl">
        <div className="h-px w-full bg-ivory/10" />
      </div>
    </section>
  );
}

/**
 * Mounts its children only when the placeholder approaches the viewport.
 * The enquiry form (react-hook-form + zod) is the heaviest client chunk, so it
 * stays out of the initial payload on Slow 3G.
 */
function DeferredByViewport({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback: ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [shouldRender, setShouldRender] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setShouldRender(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldRender(true);
          observer.disconnect();
        }
      },
      { rootMargin: '600px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return <div ref={ref}>{shouldRender ? children : fallback}</div>;
}

function SanctuaryExperience() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const { scrollTo } = useSmoothScroll();
  const [selectedVilla, setSelectedVilla] = useState<string>('');

  const {
    seq1Images,
    seq2Images,
    seq1Count,
    seq2Count,
    progress,
    isSeq1Complete,
    isLiteMode,
    updateScrollCursor,
    unlockSeq2,
  } = useImagePreloader(prefersReducedMotion);

  const handleHeroFrameFocus = useCallback(
    (frameIndex: number) => updateScrollCursor(1, frameIndex),
    [updateScrollCursor]
  );

  const handleRevealFrameFocus = useCallback(
    (frameIndex: number) => updateScrollCursor(2, frameIndex),
    [updateScrollCursor]
  );

  const handleSelectVilla = useCallback(
    (villaSlug: string) => {
      setSelectedVilla(villaSlug);
      unlockSeq2();
      scrollTo('#inquiry');
    },
    [scrollTo, unlockSeq2]
  );

  return (
    <>
      <Preloader progress={progress} isComplete={isSeq1Complete} />
      <Navbar />

      <main id="main-content">
        <HeroScroll
          images={seq1Images}
          totalFrames={seq1Count}
          prefersReducedMotion={prefersReducedMotion}
          onFrameFocus={handleHeroFrameFocus}
          onUnlockSeq2={unlockSeq2}
        />

        <ResortReveal
          images={seq2Images}
          totalFrames={seq2Count}
          isLiteMode={isLiteMode}
          prefersReducedMotion={prefersReducedMotion}
          onFrameFocus={handleRevealFrameFocus}
        />

        <About />
        <Experiences />
        <Villas onSelectVilla={handleSelectVilla} />

        <DeferredByViewport fallback={<section className="min-h-[70vh] bg-ink" aria-hidden="true" />}>
          <InquirySection selectedVilla={selectedVilla} />
        </DeferredByViewport>
      </main>

      <Footer />
    </>
  );
}

export function HomeClient() {
  return (
    // domAnimation keeps the gesture/drag feature bundle out of the initial JS;
    // every motion element below uses the lightweight `m` component.
    <LazyMotion features={domAnimation} strict>
      <SmoothScrollProvider>
        <SanctuaryExperience />
      </SmoothScrollProvider>
    </LazyMotion>
  );
}

export { SectionFallback };
