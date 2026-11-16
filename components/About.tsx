import Image from 'next/image';
import { RESORT_CONTENT } from '@/lib/content';

export function About() {
  const { about } = RESORT_CONTENT;

  return (
    <section id="about" className="relative bg-ink px-6 py-24 sm:px-10 sm:py-32">
      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20">
        <div>
          <span className="mb-5 block text-[10px] uppercase tracking-luxury text-gold">
            {about.eyebrow}
          </span>
          <h2 className="max-w-md font-serif text-4xl font-light leading-tight text-ivory sm:text-5xl">
            {about.title}
          </h2>

          <div className="mt-8 space-y-5">
            {about.paragraphs.map((paragraph) => (
              <p
                key={paragraph.slice(0, 24)}
                className="max-w-xl text-sm font-light leading-relaxed text-ivory/70 sm:text-base"
              >
                {paragraph}
              </p>
            ))}
          </div>

          <dl className="mt-12 grid grid-cols-2 gap-x-8 gap-y-8 border-t border-ivory/10 pt-10 sm:grid-cols-4">
            {about.stats.map((stat) => (
              <div key={stat.label}>
                <dt className="font-serif text-2xl font-light text-gold sm:text-3xl">
                  {stat.value}
                </dt>
                <dd className="mt-2 text-[10px] uppercase leading-relaxed tracking-[0.18em] text-ivory/50">
                  {stat.label}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative aspect-[4/5] w-full overflow-hidden">
          <Image
            src="/images/still-canopy.jpg"
            alt="A mountain gorilla resting among the leaves of the Rwandan rainforest"
            fill
            sizes="(min-width: 1024px) 40vw, 90vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
          <p className="absolute bottom-5 left-5 max-w-[16rem] font-serif text-sm italic leading-relaxed text-ivory/85">
            &ldquo;The forest returns first. Everything else follows.&rdquo;
          </p>
        </div>
      </div>
    </section>
  );
}
