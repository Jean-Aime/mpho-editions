import type { CSSProperties } from 'react';

interface RevealTextProps {
  text: string;
  /** when this flips true the text fades and rises into place */
  active: boolean;
  className?: string;
  /** delay before the reveal starts, ms */
  delay?: number;
}

/** Plain fade-and-rise reveal for headings and copy. */
export function RevealText({ text, active, className, delay = 0 }: RevealTextProps) {
  return (
    <span
      className={`reveal-text ${active ? 'is-active' : ''} ${className ?? ''}`}
      style={{ '--reveal-delay': `${delay}ms` } as CSSProperties}
    >
      {text}
    </span>
  );
}
