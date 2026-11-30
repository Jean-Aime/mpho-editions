import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { brand, preloadAssets } from '../config/experienceConfig';
import { prefersReducedMotion } from '../lib/motionPref';
import { BrandMark, OrbitMotif } from './BrandMarks';

interface PreloaderProps {
  onEnter: (withSound: boolean) => void;
}

/**
 * 00:00 – 00:12 entry flow: preload percentage, then the two entry CTAs,
 * then an upward liquid sweep revealing Section 1.
 */
export function Preloader({ onEnter }: PreloaderProps) {
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [gone, setGone] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sources = preloadAssets;
    if (!sources.length) {
      setProgress(100);
      return;
    }

    let cancelled = false;
    let loaded = 0;

    sources.forEach((src) => {
      const image = new Image();
      const done = () => {
        loaded += 1;
        if (!cancelled) setProgress(Math.round((loaded / sources.length) * 100));
      };
      image.onload = done;
      image.onerror = done;
      image.src = src;
    });

    // safety net: never trap the user behind a failed request
    const fallback = window.setTimeout(() => {
      if (!cancelled) setProgress(100);
    }, 12000);

    return () => {
      cancelled = true;
      window.clearTimeout(fallback);
    };
  }, []);

  useEffect(() => {
    if (progress < 100) return;
    const timer = window.setTimeout(() => setReady(true), 260);
    return () => window.clearTimeout(timer);
  }, [progress]);

  const enter = (withSound: boolean) => {
    if (leaving) return;
    setLeaving(true);
    onEnter(withSound);

    const root = rootRef.current;
    const content = contentRef.current;
    if (!root || prefersReducedMotion()) {
      setGone(true);
      return;
    }

    const tl = gsap.timeline({ onComplete: () => setGone(true) });
    if (content) {
      tl.to(content, { opacity: 0, y: -18, duration: 0.4, ease: 'power2.inOut' }, 0);
    }
    tl.to(root, { yPercent: -100, duration: 1.1, ease: 'power3.inOut' }, 0.12);
  };

  if (gone) return null;

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-[100] overflow-hidden bg-[#0C1713]"
      aria-hidden={leaving}
    >
      {/* liquid leading edge for the exit sweep */}
      <svg
        className="absolute -bottom-[92px] left-0 h-[100px] w-[140%] -translate-x-[10%]"
        viewBox="0 0 1440 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0,44 C180,96 360,4 560,38 C760,72 900,6 1100,44 C1240,70 1340,26 1440,48 L1440,100 L0,100 Z"
          fill="#0C1713"
        />
      </svg>

      <div
        ref={contentRef}
        className="relative flex h-full w-full flex-col items-center justify-center px-6"
      >
        {/* soft brass wash */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#C8A26A]/12 blur-[120px]" />

        <div className="relative flex flex-col items-center">
          <OrbitMotif className="absolute left-1/2 top-1/2 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 text-[#C8A26A]/50 animate-spin-slow" />

          <div className="relative flex items-center gap-3">
            <BrandMark size={30} className="text-[#C8A26A]" />
            <span className="bg-gradient-to-r from-[#C8A26A] via-[#F0DFC0] to-[#C8A26A] bg-clip-text font-serif text-[clamp(36px,7vw,50px)] italic leading-none text-transparent">
              {brand.logo.wordmark}
            </span>
          </div>

          <div className="relative mt-6 h-5">
            {!ready ? (
              <p className="font-mono text-[12px] tracking-[0.18em] text-[#F5F3EE]/45">
                {String(progress).padStart(3, '0')}%
              </p>
            ) : (
              <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#E5C99B]/70">
                {brand.logo.tagline}
              </p>
            )}
          </div>

          <div
            className={`relative mt-10 flex flex-col items-center gap-5 transition-all duration-700 ${
              ready ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
            }`}
          >
            <button
              type="button"
              onClick={() => enter(true)}
              className="group inline-flex h-12 items-center justify-center rounded-full border border-[#E5C99B]/45 px-9 font-mono text-[11px] uppercase tracking-[0.18em] text-[#F5F3EE] transition-colors duration-500 hover:bg-[#E5C99B] hover:text-[#0C1713]"
            >
              Enter with sound
            </button>
            <button
              type="button"
              onClick={() => enter(false)}
              className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#F5F3EE]/45 transition-colors hover:text-[#E5C99B]"
            >
              Enter without sound
            </button>
          </div>
        </div>

        <p className="absolute bottom-8 left-1/2 -translate-x-1/2 text-center font-mono text-[9px] uppercase tracking-[0.24em] text-[#F5F3EE]/25">
          {brand.logo.division} · {brand.location.short} · {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}
