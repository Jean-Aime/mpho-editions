'use client';

import { ArrowRight } from 'lucide-react';
import { RESORT_CONTENT, VILLAS } from '@/lib/content';

interface VillasProps {
  onSelectVilla: (villaSlug: string) => void;
}

export function Villas({ onSelectVilla }: VillasProps) {
  const { villas } = RESORT_CONTENT;

  return (
    <section id="villas" className="relative border-t border-ivory/10 bg-ink px-6 py-24 sm:px-10 sm:py-32">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <span className="mb-5 block text-[10px] uppercase tracking-luxury text-gold">
            {villas.eyebrow}
          </span>
          <h2 className="font-serif text-4xl font-light leading-tight text-ivory sm:text-5xl">
            {villas.title}
          </h2>
          <p className="mt-6 text-sm font-light leading-relaxed text-ivory/70 sm:text-base">
            {villas.subtitle}
          </p>
        </div>

        <div className="mt-16 space-y-4">
          {VILLAS.map((villa, index) => (
            <article
              key={villa.slug}
              id={villa.slug}
              className="group grid gap-6 border border-ivory/10 px-6 py-8 transition-colors hover:border-gold/40 sm:grid-cols-[auto_1fr_auto] sm:items-start sm:gap-10 sm:px-9 sm:py-10"
            >
              <span className="font-serif text-sm text-gold/60">
                0{index + 1}
              </span>

              <div>
                <h3 className="font-serif text-2xl font-light text-ivory sm:text-3xl">
                  {villa.name}
                </h3>
                <p className="mt-2 text-[10px] uppercase tracking-[0.24em] text-gold/70">
                  {villa.tagline}
                </p>
                <p className="mt-4 max-w-xl text-sm font-light leading-relaxed text-ivory/60">
                  {villa.description}
                </p>
                <ul className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-[10px] uppercase tracking-[0.2em] text-ivory/45">
                  <li>{villa.size}</li>
                  <li>{villa.guests}</li>
                  <li>Private deck &amp; fireplace</li>
                </ul>
              </div>

              <div className="flex items-center justify-between gap-6 sm:flex-col sm:items-end sm:justify-start">
                <span className="whitespace-nowrap font-serif text-sm text-ivory/75">
                  {villa.priceFrom}
                </span>
                <button
                  type="button"
                  onClick={() => onSelectVilla(villa.slug)}
                  className="inline-flex items-center gap-2 border border-gold/40 px-4 py-2.5 text-[10px] uppercase tracking-[0.24em] text-gold transition-colors hover:bg-gold hover:text-ink"
                  aria-label={`Enquire about the ${villa.name}`}
                >
                  Enquire
                  <ArrowRight size={12} strokeWidth={1.6} aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
