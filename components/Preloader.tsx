'use client';

import { AnimatePresence, m } from 'framer-motion';

interface PreloaderProps {
  progress: number;
  isComplete: boolean;
}

/**
 * Non-blocking gold hairline rendered over the hero poster.
 * It never covers first-paint content and never delays interactivity.
 */
export function Preloader({ progress, isComplete }: PreloaderProps) {
  return (
    <AnimatePresence>
      {!isComplete && (
        <m.div
          key="top-gold-progress"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          role="progressbar"
          aria-label="Loading cinematic sequence"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-white/10"
        >
          <m.div
            className="h-full bg-gradient-to-r from-gold-muted via-gold to-gold-light shadow-[0_0_8px_rgba(201,169,110,0.65)]"
            initial={{ width: '4%' }}
            animate={{ width: `${Math.max(4, progress)}%` }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
          />
        </m.div>
      )}
    </AnimatePresence>
  );
}
