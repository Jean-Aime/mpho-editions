import { useEffect, useRef, useState } from 'react';
import type { DrawerContent } from '../config/experienceConfig';
import { useFocusTrap } from '../lib/useFocusTrap';
import { BrandLogo } from './BrandMarks';
import { ScrambleText } from './ScrambleText';

interface DetailDrawerProps {
  content: DrawerContent | null;
  onClose: () => void;
}

function renderParagraphs(text: string) {
  const paragraphs = text
    .trim()
    .split(/\n[ \t]*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return paragraphs.map((paragraph, index) => (
    <p key={`${index}-${paragraph.slice(0, 24)}`}>{paragraph}</p>
  ));
}

/** Left slide-over drawer used by every chapter CTA, hotspot and footer link. */
export function DetailDrawer({ content, onClose }: DetailDrawerProps) {
  const [rendered, setRendered] = useState<DrawerContent | null>(content);
  /** false = entered (or entering), true = playing the exit transition */
  const [closing, setClosing] = useState(false);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (content) {
      setRendered(content);
      setClosing(false);
      return;
    }

    setClosing(true);
    const timer = window.setTimeout(() => setRendered(null), 560);
    return () => window.clearTimeout(timer);
  }, [content]);

  useFocusTrap(Boolean(content), panelRef, onClose);

  if (!rendered) return null;

  return (
    <div
      className="fixed inset-0 z-[80]"
      style={{ pointerEvents: closing ? 'none' : 'auto' }}
      aria-hidden={closing}
    >
      <div
        role="presentation"
        onClick={onClose}
        className={`absolute inset-0 bg-[#06100C]/60 backdrop-blur-[3px] ${
          closing
            ? 'opacity-0 transition-opacity duration-500'
            : 'animate-[backdropIn_420ms_ease-out_both]'
        }`}
      />

      <aside
        ref={panelRef}
        className={`absolute left-0 top-0 h-full w-[min(420px,92vw)] p-4 ${
          closing
            ? '-translate-x-[110%] transition-transform duration-[520ms] [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]'
            : 'animate-[drawerIn_560ms_cubic-bezier(0.22,1,0.36,1)_both]'
        }`}
        role="dialog"
        aria-modal="true"
        aria-label={rendered.title}
      >
        <div className="relative flex h-[calc(100svh-32px)] flex-col overflow-y-auto overscroll-contain rounded-[20px] bg-[#F5F3EE] px-6 py-6 text-[#0C1713] shadow-[0_30px_80px_-20px_rgba(6,16,12,0.6)] no-scrollbar sm:px-7">
          {/* topographic watermark */}
          <svg
            className="pointer-events-none absolute -right-16 top-24 h-72 w-72 text-[#1B362D]/[0.09]"
            viewBox="0 0 320 320"
            fill="none"
            aria-hidden="true"
          >
            <ellipse cx="160" cy="176" rx="128" ry="52" stroke="currentColor" strokeWidth="1" />
            <ellipse cx="160" cy="170" rx="98" ry="38" stroke="currentColor" strokeWidth="1" />
            <ellipse cx="160" cy="164" rx="68" ry="25" stroke="currentColor" strokeWidth="1" />
            <ellipse cx="160" cy="159" rx="38" ry="12" stroke="currentColor" strokeWidth="0.8" />
            <circle cx="160" cy="58" r="3" fill="currentColor" />
          </svg>

          <header className="flex items-center justify-between">
            <BrandLogo tone="on-light" className="h-7 w-[112px]" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#0C1713]/12 text-[#0C1713] transition-colors hover:bg-[#1B362D] hover:text-[#F5F3EE]"
            >
              <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.4" />
              </svg>
            </button>
          </header>

          <div className="mt-10">
            <p className="font-mono text-[9px] uppercase tracking-[0.28em] text-[#1B362D]/60">
              {rendered.kicker ?? 'Sanctuary detail'}
            </p>
            <h3 className="mt-3 text-[clamp(1.5rem,7vw,1.875rem)] font-semibold leading-[1.05] tracking-[-0.02em] text-[#0C1713]">
              <ScrambleText key={rendered.title} text={rendered.title} active={!closing} />
            </h3>
            <span className="mt-4 block h-px w-12 bg-[#C8A26A]" />
          </div>

          <div className="mt-7">
            <div className="flex items-start gap-2">
              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#C8A26A]" />
              <p className="text-[13px] font-semibold leading-none text-[#0C1713]">
                {rendered.fact.label}
              </p>
            </div>
            <div className="mt-3 space-y-3 text-[13.5px] leading-[1.7] text-[#33473C]">
              {renderParagraphs(rendered.fact.body)}
            </div>
          </div>

          <div className="mt-auto pt-8">
            <div className="rounded-2xl bg-[#1B362D]/[0.06] p-5">
              <div className="flex items-start gap-2">
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#1B362D]" />
                <p className="text-[13px] font-semibold leading-none text-[#0C1713]">
                  {rendered.practice.label}
                </p>
              </div>
              <div className="mt-3 space-y-2 text-[12.5px] leading-[1.65] text-[#3C5245]">
                {renderParagraphs(rendered.practice.body)}
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
