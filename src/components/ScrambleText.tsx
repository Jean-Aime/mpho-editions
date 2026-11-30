import { useEffect, useRef, useState } from 'react';
import { motion } from '../config/experienceConfig';
import { prefersReducedMotion } from '../lib/motionPref';

interface ScrambleTextProps {
  text: string;
  /** when this flips true the cipher decode runs once */
  active: boolean;
  className?: string;
  /** delay before the decode starts, ms */
  delay?: number;
}

const GLYPHS = motion.scramble.glyphs;

/**
 * Typography scramble / cipher decode.
 * Characters are revealed left to right over 450–650ms, cycling random glyphs
 * before locking into the final string.
 */
export function ScrambleText({ text, active, className, delay = 0 }: ScrambleTextProps) {
  const [display, setDisplay] = useState(active ? text : text.replace(/[^\s]/g, '\u00A0'));
  const frame = useRef(0);
  const started = useRef(false);
  const spanRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!active) {
      started.current = false;
      setDisplay(text.replace(/[^\s]/g, '\u00A0'));
      return;
    }
    if (started.current) return;
    started.current = true;

    // reduced motion: show the final copy immediately
    if (prefersReducedMotion()) {
      setDisplay(text);
      spanRef.current?.setAttribute('aria-label', text);
      return;
    }

    const duration =
      motion.scramble.minDuration +
      Math.random() * (motion.scramble.maxDuration - motion.scramble.minDuration);

    let timeout: number | undefined;
    let cancelled = false;

    const run = () => {
      const start = performance.now();
      const chars = text.split('');

      const tick = (now: number) => {
        if (cancelled) return;
        const elapsed = now - start;
        const progress = Math.min(1, elapsed / duration);
        // reveal cursor moves left to right with a little easing
        const cursor = progress * chars.length;

        let next = '';
        for (let i = 0; i < chars.length; i += 1) {
          const char = chars[i];
          if (char === ' ') {
            next += ' ';
            continue;
          }
          if (i < cursor - 1) {
            next += char;
          } else if (i < cursor + 2) {
            next += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          } else {
            next += '\u00A0';
          }
        }

        setDisplay(next);
        spanRef.current?.setAttribute('aria-label', text);

        if (progress < 1) {
          frame.current = requestAnimationFrame(tick);
        } else {
          setDisplay(text);
        }
      };

      frame.current = requestAnimationFrame(tick);
    };

    timeout = window.setTimeout(run, delay);

    return () => {
      cancelled = true;
      if (timeout) window.clearTimeout(timeout);
      cancelAnimationFrame(frame.current);
    };
  }, [active, delay, text]);

  return (
    <span ref={spanRef} className={className} aria-label={text}>
      {display}
    </span>
  );
}
