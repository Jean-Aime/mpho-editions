import { RESORT_CONTENT } from '@/lib/content';

export function Footer() {
  const { footer, brand, nav } = RESORT_CONTENT;

  return (
    <footer className="border-t border-ivory/10 bg-ink px-6 py-14 sm:px-10">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-10 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <span className="block font-serif text-lg tracking-[0.3em] text-ivory">
              {brand.name.toUpperCase()}
            </span>
            <span className="mt-2 block text-[9px] uppercase tracking-[0.28em] text-gold/80">
              {brand.tagline}
            </span>
            <p className="mt-6 max-w-xs text-xs font-light leading-relaxed text-ivory/45">
              {footer.address}
            </p>
          </div>

          <nav className="flex flex-wrap gap-x-8 gap-y-3" aria-label="Footer">
            {nav.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-[10px] uppercase tracking-[0.24em] text-ivory/50 transition-colors hover:text-gold"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        <p className="mt-12 max-w-2xl text-[11px] font-light leading-relaxed text-ivory/35">
          {footer.note}
        </p>

        <div className="mt-8 flex flex-col gap-3 border-t border-ivory/10 pt-6 text-[10px] uppercase tracking-[0.2em] text-ivory/30 sm:flex-row sm:items-center sm:justify-between">
          <span>{footer.copyright}</span>
          <span>Kinigi · Rwanda</span>
        </div>
      </div>
    </footer>
  );
}
