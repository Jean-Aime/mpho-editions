import { useEffect, useRef, useState } from 'react';
import {
  fillCopy,
  finalCta,
  footer,
  hudDrawers,
  type DrawerContent,
} from '../config/experienceConfig';
import { setZone } from '../lib/scroll';
import { BrandLogo } from './BrandMarks';
import { RevealText } from './RevealText';

interface FinalSectionProps {
  onOpenDrawer: (content: DrawerContent) => void;
  onInquiry: () => void;
  onOpenCookieSettings: () => void;
}

const ArrowUpRight = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
    <path d="M3.2 10.8 10.8 3.2M10.8 3.2H4.6M10.8 3.2v6.2" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);

export function FinalSection({
  onOpenDrawer,
  onInquiry,
  onOpenCookieSettings,
}: FinalSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [inView, setInView] = useState(false);
  const socials = footer.socials ?? [];

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting);
      if (entry.isIntersecting) setZone('final');
    }, { threshold: 0.25 });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative z-10 overflow-hidden bg-[linear-gradient(180deg,#0C1713_0%,#152A22_55%,#1B362D_100%)] px-6 pb-16 pt-24 sm:px-10 sm:pb-10 sm:pt-28"
    >
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {[
          ['16%', '22%', 2.4],
          ['82%', '34%', 1.8],
          ['58%', '16%', 2.2],
          ['34%', '72%', 1.6],
          ['72%', '80%', 2],
        ].map(([left, top, size], i) => (
          <span
            key={i}
            className="absolute animate-pulse-soft rounded-full bg-[#E5C99B]/70"
            style={{
              left: left as string,
              top: top as string,
              width: `${size}px`,
              height: `${size}px`,
              animationDelay: `${i * 1.1}s`,
            }}
          />
        ))}
      </div>

      <div className="relative mx-auto flex max-w-[900px] flex-col items-center pb-6 pt-6 text-center sm:pb-24 sm:pt-10">
        <span className="inline-flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-[#E5C99B]/70">
          <BrandLogo tone="on-dark" className="h-5 w-[72px]" />
          <span className="h-3 w-px bg-[#E5C99B]/30" aria-hidden="true" />
          Reservations
        </span>

        <h2 className="mt-8 text-balance font-semibold leading-[1.08] tracking-[-0.035em] text-[#F5F3EE] text-[clamp(1.95rem,3.8vw,3.75rem)] sm:leading-[1.04]">
          <RevealText text={fillCopy(finalCta.sans)} active={inView} />
          <br />
          <span className="font-serif font-normal italic text-[#E5C99B]">
            <RevealText text={fillCopy(finalCta.serif)} active={inView} delay={120} />
          </span>
        </h2>

        <div className="mt-8 flex items-center justify-center gap-2 sm:mt-10">
          <button
            type="button"
            onClick={onInquiry}
            className="glass-pill whitespace-nowrap border-[#E5C99B]/50 bg-[#E5C99B]/10 px-5 text-[10px] tracking-[0.12em] text-[#F5F3EE] backdrop-blur-md transition-colors duration-300 hover:bg-[#E5C99B] hover:text-[#0C1713] sm:px-7 sm:text-[11px] sm:tracking-[0.18em]"
          >
            {finalCta.button}
          </button>
          <button
            type="button"
            onClick={onInquiry}
            aria-label={finalCta.button}
            className="arrow-circle bg-[#E5C99B] text-[#0C1713]"
          >
            <ArrowUpRight />
          </button>
        </div>
      </div>

      <footer className="relative mx-auto max-w-[1180px]">
        <div className="grid gap-3 border-t border-[#E5C99B]/20 py-5 text-[10px] text-[#F5F3EE]/65 sm:py-6 sm:text-[11px] md:grid-cols-3 md:items-center">
          <span className="font-mono uppercase tracking-[0.12em]">{footer.left}</span>

          <button
            type="button"
            onClick={() => onOpenDrawer(hudDrawers.sustainability)}
            className="text-left transition-colors hover:text-[#E5C99B] md:text-center"
          >
            {footer.center}
          </button>

          <span className="font-mono uppercase tracking-[0.12em] md:text-right">{footer.right}</span>
        </div>

        {socials.length > 0 ? (
          <div className="flex flex-wrap items-center justify-center gap-2 border-t border-[#E5C99B]/10 py-5 sm:py-6">
            {socials.map((social, index) => (
              <a
                key={`${social.label}-${index}`}
                href={social.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#E5C99B]/25 px-4 font-mono text-[9px] uppercase tracking-[0.16em] text-[#F5F3EE]/70 transition-colors duration-300 hover:border-[#E5C99B]/60 hover:text-[#E5C99B]"
              >
                {social.label}
                <ArrowUpRight />
              </a>
            ))}
          </div>
        ) : null}

        <nav
          aria-label="Legal and cookie settings"
          className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-[#E5C99B]/10 py-4 font-mono text-[9px] uppercase tracking-[0.16em] text-[#F5F3EE]/45 sm:gap-x-5"
        >
          <a href="/legal#privacy" className="transition-colors hover:text-[#E5C99B]">
            Privacy
          </a>
          <a href="/legal#cookies" className="transition-colors hover:text-[#E5C99B]">
            Cookies
          </a>
          <button
            type="button"
            onClick={onOpenCookieSettings}
            className="uppercase tracking-[0.16em] transition-colors hover:text-[#E5C99B]"
          >
            Cookie settings
          </button>
          <a href="/legal#terms" className="transition-colors hover:text-[#E5C99B]">
            Terms
          </a>
          <a href="/legal#security" className="transition-colors hover:text-[#E5C99B]">
            Security
          </a>
        </nav>

        <p className="relative pb-2 text-center font-mono text-[9px] uppercase tracking-[0.22em] text-[#F5F3EE]/25 sm:pb-4">
          {fillCopy(footer.copyright)}
        </p>
      </footer>
    </section>
  );
}
