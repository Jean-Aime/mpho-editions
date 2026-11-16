import { Coffee, Footprints, Leaf, Moon, Mountain, UtensilsCrossed } from 'lucide-react';
import { RESORT_CONTENT } from '@/lib/content';

const ICONS = {
  mountain: Mountain,
  footprints: Footprints,
  coffee: Coffee,
  moon: Moon,
  leaf: Leaf,
  utensils: UtensilsCrossed,
} as const;

type IconKey = keyof typeof ICONS;

export function Experiences() {
  const { experiences } = RESORT_CONTENT;

  return (
    <section id="experiences" className="relative border-t border-ivory/10 bg-ink px-6 py-24 sm:px-10 sm:py-32">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <span className="mb-5 block text-[10px] uppercase tracking-luxury text-gold">
            {experiences.eyebrow}
          </span>
          <h2 className="font-serif text-4xl font-light leading-tight text-ivory sm:text-5xl">
            {experiences.title}
          </h2>
          <p className="mt-6 text-sm font-light leading-relaxed text-ivory/70 sm:text-base">
            {experiences.subtitle}
          </p>
        </div>

        <div className="mt-16 grid gap-px overflow-hidden border border-ivory/10 bg-ivory/10 sm:grid-cols-2 lg:grid-cols-3">
          {experiences.items.map((item) => {
            const Icon = ICONS[item.icon as IconKey] ?? Leaf;
            return (
              <article key={item.title} className="group bg-ink p-8 transition-colors hover:bg-moss/40">
                <Icon
                  size={22}
                  strokeWidth={1.2}
                  className="text-gold transition-transform duration-500 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
                <h3 className="mt-7 font-serif text-xl font-light text-ivory">{item.title}</h3>
                <p className="mt-2 text-[10px] uppercase tracking-[0.24em] text-gold/70">
                  {item.meta}
                </p>
                <p className="mt-4 text-sm font-light leading-relaxed text-ivory/60">
                  {item.description}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
