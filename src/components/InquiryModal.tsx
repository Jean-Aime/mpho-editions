import { useEffect, useRef, useState, type FormEvent } from 'react';
import { footer } from '../config/experienceConfig';
import { useFocusTrap } from '../lib/useFocusTrap';
import { BrandLogo } from './BrandMarks';

interface InquiryModalProps {
  open: boolean;
  onClose: () => void;
  /** Current stay planner estimate, sent with the inquiry. */
  stayBrief?: string;
}

const PROPERTIES = ['Mila Nest'];

const fieldClass =
  'mt-2 min-h-[44px] w-full rounded-xl border border-white/12 bg-white/[0.04] px-4 py-3 text-[16px] text-[#F5F3EE] outline-none transition-colors placeholder:text-white/30 focus:border-[#E5C99B]/60 sm:text-[15px]';
const labelClass = 'font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#E5C99B]/75';

/** Private inquiry modal opened from the Section 8 CTA (and the HUD pill). */
export function InquiryModal({ open, onClose, stayBrief = '' }: InquiryModalProps) {
  const [sent, setSent] = useState(false);
  const [status, setStatus] = useState<'idle' | 'sending' | 'error'>('idle');
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [property, setProperty] = useState(PROPERTIES[0]);
  const [arrival, setArrival] = useState('');
  const [departure, setDeparture] = useState('');
  const [message, setMessage] = useState('');
  // Honeypot field for bots. Hidden from visitors.
  const [website, setWebsite] = useState('');
  const nameRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useFocusTrap(open, panelRef, onClose);

  useEffect(() => {
    if (!open) return;
    setSent(false);
    setStatus('idle');
    setError('');
    const focusTimer = window.setTimeout(() => nameRef.current?.focus(), 160);
    return () => window.clearTimeout(focusTimer);
  }, [open]);

  if (!open) return null;

  const firstName = name.trim().split(/\s+/)[0] ?? '';

  const submitInquiry = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'sending') return;
    setStatus('sending');
    setError('');
    try {
      if (!website.trim()) {
        const inquiryMessage = stayBrief
          ? [message.trim(), `Stay planner: ${stayBrief}`].filter(Boolean).join('\n\n')
          : message.trim();

        if (import.meta.env.VITE_INQUIRY_USE_WEBHOOK === 'true') {
          const response = await fetch('/api/inquiry', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name,
              email,
              property,
              arrival,
              departure,
              message: inquiryMessage,
              website,
            }),
          });
          const data = (await response.json().catch(() => ({}))) as { error?: unknown };
          if (!response.ok) {
            throw new Error(
              typeof data.error === 'string'
                ? data.error
                : 'We could not send your inquiry. Please try again in a moment.',
            );
          }
        } else {
          const accessKey = import.meta.env.VITE_WEB3FORMS_ACCESS_KEY?.trim();
          if (!accessKey) {
            throw new Error('The inquiry form is not connected yet. Please try again later.');
          }
          const response = await fetch('https://api.web3forms.com/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
              access_key: accessKey,
              subject: `Stay inquiry — ${property} — ${name.trim()}`,
              from_name: 'Mpho Editions website',
              replyto: email.trim(),
              name: name.trim(),
              email: email.trim(),
              property,
              arrival: arrival || 'Not set',
              departure: departure || 'Not set',
              message: inquiryMessage || 'No extra message',
              botcheck: false,
            }),
          });
          const data = (await response.json().catch(() => ({}))) as {
            success?: boolean;
            message?: string;
          };
          if (!response.ok || data.success !== true) {
            throw new Error(
              data.message || 'We could not send your inquiry. Please try again in a moment.',
            );
          }
        }
      }
      setSent(true);
      setStatus('idle');
    } catch (submitError) {
      setStatus('error');
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'We could not send your inquiry. Please try again in a moment.',
      );
    }
  };

  return (
    <div className="fixed inset-0 z-[90]">
      <div
        role="presentation"
        onClick={onClose}
        className="absolute inset-0 animate-[backdropIn_320ms_ease-out_both] bg-[#06100C]/70 backdrop-blur-[6px]"
      />

      <div
        data-lenis-prevent
        className="absolute inset-0 flex touch-pan-y items-start justify-center overflow-y-auto overscroll-contain p-4 py-6 sm:items-center sm:p-6"
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="inquiry-title"
          className="relative my-auto w-full max-w-[560px] animate-[modalIn_480ms_cubic-bezier(0.22,1,0.36,1)_both] rounded-[22px] border border-[#E5C99B]/20 bg-[#0C1713] p-6 text-[#F5F3EE] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)] sm:p-9"
        >
          <div
            className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#C8A26A]/10 blur-3xl"
            aria-hidden="true"
          />

          <header className="relative flex items-start justify-between gap-4">
            <BrandLogo tone="on-dark" className="h-8 w-[128px]" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close inquiry"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 transition-colors hover:bg-[#E5C99B] hover:text-[#0C1713]"
            >
              <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.4" />
              </svg>
            </button>
          </header>

          {sent ? (
            <div role="status" aria-live="polite" className="relative mt-8 pb-2">
              <p className="font-mono text-[9px] uppercase tracking-[0.26em] text-[#C8A26A]">
                Inquiry received
              </p>
              <h3
                id="inquiry-title"
                className="mt-4 text-balance font-serif text-[clamp(1.9rem,6vw,2.5rem)] italic leading-[1.1] text-[#F5F3EE]"
              >
                Thank you{firstName ? `, ${firstName}` : ''}.
              </h3>
              <p className="mt-4 text-[14px] leading-[1.75] text-[#F5F3EE]/70">
                We have your request for <span className="text-[#E5C99B]">{property}</span>. Our
                reservations team will write within 48 hours to begin planning the details of your
                stay.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="glass-pill mt-8 border-[#E5C99B]/50 bg-[#E5C99B] px-7 text-[#0C1713] hover:bg-[#C8A26A]"
              >
                Close
              </button>
            </div>
          ) : (
            <form className="relative mt-7" onSubmit={submitInquiry}>
              <h3 id="inquiry-title" className="text-[24px] font-semibold tracking-[-0.02em] sm:text-[26px]">
                Request a private inquiry
              </h3>
              <p className="mt-2 text-[13px] leading-[1.6] text-[#F5F3EE]/60">
                Tell us who is travelling and when. Everything else we will arrange from Kinigi.
              </p>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <label className="block">
                  <span className={labelClass}>Name</span>
                  <input
                    ref={nameRef}
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Your full name"
                    className={fieldClass}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>Email</span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    className={fieldClass}
                  />
                </label>
              </div>

              <label className="mt-5 block">
                <span className={labelClass}>Preferred property</span>
                <select
                  value={property}
                  onChange={(event) => setProperty(event.target.value)}
                  className={`${fieldClass} cursor-pointer appearance-none`}
                >
                  {PROPERTIES.map((option) => (
                    <option key={option} value={option} className="bg-[#0C1713] text-[#F5F3EE]">
                      {option}
                    </option>
                  ))}
                </select>
              </label>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <label className="block">
                  <span className={labelClass}>Arrival</span>
                  <input
                    type="date"
                    value={arrival}
                    onChange={(event) => setArrival(event.target.value)}
                    className={`${fieldClass} [color-scheme:dark]`}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Departure</span>
                  <input
                    type="date"
                    value={departure}
                    min={arrival || undefined}
                    onChange={(event) => setDeparture(event.target.value)}
                    className={`${fieldClass} [color-scheme:dark]`}
                  />
                </label>
              </div>

              <label className="mt-5 block">
                <span className={labelClass}>Message</span>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Gorilla permits, celebrations, dietary notes — anything we should know."
                  className={`${fieldClass} min-h-[96px] resize-none`}
                />
              </label>

              {stayBrief ? (
                <div className="mt-5 rounded-xl border border-[#E5C99B]/20 bg-[#E5C99B]/[0.06] px-4 py-3">
                  <span className={labelClass}>Your stay planner estimate</span>
                  <p className="mt-1.5 text-[12px] leading-[1.6] text-[#F5F3EE]/75">{stayBrief}</p>
                </div>
              ) : null}

              <input
                type="text"
                name="website"
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
              />

              {status === 'error' && error ? (
                <p
                  role="alert"
                  className="mt-5 rounded-xl border border-[#E5C99B]/35 bg-[#E5C99B]/10 px-4 py-3 text-[13px] leading-[1.6] text-[#F5F3EE]"
                >
                  {error}
                </p>
              ) : null}

              <div className="mt-7 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="submit"
                  disabled={status === 'sending'}
                  className="glass-pill w-full border-[#E5C99B]/50 bg-[#E5C99B] px-7 text-[#0C1713] transition-opacity hover:bg-[#C8A26A] disabled:cursor-wait disabled:opacity-60 sm:w-auto"
                >
                  {status === 'sending' ? 'Sending…' : 'Send inquiry'}
                </button>
                <p className="font-mono text-[9px] uppercase leading-[1.6] tracking-[0.16em] text-[#F5F3EE]/40">
                  {footer.left}
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
