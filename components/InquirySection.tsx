'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Loader2 } from 'lucide-react';
import { RESORT_CONTENT, VILLAS, getVilla } from '@/lib/content';
import { EMPTY_INQUIRY, inquirySchema, type InquiryInput } from '@/lib/validation';
import { cn } from '@/lib/utils';

interface InquirySectionProps {
  selectedVilla: string;
}

type Status = 'idle' | 'submitting' | 'success' | 'error';

export function InquirySection({ selectedVilla }: InquirySectionProps) {
  const { inquiry } = RESORT_CONTENT;
  const [status, setStatus] = useState<Status>('idle');
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<InquiryInput>({
    resolver: zodResolver(inquirySchema),
    defaultValues: EMPTY_INQUIRY,
  });

  // Villa buttons elsewhere on the page hand over a slug id, never a name
  useEffect(() => {
    if (!selectedVilla) return;
    setValue('villa', selectedVilla as InquiryInput['villa'], { shouldValidate: true });
  }, [selectedVilla, setValue]);

  const chosenVilla = getVilla(watch('villa') ?? '');

  const onSubmit = handleSubmit(async (values) => {
    setStatus('submitting');
    setServerError(null);

    try {
      const response = await fetch('/api/inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });

      const payload = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setServerError(payload.error ?? 'We could not send that. Please try again.');
        setStatus('error');
        return;
      }

      setStatus('success');
      reset({ ...EMPTY_INQUIRY, villa: values.villa });
    } catch {
      setServerError('Network error — please try again.');
      setStatus('error');
    }
  });

  const fieldClass =
    'w-full border-b border-ivory/20 bg-transparent py-3 text-sm font-light text-ivory placeholder:text-ivory/35 focus:border-gold focus:outline-none';
  const labelClass = 'block text-[10px] uppercase tracking-[0.24em] text-ivory/45';
  const errorClass = 'mt-1.5 block text-[11px] font-light text-[#D98C7A]';

  return (
    <section id="inquiry" className="relative border-t border-ivory/10 bg-ink px-6 py-24 sm:px-10 sm:py-32">
      <div className="mx-auto grid max-w-6xl gap-14 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
        <div>
          <span className="mb-5 block text-[10px] uppercase tracking-luxury text-gold">
            {inquiry.eyebrow}
          </span>
          <h2 className="font-serif text-4xl font-light leading-tight text-ivory sm:text-5xl">
            {inquiry.title}
          </h2>
          <p className="mt-6 max-w-md text-sm font-light leading-relaxed text-ivory/70 sm:text-base">
            {inquiry.subtitle}
          </p>

          <dl className="mt-10 space-y-5 border-t border-ivory/10 pt-8 text-sm font-light text-ivory/60">
            <div>
              <dt className="text-[10px] uppercase tracking-[0.24em] text-ivory/40">Reservations</dt>
              <dd className="mt-1">reservations@ikirezi.rw</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-[0.24em] text-ivory/40">Telephone</dt>
              <dd className="mt-1">+250 788 000 000</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-[0.24em] text-ivory/40">Season</dt>
              <dd className="mt-1">Open year round · peak June to September</dd>
            </div>
          </dl>
        </div>

        <div className="border border-ivory/10 p-6 sm:p-10">
          {status === 'success' ? (
            <div className="flex min-h-[22rem] flex-col items-center justify-center text-center">
              <Check size={26} strokeWidth={1.2} className="text-gold" aria-hidden="true" />
              <h3 className="mt-6 font-serif text-2xl font-light text-ivory">Thank you</h3>
              <p className="mt-3 max-w-sm text-sm font-light leading-relaxed text-ivory/65">
                Your enquiry is with our reservations team. Expect a reply within one working day.
              </p>
              <button
                type="button"
                onClick={() => setStatus('idle')}
                className="mt-8 border border-gold/40 px-5 py-2.5 text-[10px] uppercase tracking-[0.24em] text-gold transition-colors hover:bg-gold hover:text-ink"
              >
                Send another
              </button>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="space-y-7">
              <div className="grid gap-7 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className={labelClass}>
                    Name
                  </label>
                  <input
                    id="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Your full name"
                    className={fieldClass}
                    aria-invalid={Boolean(errors.name)}
                    {...register('name')}
                  />
                  {errors.name && <span className={errorClass}>{errors.name.message}</span>}
                </div>

                <div>
                  <label htmlFor="email" className={labelClass}>
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    className={fieldClass}
                    aria-invalid={Boolean(errors.email)}
                    {...register('email')}
                  />
                  {errors.email && <span className={errorClass}>{errors.email.message}</span>}
                </div>

                <div>
                  <label htmlFor="arrival" className={labelClass}>
                    Arrival
                  </label>
                  <input
                    id="arrival"
                    type="text"
                    placeholder="March 2027"
                    className={fieldClass}
                    {...register('arrival')}
                  />
                  {errors.arrival && <span className={errorClass}>{errors.arrival.message}</span>}
                </div>

                <div>
                  <label htmlFor="guests" className={labelClass}>
                    Guests
                  </label>
                  <select
                    id="guests"
                    className={cn(fieldClass, 'appearance-none')}
                    {...register('guests', { valueAsNumber: true })}
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n} className="bg-ink text-ivory">
                        {n} {n === 1 ? 'guest' : 'guests'}
                      </option>
                    ))}
                  </select>
                  {errors.guests && <span className={errorClass}>{errors.guests.message}</span>}
                </div>
              </div>

              <div>
                <label htmlFor="villa" className={labelClass}>
                  Villa
                </label>
                <select
                  id="villa"
                  className={cn(fieldClass, 'appearance-none')}
                  {...register('villa')}
                >
                  <option value="" className="bg-ink text-ivory">
                    No preference
                  </option>
                  {VILLAS.map((villa) => (
                    <option key={villa.slug} value={villa.slug} className="bg-ink text-ivory">
                      {villa.name}
                    </option>
                  ))}
                </select>
                {chosenVilla && (
                  <p className="mt-2 text-[11px] font-light text-ivory/45">
                    {chosenVilla.size} · {chosenVilla.guests} · {chosenVilla.priceFrom}
                  </p>
                )}
                {errors.villa && <span className={errorClass}>{errors.villa.message}</span>}
              </div>

              <div>
                <label htmlFor="message" className={labelClass}>
                  Anything else
                </label>
                <textarea
                  id="message"
                  rows={4}
                  placeholder="Occasion, dietary needs, permits…"
                  className={cn(fieldClass, 'resize-none')}
                  {...register('message')}
                />
                {errors.message && <span className={errorClass}>{errors.message.message}</span>}
              </div>

              {serverError && (
                <p className="text-[12px] font-light text-[#D98C7A]" role="alert">
                  {serverError}
                </p>
              )}

              <button
                type="submit"
                disabled={status === 'submitting'}
                className="inline-flex w-full items-center justify-center gap-3 border border-gold bg-gold px-6 py-4 text-[10px] uppercase tracking-[0.28em] text-ink transition-colors hover:bg-gold-light disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {status === 'submitting' && (
                  <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                )}
                {status === 'submitting' ? 'Sending' : 'Send enquiry'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
