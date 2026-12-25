import { useEffect, useState, useSyncExternalStore } from 'react';
import { brand, chapters, indexItems, stay } from '../config/experienceConfig';
import { getScrollVersion, scrollState, subscribeScroll } from '../lib/scroll';
import { scrollToTop } from '../scroll/ScrollManager';
import { BrandLogo } from './BrandMarks';

interface HudProps {
  sound: boolean;
  onToggleSound: () => void;
  onOpenInquiry: () => void;
}

/** Persistent fixed HUD over the shared background. */
export function Hud({ sound, onToggleSound, onOpenInquiry }: HudProps) {
  useSyncExternalStore(subscribeScroll, getScrollVersion, getScrollVersion);
  const [region, setRegion] = useState(brand.defaultRegion);
  // The index always starts fully visible on load. Tablets in portrait get the
  // expanded compact index; phones and short screens still start folded.
  const [indexOpen, setIndexOpen] = useState(
    () =>
      typeof window !== 'undefined' &&
      window
        .matchMedia('(min-width: 640px) and (min-height: 621px) and (max-aspect-ratio: 19/20)')
        .matches,
  );
  const [desktopOpen, setDesktopOpen] = useState(true);

  const light = scrollState.light;
  const inFinal = scrollState.zone === 'final' && !scrollState.runActive;
  const active = chapters[scrollState.chapterIndex];

  const activeId = scrollState.runActive
    ? active?.id
    : scrollState.zone === 'estimator'
      ? 'estimator'
      : null;
  const activeItem = indexItems.find((item) => item.id === activeId);
  const currentIndex = activeItem?.index ?? 1;
  const total = indexItems.length;

  // Phones and short screens fold the compact index when the chapter changes;
  // tablets keep it open until the visitor folds it.
  useEffect(() => {
    if (
      window.matchMedia('(max-width: 639px), (max-height: 620px)').matches
    ) {
      setIndexOpen(false);
    }
  }, [activeId]);

  const ink = light ? 'text-[#0C1713]' : 'text-white';
  const softBorder = light ? 'border-[#0C1713]/15' : 'border-white/15';
  const glass = light ? 'bg-white/45' : 'bg-white/[0.06]';

  const list = (id?: string, className = '') => (
    <ul id={id} className={className}>
      {indexItems.map((item) => {
        const current = item.id === activeId;
        return (
          <li
            key={item.id}
            className={`flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] transition-opacity duration-300 ${
              current ? 'opacity-100' : 'opacity-55'
            }`}
            aria-current={current ? 'true' : undefined}
          >
            <span className="tabular-nums">{String(item.index).padStart(2, '0')}</span>
            <span className="flex-1 truncate">{item.label}</span>
            <span
              className={`h-1 w-1 rounded-full transition-colors duration-300 ${
                current ? (light ? 'bg-[#1B362D]' : 'bg-[#C8A26A]') : 'bg-transparent'
              }`}
            />
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className={`pointer-events-none fixed inset-0 z-40 ${ink}`}>
      {/* top center pill — MPHO EDITIONS | SANCTUARIES */}
      <div data-hud="pill" className="absolute hud-top-safe left-1/2 w-full max-w-[600px] -translate-x-1/2 px-3">
        <div
          className={`hud-pill pointer-events-auto mx-auto flex w-fit max-w-full items-center gap-2 rounded-full border ${softBorder} ${glass} py-1.5 pl-3 pr-1.5 backdrop-blur-xl transition-colors duration-500 sm:gap-2.5 sm:pl-4`}
        >
          <button
            type="button"
            onClick={scrollToTop}
            aria-label={`${brand.name} — back to top`}
            title="Back to top"
            className="hud-brand-btn shrink-0 cursor-pointer rounded-full transition-opacity duration-300 hover:opacity-75"
          >
            <BrandLogo
              tone={light ? 'on-light' : 'on-dark'}
              className="hud-brand h-7 w-[82px] sm:h-8 sm:w-[96px]"
            />
          </button>
          <span className="hud-divider h-3 w-px shrink-0 bg-current opacity-20" />
          <span className="hud-division shrink-0 font-mono text-[10px] uppercase tracking-[0.26em] opacity-70">
            {brand.logo.division}
          </span>
          <button
            type="button"
            onClick={onOpenInquiry}
            className={`hud-cta ml-0.5 inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-3.5 font-mono text-[9px] uppercase tracking-[0.14em] transition-colors duration-300 sm:h-9 sm:px-4 sm:text-[9.5px] sm:tracking-[0.16em] ${
              light
                ? 'bg-[#1B362D] text-[#F5F3EE] hover:bg-[#0C1713]'
                : 'bg-[#E5C99B] text-[#0C1713] hover:bg-[#C8A26A]'
            }`}
          >
            {brand.expertCta}
            <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M2 10L10 2M10 2H4M10 2v6" stroke="currentColor" strokeWidth="1.3" fill="none" />
            </svg>
          </button>
        </div>
      </div>

      {/* property selector: below the pill on phones, top-right from sm */}
      <div data-hud="region" className="absolute hud-selector">
        <div
          className={`pointer-events-auto relative flex items-center gap-2 rounded-full border ${softBorder} ${glass} px-3 py-2 backdrop-blur-xl transition-colors duration-500 ${
            light ? 'text-[#0C1713]/75' : 'text-white/70'
          }`}
        >
          <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="8" cy="8" r="6.4" stroke="currentColor" strokeWidth="1" />
            <path
              d="M1.6 8h12.8M8 1.6c2 1.8 3 4 3 6.4s-1 4.6-3 6.4c-2-1.8-3-4-3-6.4s1-4.6 3-6.4z"
              stroke="currentColor"
              strokeWidth="0.9"
            />
          </svg>
          <span aria-hidden="true" className="font-mono text-[10px] uppercase tracking-[0.16em]">
            {region}
          </span>
          <svg width="8" height="8" viewBox="0 0 10 10" fill="none" aria-hidden="true">
            <path d="M2 4l3 3 3-3" stroke="currentColor" strokeWidth="1.2" />
          </svg>
          <select
            value={region}
            onChange={(event) => setRegion(event.target.value)}
            aria-label="Select sanctuary"
            className="absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-full opacity-0"
          >
            {brand.regions.map((option) => (
              <option key={option.code} value={option.code} className="text-[#0C1713]">
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* mobile chapter index — collapsed by default, tap to expand */}
      <div
        data-hud="index-mobile"
        className={`hud-index-compact absolute hud-bottom-safe hud-left-safe w-[156px] overflow-hidden rounded-2xl border ${softBorder} ${glass} backdrop-blur-xl transition-all duration-500 ${
          scrollState.entered && !inFinal
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-2 opacity-0'
        }`}
      >
        <button
          type="button"
          onClick={() => setIndexOpen((open) => !open)}
          aria-expanded={indexOpen}
          aria-controls="chapter-index-mobile"
          className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
        >
          <span className="font-mono text-[8.5px] uppercase tracking-[0.22em] opacity-60">
            Index
          </span>
          <span className="flex items-center gap-1.5 font-mono text-[9px] tabular-nums opacity-70">
            {String(currentIndex).padStart(2, '0')}/{String(total).padStart(2, '0')}
            <svg
              width="9"
              height="9"
              viewBox="0 0 10 10"
              fill="none"
              aria-hidden="true"
              className={`transition-transform duration-300 ${indexOpen ? 'rotate-180' : ''}`}
            >
              <path d="M2 4l3 3 3-3" stroke="currentColor" strokeWidth="1.2" />
            </svg>
          </span>
        </button>
        {indexOpen ? (
          <>
            {list(
              'chapter-index-mobile',
              `space-y-[6px] border-t px-3 pb-3 pt-2 ${light ? 'border-[#0C1713]/10' : 'border-white/10'}`,
            )}
            <p
              className={`border-t px-3 pb-2.5 pt-2 font-mono text-[8px] uppercase tracking-[0.14em] opacity-55 ${
                light ? 'border-[#0C1713]/10' : 'border-white/10'
              }`}
            >
              Sanctuary → {stay.enableCalculator ? stay.navLabel : 'Inquire'}
            </p>
          </>
        ) : null}
      </div>

      {/* desktop / tablet chapter index — open on load, the visitor can minimise it */}
      <div
        data-hud="index-desktop"
        className={`hud-index-full absolute hud-bottom-safe hud-left-safe overflow-hidden rounded-2xl border ${softBorder} ${glass} backdrop-blur-xl transition-all duration-500 ${
          desktopOpen ? 'w-[188px] p-3.5' : 'p-0'
        } ${
          scrollState.entered && !inFinal
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-2 opacity-0'
        }`}
      >
        {desktopOpen ? (
          <>
            <button
              type="button"
              onClick={() => setDesktopOpen(false)}
              aria-expanded={true}
              aria-controls="chapter-index-desktop"
              aria-label="Minimise index"
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <span className="font-mono text-[9px] uppercase tracking-[0.24em] opacity-60">Index</span>
              <span className="flex items-center gap-1.5 font-mono text-[9px] tabular-nums opacity-60">
                {String(currentIndex).padStart(2, '0')}/{String(total).padStart(2, '0')}
                <svg
                  width="9"
                  height="9"
                  viewBox="0 0 10 10"
                  fill="none"
                  aria-hidden="true"
                  className="rotate-180"
                >
                  <path d="M2 4l3 3 3-3" stroke="currentColor" strokeWidth="1.2" />
                </svg>
              </span>
            </button>

            {list('chapter-index-desktop', 'mt-3 space-y-[5px]')}

            <div className={`mt-3 h-px w-full ${light ? 'bg-[#0C1713]/12' : 'bg-white/12'}`} />
            <p className="mt-2 font-mono text-[8.5px] uppercase tracking-[0.16em] opacity-55">
              Sanctuary → {stay.enableCalculator ? stay.navLabel : 'Inquire'}
            </p>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setDesktopOpen(true)}
            aria-expanded={false}
            aria-controls="chapter-index-desktop"
            aria-label="Show index"
            className="flex w-[156px] items-center justify-between gap-2 px-3 py-2.5 text-left"
          >
            <span className="font-mono text-[8.5px] uppercase tracking-[0.22em] opacity-60">
              Index
            </span>
            <span className="flex items-center gap-1.5 font-mono text-[9px] tabular-nums opacity-70">
              {String(currentIndex).padStart(2, '0')}/{String(total).padStart(2, '0')}
              <svg width="9" height="9" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                <path d="M2 4l3 3 3-3" stroke="currentColor" strokeWidth="1.2" />
              </svg>
            </span>
          </button>
        )}
      </div>

      {/* sound */}
      <button
        type="button"
        data-hud="sound"
        onClick={onToggleSound}
        className={`hud-sound pointer-events-auto absolute hud-bottom-safe hud-right-safe flex items-center gap-2 rounded-full border ${softBorder} ${glass} px-3 py-2.5 backdrop-blur-xl transition-colors duration-300 hover:opacity-90 sm:gap-2.5 sm:px-4`}
        aria-pressed={sound}
      >
        <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
          {[0, 1, 2].map((bar) => (
            <span
              key={bar}
              className={`w-[2px] rounded-full transition-all duration-500 ${
                sound ? (light ? 'bg-[#1B362D]' : 'bg-[#E5C99B]') : 'bg-current opacity-40'
              }`}
              style={{
                height: sound ? `${[6, 11, 8][bar]}px` : '3px',
                animation: sound ? `pulse-soft ${1.2 + bar * 0.35}s ease-in-out infinite` : undefined,
              }}
            />
          ))}
        </span>
        <span className="font-mono text-[9px] uppercase tracking-[0.16em]">
          {sound ? brand.sound.on : brand.sound.off}
        </span>
      </button>
    </div>
  );
}
