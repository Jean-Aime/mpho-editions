'use client';

import { useCallback, useEffect, useRef } from 'react';
import { MotionValue, m, useTransform } from 'framer-motion';

interface SequenceCanvasProps {
  images: (HTMLImageElement | null)[];
  totalFrames: number;
  progress: MotionValue<number>;
  className?: string;
  ariaLabel: string;
  posterSrc?: string;
  reducedMotionFallback?: string;
  prefersReducedMotion: boolean;
  onFrameFocus?: (frameIndex: number) => void;
}

export function SequenceCanvas({
  images,
  totalFrames,
  progress,
  className = '',
  ariaLabel,
  posterSrc,
  reducedMotionFallback,
  prefersReducedMotion,
  onFrameFocus,
}: SequenceCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const posterImgRef = useRef<HTMLImageElement | null>(null);
  const lastDrawnKeyRef = useRef<string>('');
  const sizeRef = useRef<{ width: number; height: number }>({ width: 0, height: 0 });
  const imagesRef = useRef(images);
  imagesRef.current = images;

  const scale = useTransform(progress, [0, 1], [1, 1.07]);

  const drawFrame = useCallback(
    (frameIndex: number, force = false) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const clampedIndex = Math.max(0, Math.min(totalFrames - 1, frameIndex));

      let img = imagesRef.current[clampedIndex];
      let sourceKey = `frame-${clampedIndex}`;

      // Fall back to the nearest already-loaded frame
      if (!img) {
        for (let offset = 1; offset < totalFrames; offset++) {
          if (clampedIndex - offset >= 0 && imagesRef.current[clampedIndex - offset]) {
            img = imagesRef.current[clampedIndex - offset];
            sourceKey = `frame-${clampedIndex - offset}`;
            break;
          }
          if (clampedIndex + offset < totalFrames && imagesRef.current[clampedIndex + offset]) {
            img = imagesRef.current[clampedIndex + offset];
            sourceKey = `frame-${clampedIndex + offset}`;
            break;
          }
        }
      }

      // Then the poster, so the canvas is never an empty hole
      if (!img && posterImgRef.current?.complete && posterImgRef.current.naturalWidth > 0) {
        img = posterImgRef.current;
        sourceKey = 'poster';
      }

      if (!img || !img.complete || img.naturalWidth === 0) {
        // Leave the canvas transparent so the priority <Image> poster below shows through
        return;
      }

      if (!force && lastDrawnKeyRef.current === sourceKey) return;

      const { width, height } = sizeRef.current;
      if (width === 0 || height === 0) return;

      const imgRatio = img.naturalWidth / img.naturalHeight;
      const canvasRatio = width / height;

      let drawWidth = width;
      let drawHeight = height;
      let offsetX = 0;
      let offsetY = 0;

      if (canvasRatio > imgRatio) {
        drawWidth = width;
        drawHeight = width / imgRatio;
        offsetY = (height - drawHeight) / 2;
      } else {
        drawHeight = height;
        drawWidth = height * imgRatio;
        offsetX = (width - drawWidth) / 2;
      }

      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);

      lastDrawnKeyRef.current = sourceKey;
    },
    [totalFrames]
  );

  // Cache the poster so the canvas can draw it before any sequence frame lands
  useEffect(() => {
    if (!posterSrc || prefersReducedMotion) return;

    let cancelled = false;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (cancelled) return;
      posterImgRef.current = img;
      drawFrame(Math.round(progress.get() * (totalFrames - 1)), true);
    };
    img.src = posterSrc;

    return () => {
      cancelled = true;
    };
  }, [posterSrc, prefersReducedMotion, drawFrame, progress, totalFrames]);

  // DPR-aware sizing and object-cover drawing
  useEffect(() => {
    if (prefersReducedMotion) return;

    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;

      sizeRef.current = { width, height };
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      drawFrame(Math.round(progress.get() * (totalFrames - 1)), true);
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [drawFrame, prefersReducedMotion, progress, totalFrames]);

  // New frames arriving always repaint the current frame
  useEffect(() => {
    if (prefersReducedMotion) return;
    drawFrame(Math.round(progress.get() * (totalFrames - 1)), true);
  }, [images, drawFrame, prefersReducedMotion, progress, totalFrames]);

  // rAF loop: redraw only when the integer frame index actually changes
  useEffect(() => {
    if (prefersReducedMotion) return;

    let rafId = 0;
    let pendingFrame = Math.round(progress.get() * (totalFrames - 1));
    let dirty = true;

    const unsubscribe = progress.on('change', (latest) => {
      const nextFrame = Math.round(latest * (totalFrames - 1));
      onFrameFocus?.(nextFrame);

      if (nextFrame !== pendingFrame) {
        pendingFrame = nextFrame;
        dirty = true;
      }
    });

    const loop = () => {
      if (dirty) {
        drawFrame(pendingFrame);
        dirty = false;
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      unsubscribe();
      cancelAnimationFrame(rafId);
    };
  }, [drawFrame, onFrameFocus, prefersReducedMotion, progress, totalFrames]);

  if (prefersReducedMotion) {
    return (
      <div className={`h-full w-full overflow-hidden bg-transparent ${className}`}>
        {reducedMotionFallback && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={reducedMotionFallback}
            alt={ariaLabel}
            className="h-full w-full object-cover"
          />
        )}
      </div>
    );
  }

  return (
    <m.div style={{ scale }} className={`h-full w-full will-change-transform ${className}`}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={ariaLabel}
        className="block h-full w-full bg-transparent"
      />
    </m.div>
  );
}
