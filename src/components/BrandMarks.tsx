import { brand } from '../config/experienceConfig';

export function BrandLogo({
  className,
  tone = 'on-dark',
}: {
  className?: string;
  tone?: 'on-dark' | 'on-light';
}) {
  return (
    <svg
      viewBox="500 2900 8200 2500"
      preserveAspectRatio="xMidYMid meet"
      className={className}
      role="img"
      aria-label={brand.logo.wordmark}
      style={
        tone === 'on-dark'
          ? { filter: 'invert(1)', mixBlendMode: 'screen' }
          : { mixBlendMode: 'multiply' }
      }
    >
      <image href="/images/logo.png" x="0" y="0" width="9240" height="8624" />
    </svg>
  );
}

/** Leaf icon mark — pure SVG so it scales and inherits currentColor. */
export function BrandMark({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 21c0-7 4.6-12.6 9-14.4C21 14.6 17.1 20.3 12 21Z"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path
        d="M12 21C12 14 7.4 8.4 3 6.6 3 14.6 6.9 20.3 12 21Z"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path d="M12 21V9.4" stroke="currentColor" strokeWidth="0.9" opacity="0.7" />
    </svg>
  );
}

export function BrandWordmark({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-baseline gap-2 ${className ?? ''}`}>
      <BrandMark size={18} />
      <span className="font-serif text-[22px] italic leading-none tracking-[-0.01em]">
        {brand.logo.wordmark}
      </span>
    </span>
  );
}

export function ParentWordmark({ className }: { className?: string }) {
  return (
    <span
      className={`font-mono text-[10px] uppercase tracking-[0.28em] ${className ?? ''}`}
    >
      {brand.parent.wordmark}
    </span>
  );
}

/** Topographic contour motif that rotates behind the preloader wordmark. */
export function OrbitMotif({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
      <ellipse cx="160" cy="186" rx="132" ry="54" stroke="currentColor" strokeWidth="0.7" opacity="0.5" />
      <ellipse
        cx="160"
        cy="178"
        rx="103"
        ry="41"
        stroke="currentColor"
        strokeWidth="0.6"
        strokeDasharray="2 9"
        opacity="0.4"
      />
      <ellipse cx="160" cy="171" rx="74" ry="29" stroke="currentColor" strokeWidth="0.7" opacity="0.38" />
      <ellipse cx="160" cy="165" rx="46" ry="17" stroke="currentColor" strokeWidth="0.6" opacity="0.3" />
      <ellipse cx="160" cy="160" rx="20" ry="7" stroke="currentColor" strokeWidth="0.6" opacity="0.25" />
      <circle cx="160" cy="52" r="2.4" fill="currentColor" opacity="0.7" />
    </svg>
  );
}

export function AgencyWordmark({ className, name }: { className?: string; name?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ''}`}>
      <BrandMark size={14} />
      <span className="font-mono text-[10px] uppercase tracking-[0.22em]">
        {name ?? brand.logo.wordmark}
      </span>
    </span>
  );
}
