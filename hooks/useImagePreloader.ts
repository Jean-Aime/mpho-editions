'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  HERO_PRIORITY_FRAME_COUNT,
  MOBILE_BREAKPOINT,
  SEQ1_FRAMES,
  SEQ1_MOBILE_FRAMES,
  SEQ2_FRAMES,
  SEQ2_MOBILE_FRAMES,
  SEQUENCE_PATHS,
  getFrameUrl,
} from '@/lib/constants';

interface NetworkInformationLike {
  effectiveType?: 'slow-2g' | '2g' | '3g' | '4g';
  saveData?: boolean;
}

/**
 * Lite mode is chosen from the real viewport/network, so a phone or a
 * saveData/slow connection only ever downloads the smaller sequence variant.
 */
export function shouldUseLiteSequence(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.innerWidth < MOBILE_BREAKPOINT) return true;

  const nav = navigator as Navigator & {
    connection?: NetworkInformationLike;
    mozConnection?: NetworkInformationLike;
    webkitConnection?: NetworkInformationLike;
  };
  const conn = nav.connection || nav.mozConnection || nav.webkitConnection;

  if (!conn) return false;
  if (conn.saveData === true) return true;

  return (
    conn.effectiveType === 'slow-2g' ||
    conn.effectiveType === '2g' ||
    conn.effectiveType === '3g'
  );
}

function loadSingleImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export interface SequencePreloadResult {
  seq1Images: (HTMLImageElement | null)[];
  seq2Images: (HTMLImageElement | null)[];
  seq1Count: number;
  seq2Count: number;
  progress: number;
  isSeq1Complete: boolean;
  isLiteMode: boolean;
  updateScrollCursor: (seq: 1 | 2, frameIndex: number) => void;
  unlockSeq2: () => void;
}

export function useImagePreloader(disabled = false): SequencePreloadResult {
  const [isLiteMode, setIsLiteMode] = useState(false);
  const [hasMeasuredDevice, setHasMeasuredDevice] = useState(false);
  const [seq2Unlocked, setSeq2Unlocked] = useState(false);

  const [seq1Images, setSeq1Images] = useState<(HTMLImageElement | null)[]>([]);
  const [seq2Images, setSeq2Images] = useState<(HTMLImageElement | null)[]>([]);
  const [progress, setProgress] = useState(0);
  const [isSeq1Complete, setIsSeq1Complete] = useState(false);

  const seq1CacheRef = useRef<(HTMLImageElement | null)[]>([]);
  const seq2CacheRef = useRef<(HTMLImageElement | null)[]>([]);
  const seq1LoadedRef = useRef<Set<number>>(new Set());
  const seq1InFlightRef = useRef<Set<number>>(new Set());
  const seq1PumpRef = useRef<(() => void) | null>(null);

  const seq1CursorRef = useRef(0);
  const seq2CursorRef = useRef(0);

  const seq1StartedRef = useRef(false);
  const seq2StartedRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsLiteMode(shouldUseLiteSequence());
    setHasMeasuredDevice(true);

    // If the page is restored mid-scroll past the hero, unlock sequence-2 at once
    if (window.scrollY > window.innerHeight * 1.5) {
      setSeq2Unlocked(true);
    }
  }, []);

  const seq1Count = isLiteMode ? SEQ1_MOBILE_FRAMES : SEQ1_FRAMES;
  const seq2Count = isLiteMode ? SEQ2_MOBILE_FRAMES : SEQ2_FRAMES;

  const updateScrollCursor = useCallback((seq: 1 | 2, frameIndex: number) => {
    if (seq === 1) {
      const previous = seq1CursorRef.current;
      seq1CursorRef.current = frameIndex;
      // Only ask for more frames once the user has actually moved a few frames
      if (Math.abs(frameIndex - previous) >= 3) {
        seq1PumpRef.current?.();
      }
    } else {
      seq2CursorRef.current = frameIndex;
    }
  }, []);

  const unlockSeq2 = useCallback(() => {
    setSeq2Unlocked(true);
  }, []);

  /**
   * Sequence-1 loads a bounded window around the scroll cursor: four priority
   * frames, then one small batch at a time as the user moves. Never the whole
   * sequence up front — on Slow 3G that would starve the JS payload and push
   * Time to Interactive far out.
   */
  useEffect(() => {
    if (!hasMeasuredDevice || seq1StartedRef.current) return;

    if (disabled) {
      setProgress(100);
      setIsSeq1Complete(true);
      return;
    }

    const windowRadius = isLiteMode ? 4 : 6;
    const batchSize = isLiteMode ? 3 : 4;

    seq1StartedRef.current = true;
    let cancelled = false;
    let pumping = false;

    const seq1Base = isLiteMode ? SEQUENCE_PATHS.seq1Mobile : SEQUENCE_PATHS.seq1Desktop;
    seq1CacheRef.current = new Array(seq1Count).fill(null);
    seq1LoadedRef.current.clear();
    seq1InFlightRef.current.clear();

    const loaded = seq1LoadedRef.current;
    const inFlight = seq1InFlightRef.current;

    const flush = () => {
      if (!cancelled) setSeq1Images([...seq1CacheRef.current]);
    };

    const loadFrame = async (index: number) => {
      if (loaded.has(index) || inFlight.has(index)) return;

      inFlight.add(index);
      const img = await loadSingleImage(getFrameUrl(seq1Base, index));
      inFlight.delete(index);

      if (cancelled) return;
      seq1CacheRef.current[index] = img;
      loaded.add(index);
    };

    const pumpBatch = async () => {
      if (cancelled || pumping) return;
      pumping = true;

      try {
        const cursor = Math.max(0, Math.min(seq1Count - 1, seq1CursorRef.current));
        const batch: number[] = [];

        // Frames nearest the cursor first, slightly favouring frames ahead
        for (let distance = 0; distance <= windowRadius && batch.length < batchSize; distance++) {
          const ahead = cursor + distance;
          if (ahead < seq1Count && !loaded.has(ahead) && !inFlight.has(ahead)) batch.push(ahead);

          if (distance > 0) {
            const behind = cursor - distance;
            if (behind >= 0 && !loaded.has(behind) && !inFlight.has(behind)) batch.push(behind);
          }
        }

        if (batch.length === 0) return;

        await Promise.all(batch.map(loadFrame));
        flush();
      } finally {
        pumping = false;
      }
    };

    seq1PumpRef.current = () => {
      void pumpBatch();
    };

    const bootstrap = async () => {
      const priorityCount = Math.min(HERO_PRIORITY_FRAME_COUNT, seq1Count);
      await Promise.all(Array.from({ length: priorityCount }, (_, i) => loadFrame(i)));
      if (cancelled) return;

      flush();
      setProgress(100);
      setIsSeq1Complete(true);
    };

    void bootstrap();

    // The remaining window loads only when the visitor actually scrolls: the
    // poster carries first paint, so it would otherwise waste the whole
    // bandwidth budget a Slow 3G visitor needs for hydration.
    const onFirstScroll = () => {
      if (window.scrollY <= 40) return;
      window.removeEventListener('scroll', onFirstScroll);
      void pumpBatch();
    };

    window.addEventListener('scroll', onFirstScroll, { passive: true });

    return () => {
      cancelled = true;
      window.removeEventListener('scroll', onFirstScroll);
      seq1PumpRef.current = null;
    };
  }, [hasMeasuredDevice, disabled, isLiteMode, seq1Count]);

  // Sequence-2 requests nothing until the hero scroll passes 30%
  useEffect(() => {
    if (!hasMeasuredDevice || !seq2Unlocked || disabled || seq2StartedRef.current) return;

    seq2StartedRef.current = true;
    let cancelled = false;

    const seq2Base = isLiteMode ? SEQUENCE_PATHS.seq2Mobile : SEQUENCE_PATHS.seq2Desktop;
    seq2CacheRef.current = new Array(seq2Count).fill(null);

    const pendingIndices = new Set<number>();
    for (let i = 0; i < seq2Count; i++) {
      pendingIndices.add(i);
    }

    let loadedCount = 0;

    const flushSeq2 = () => {
      if (cancelled) return;
      setSeq2Images([...seq2CacheRef.current]);
    };

    const pickNearest = () => {
      if (pendingIndices.size === 0) return null;

      let bestIndex: number | null = null;
      let bestScore = Infinity;

      for (const idx of pendingIndices) {
        const score = Math.abs(idx - seq2CursorRef.current) + (idx >= seq2CursorRef.current ? 0 : 0.25);
        if (score < bestScore) {
          bestScore = score;
          bestIndex = idx;
        }
      }

      return bestIndex;
    };

    const runSeq2 = async () => {
      const CONCURRENCY = isLiteMode ? 3 : 5;
      const worker = async () => {
        while (!cancelled) {
          const nextIdx = pickNearest();
          if (nextIdx === null) break;

          pendingIndices.delete(nextIdx);
          const img = await loadSingleImage(getFrameUrl(seq2Base, nextIdx));
          if (cancelled) return;

          seq2CacheRef.current[nextIdx] = img;
          loadedCount += 1;

          if (loadedCount % 4 === 0 || pendingIndices.size === 0) {
            flushSeq2();
          }
        }
      };

      await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

      if (!cancelled) flushSeq2();
    };

    void runSeq2();

    return () => {
      cancelled = true;
    };
  }, [hasMeasuredDevice, seq2Unlocked, disabled, isLiteMode, seq2Count]);

  return {
    seq1Images,
    seq2Images,
    seq1Count,
    seq2Count,
    progress,
    isSeq1Complete,
    isLiteMode,
    updateScrollCursor,
    unlockSeq2,
  };
}
