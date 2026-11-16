'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { RESORT_CONTENT } from '@/lib/content';
import { cn } from '@/lib/utils';
import { useSmoothScroll } from './SmoothScrollProvider';

export function Navbar() {
  const { scrollTo } = useSmoothScroll();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleNavigate = (href: string) => {
    setIsMenuOpen(false);
    scrollTo(href);
  };

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40 transition-colors duration-500',
        isScrolled ? 'bg-ink/80 backdrop-blur-md' : 'bg-transparent'
      )}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 sm:px-10">
        <button
          type="button"
          onClick={() => handleNavigate('#top')}
          className="text-left"
          aria-label={`${RESORT_CONTENT.brand.name} — back to top`}
        >
          <span className="block font-serif text-lg tracking-[0.3em] text-ivory">
            {RESORT_CONTENT.brand.name.toUpperCase()}
          </span>
          <span className="mt-1 block text-[9px] uppercase tracking-[0.28em] text-gold/80">
            {RESORT_CONTENT.brand.tagline}
          </span>
        </button>

        <nav className="hidden items-center gap-9 md:flex" aria-label="Primary">
          {RESORT_CONTENT.nav.map((item) => (
            <button
              key={item.href}
              type="button"
              onClick={() => handleNavigate(item.href)}
              className="text-[10px] uppercase tracking-[0.28em] text-ivory/70 transition-colors hover:text-gold"
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleNavigate('#inquiry')}
            className="border border-gold/50 px-5 py-2.5 text-[10px] uppercase tracking-[0.28em] text-gold transition-colors hover:bg-gold hover:text-ink"
          >
            Enquire
          </button>
        </nav>

        <button
          type="button"
          onClick={() => setIsMenuOpen((open) => !open)}
          className="text-ivory md:hidden"
          aria-expanded={isMenuOpen}
          aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
        >
          {isMenuOpen ? <X size={22} strokeWidth={1.4} /> : <Menu size={22} strokeWidth={1.4} />}
        </button>
      </div>

      <AnimatePresence>
        {isMenuOpen && (
          <m.nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-ivory/10 bg-ink/95 md:hidden"
            aria-label="Mobile"
          >
            <div className="flex flex-col gap-1 px-6 py-4">
              {RESORT_CONTENT.nav.map((item) => (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => handleNavigate(item.href)}
                  className="py-3 text-left text-[11px] uppercase tracking-[0.28em] text-ivory/80"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </m.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
