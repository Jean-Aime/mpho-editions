import { useEffect, useRef, useState } from 'react';
import {
  readConsent,
  saveConsent,
  type CookieConsentChoice,
} from '../lib/consent';
import { useFocusTrap } from '../lib/useFocusTrap';
import { BrandLogo } from './BrandMarks';

interface CookieConsentProps {
  /** The notice waits until the visitor has entered the experience. */
  active: boolean;
  settingsOpen: boolean;
  onCloseSettings: () => void;
}

const quietButton =
  'inline-flex min-h-[40px] items-center justify-center rounded-full border border-[#E5C99B]/30 px-4 font-mono text-[10px] uppercase tracking-[0.14em] text-[#F5F3EE]/85 transition-colors hover:border-[#E5C99B]/70 hover:text-[#E5C99B]';
const goldButton =
  'inline-flex min-h-[40px] items-center justify-center rounded-full bg-[#E5C99B] px-5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#0C1713] transition-colors hover:bg-[#C8A26A]';

export function CookieConsent({
  active,
  settingsOpen,
  onCloseSettings,
}: CookieConsentProps) {
  const [choice, setChoice] = useState<CookieConsentChoice | null>(() => readConsent());
  const [analytics, setAnalytics] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  useFocusTrap(settingsOpen, settingsRef, onCloseSettings);

  useEffect(() => {
    if (!settingsOpen) return;
    setAnalytics(choice?.analytics ?? false);
    const timer = window.setTimeout(() => {
      settingsRef.current
        ?.querySelector<HTMLElement>('input[type="checkbox"]:not([disabled]), button')
        ?.focus();
    }, 80);
    return () => window.clearTimeout(timer);
    // Sync the checkboxes only when the dialog opens.
  }, [settingsOpen]);

  useEffect(() => {
    if (!settingsOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [settingsOpen]);

  const choose = (allowAnalytics: boolean) => {
    const next = saveConsent(allowAnalytics);
    setChoice(next);
    onCloseSettings();
  };

  const showNotice = active && !choice && !settingsOpen;

  return (
    <>
      {showNotice ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,calc(env(safe-area-inset-bottom)_+_0.75rem))] z-[75] flex justify-center px-4">
          <div
            role="region"
            aria-label="Cookie choices"
            className="pointer-events-auto w-full max-w-[440px] animate-[modalIn_420ms_cubic-bezier(0.22,1,0.36,1)_both] rounded-2xl border border-[#E5C99B]/20 bg-[#0F1E19]/95 p-4 text-[#F5F3EE] shadow-[0_24px_80px_-20px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:p-6"
          >
          <div className="flex items-start gap-3">
            <span className="mt-1 shrink-0">
              <BrandLogo tone="on-dark" className="h-6 w-[76px] sm:h-7 sm:w-[96px]" />
            </span>
            <div className="min-w-0">
              <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#E5C99B]/75">
                Cookies &amp; privacy
              </p>
              <p className="mt-2 text-[13px] leading-[1.65] text-[#F5F3EE]/75">
                We use one essential cookie to remember your choice. Optional analytics stay off
                unless you accept.{' '}
                <a
                  href="/legal#cookies"
                  className="text-[#E5C99B] underline underline-offset-2 transition-colors hover:text-white"
                >
                  Cookie policy
                </a>
                .
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => choose(false)} className={quietButton}>
              Essential only
            </button>
            <button type="button" onClick={() => choose(true)} className={goldButton}>
              Accept all
            </button>
          </div>
          </div>
        </div>
      ) : null}

      {settingsOpen ? (
        <div className="fixed inset-0 z-[95]">
          <div
            role="presentation"
            onClick={onCloseSettings}
            className="absolute inset-0 animate-[backdropIn_320ms_ease-out_both] bg-[#06100C]/70 backdrop-blur-[6px]"
          />
          <div
            data-lenis-prevent
            className="absolute inset-0 flex touch-pan-y items-start justify-center overflow-y-auto overscroll-contain p-4 py-6 sm:items-center sm:p-6"
          >
            <div
              ref={settingsRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="cookie-settings-title"
              aria-describedby="cookie-settings-copy"
              className="relative my-auto w-full max-w-[520px] animate-[modalIn_420ms_cubic-bezier(0.22,1,0.36,1)_both] rounded-[22px] border border-[#E5C99B]/20 bg-[#0C1713] p-6 text-[#F5F3EE] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)] sm:p-8"
            >
              <header className="flex items-start justify-between gap-4">
                <div>
                  <BrandLogo tone="on-dark" className="mb-3 h-7 w-[104px]" />
                  <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#C8A26A]">
                    Cookies &amp; privacy
                  </p>
                  <h2
                    id="cookie-settings-title"
                    className="mt-3 text-[24px] font-semibold tracking-[-0.02em] sm:text-[26px]"
                  >
                    Cookie settings
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onCloseSettings}
                  aria-label="Close cookie settings"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 transition-colors hover:bg-[#E5C99B] hover:text-[#0C1713]"
                >
                  <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true">
                    <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.4" />
                  </svg>
                </button>
              </header>

              <p
                id="cookie-settings-copy"
                className="mt-3 text-[13px] leading-[1.65] text-[#F5F3EE]/65"
              >
                Choose which cookies this site may use. You can change this at any time.
              </p>

              <div className="mt-5 grid gap-3">
                <div className="flex items-start justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div>
                    <p className="text-[13px] font-medium text-[#F5F3EE]">Strictly necessary</p>
                    <p className="mt-1 text-[12px] leading-[1.6] text-[#F5F3EE]/55">
                      Remembers your cookie choice. This cookie is always on because the site
                      needs it.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked
                    disabled
                    aria-label="Strictly necessary cookies, always on"
                    className="mt-1 h-4 w-4 shrink-0 accent-[#C8A26A]"
                  />
                </div>

                <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition-colors hover:border-[#E5C99B]/25">
                  <span>
                    <span className="block text-[13px] font-medium text-[#F5F3EE]">Analytics</span>
                    <span className="mt-1 block text-[12px] leading-[1.6] text-[#F5F3EE]/55">
                      Helps us understand how the site is used. No analytics tool is connected
                      right now, so nothing is loaded.
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={analytics}
                    onChange={(event) => setAnalytics(event.target.checked)}
                    className="mt-1 h-4 w-4 shrink-0 accent-[#C8A26A]"
                  />
                </label>
              </div>

              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <a
                  href="/legal#cookies"
                  className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#E5C99B]/80 underline underline-offset-2 transition-colors hover:text-[#E5C99B]"
                >
                  Cookie policy
                </a>
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <button type="button" onClick={onCloseSettings} className={quietButton}>
                    Cancel
                  </button>
                  <button type="button" onClick={() => choose(analytics)} className={goldButton}>
                    Save choices
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
