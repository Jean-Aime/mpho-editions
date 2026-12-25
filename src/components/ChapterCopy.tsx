import type { Chapter, DrawerContent } from '../config/experienceConfig';
import { narrative } from '../config/experienceConfig';
import { CapabilitiesHotspots } from './CapabilitiesHotspots';
import { RevealText } from './RevealText';

interface ChapterCopyProps {
  chapter: Chapter;
  active: boolean;
  onOpenDrawer: (content: DrawerContent) => void;
}

const ArrowUpRight = () => (
  <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
    <path d="M3.2 10.8 10.8 3.2M10.8 3.2H4.6M10.8 3.2v6.2" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/*  Shared pieces                                                             */
/* -------------------------------------------------------------------------- */

function Eyebrow({ chapter }: { chapter: Chapter }) {
  if (!chapter.eyebrow) return null;
  return (
    <div className="flex items-center gap-3">
      <span className="h-px w-6 bg-[#E5C99B]/45 sm:w-8" />
      <span className="u-eyebrow text-[#E5C99B]/85">{chapter.eyebrow}</span>
    </div>
  );
}

function Heading({ chapter, active }: { chapter: Chapter; active: boolean }) {
  return (
    <h2 className="chapter-heading text-balance font-semibold leading-[0.98] tracking-[-0.035em] text-[#F5F3EE]">
      <RevealText text={chapter.title ?? ''} active={active} />
    </h2>
  );
}

function DrawerCta({
  chapter,
  onOpenDrawer,
  align = 'start',
}: {
  chapter: Chapter;
  onOpenDrawer: (content: DrawerContent) => void;
  align?: 'start' | 'end';
}) {
  if (!chapter.drawer) return null;
  const { drawer } = chapter;
  const label = chapter.cta ?? 'Discover more';

  return (
    <div
      className={`chapter-cta pointer-events-auto flex items-center gap-2 ${
        align === 'end' ? 'sm:justify-end' : ''
      }`}
    >
      <button
        type="button"
        onClick={() => onOpenDrawer(drawer)}
        className="glass-pill border-[#E5C99B]/45 bg-white/5 text-[#F5F3EE] hover:bg-[#E5C99B] hover:text-[#0C1713]"
      >
        {label}
      </button>
      <button
        type="button"
        onClick={() => onOpenDrawer(drawer)}
        aria-label={`Open ${chapter.title} detail`}
        className="arrow-circle bg-[#E5C99B] text-[#0C1713]"
      >
        <ArrowUpRight />
      </button>
    </div>
  );
}

function Body({ chapter }: { chapter: Chapter }) {
  if (!chapter.body) return null;
  return (
    <p className="chapter-body u-body max-w-[430px] text-[10px] leading-[1.8] text-[#F5F3EE]/65 sm:text-[10.5px] sm:leading-[1.9]">
      {chapter.body}
    </p>
  );
}

/* -------------------------------------------------------------------------- */
/*  Layouts                                                                   */
/* -------------------------------------------------------------------------- */

function HeroLayout({ chapter, active }: { chapter: Chapter; active: boolean }) {
  return (
    <div className="relative h-full w-full">
      <div className="chapter-scrim hero-scrim" aria-hidden="true" />
      <div className="hero-content relative z-[1] flex h-full flex-col items-center justify-center px-5 pb-20 pt-24 text-center sm:px-6 sm:pb-0 sm:pt-0">
        <div className="u-eyebrow flex items-center gap-2.5 text-[#E5C99B]/85 sm:gap-3">
          <span className="h-px w-6 bg-[#E5C99B]/45 sm:w-8" />
          {chapter.eyebrow ?? 'Sanctuary'}
          <span className="h-px w-6 bg-[#E5C99B]/45 sm:w-8" />
        </div>

        <h1 className="mt-5 text-balance font-semibold leading-[0.98] tracking-[-0.04em] text-[#F5F3EE] text-[clamp(1.95rem,7vw,5.6rem)] sm:mt-7 sm:leading-[0.94]">
          <RevealText text={chapter.title ?? ''} active={active} />
          {chapter.titleSerif ? (
            <>
              <br />
              <span className="font-serif font-normal italic text-[#E5C99B] drop-shadow-[0_2px_30px_rgba(200,162,106,0.35)]">
                <RevealText text={chapter.titleSerif} active={active} delay={120} />
              </span>
            </>
          ) : null}
        </h1>
      </div>

      {chapter.body ? (
        <p className="hero-microcopy pointer-events-none absolute bottom-32 right-5 max-w-[250px] text-right font-mono text-[8.5px] uppercase leading-[1.8] tracking-[0.1em] text-[#F5F3EE]/55 sm:bottom-20 sm:right-10 sm:max-w-[320px] sm:text-[9.5px] sm:leading-[1.9]">
          {chapter.body}
        </p>
      ) : null}

      <div className="hero-scroll-cue pointer-events-none absolute bottom-[5rem] left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 sm:bottom-7">
        <span className="font-mono text-[8.5px] uppercase tracking-[0.32em] text-[#F5F3EE]/65">
          Scroll
        </span>
        <span className="relative block h-8 w-px overflow-hidden bg-white/15 sm:h-9">
          <span className="absolute left-0 top-0 block h-3 w-px animate-scroll-cue bg-[#E5C99B]" />
        </span>
      </div>
    </div>
  );
}

function RightLayout({
  chapter,
  active,
  onOpenDrawer,
}: {
  chapter: Chapter;
  active: boolean;
  onOpenDrawer: (content: DrawerContent) => void;
}) {
  return (
    <div className="chapter-layout chapter-layout--right">
      <div className="chapter-scrim" aria-hidden="true" />
      <div className="chapter-copy chapter-copy--right">
        <Eyebrow chapter={chapter} />
        <div className="copy-title-wrap mt-4 sm:mt-5">
          <Heading chapter={chapter} active={active} />
        </div>
        {chapter.body ? (
          <div className="copy-body-wrap mt-5 sm:mt-7">
            <Body chapter={chapter} />
          </div>
        ) : null}
        <div className="copy-cta-wrap mt-6 sm:mt-8">
          <DrawerCta chapter={chapter} onOpenDrawer={onOpenDrawer} align="end" />
        </div>
      </div>
    </div>
  );
}

function LeftLayout({
  chapter,
  active,
  onOpenDrawer,
}: {
  chapter: Chapter;
  active: boolean;
  onOpenDrawer: (content: DrawerContent) => void;
}) {
  return (
    <div className="chapter-layout chapter-layout--left">
      <div className="chapter-scrim" aria-hidden="true" />
      <div className="chapter-copy chapter-copy--left">
        <Eyebrow chapter={chapter} />
        <div className="copy-title-wrap mt-4 sm:mt-5">
          <Heading chapter={chapter} active={active} />
        </div>
        {chapter.body ? (
          <div className="copy-body-wrap mt-5 sm:mt-7">
            <Body chapter={chapter} />
          </div>
        ) : null}
        <div className="copy-cta-wrap mt-6 sm:mt-8">
          <DrawerCta chapter={chapter} onOpenDrawer={onOpenDrawer} />
        </div>
      </div>
    </div>
  );
}

function NarrativeLayout({ active }: { active: boolean }) {
  return (
    <div className="narrative-layout relative flex h-full flex-col items-center justify-center px-5 pb-24 pt-24 text-center sm:px-10 sm:pb-0 sm:pt-0">
      <div className="chapter-scrim chapter-scrim--center" aria-hidden="true" />
      <p className="relative z-[1] max-w-[780px] text-balance text-[clamp(1.3rem,2.7vw,2.55rem)] font-medium leading-[1.35] tracking-[-0.025em] text-[#F5F3EE]/90 sm:leading-[1.3]">
        <RevealText text={narrative.sans} active={active} />
        <br />
        <span className="font-serif font-normal italic text-[#E5C99B]">
          <RevealText text={narrative.serif} active={active} delay={140} />
        </span>
      </p>

      <div className="relative z-[1] mt-8 h-8 w-8 text-[#E5C99B]/60 sm:mt-12">
        <svg viewBox="0 0 32 32" fill="none" className="h-full w-full animate-spin-orbit" aria-hidden="true">
          <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="1" strokeDasharray="1.5 4" />
          <circle cx="16" cy="16" r="4.5" stroke="currentColor" strokeWidth="1" opacity="0.65" />
          <circle cx="16" cy="2" r="1.6" fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}

function CapabilitiesLayout({
  chapter,
  active,
  onOpenDrawer,
}: {
  chapter: Chapter;
  active: boolean;
  onOpenDrawer: (content: DrawerContent) => void;
}) {
  return (
    <div className="relative h-full w-full">
      <div className="chapter-scrim chapter-scrim--top" aria-hidden="true" />
      <div className="capabilities-heading-wrap absolute left-[6%] right-[6%] top-[16%] z-10 sm:left-[5%] sm:right-auto sm:top-[12%]">
        <span className="u-eyebrow text-[#E5C99B]/85">
          <RevealText text={chapter.eyebrow ?? ''} active={active} />
        </span>
        <h2 className="capabilities-heading mt-2 font-semibold leading-[1] tracking-[-0.035em] text-[#F5F3EE]">
          <span className="block font-serif font-normal italic text-[#E5C99B]">
            <RevealText text={chapter.titleSerif ?? ''} active={active} delay={90} />
          </span>
          <span className="block">
            <RevealText text={chapter.title ?? ''} active={active} delay={180} />
          </span>
        </h2>
      </div>

      <div className="pointer-events-none absolute inset-0 z-20">
        <CapabilitiesHotspots
          active={active}
          onSelect={(skill) =>
            onOpenDrawer({
              title: skill.title,
              kicker: 'Experience',
              media: skill.media,
              fact: skill.fact,
              practice: skill.practice,
            })
          }
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export function ChapterCopy({ chapter, active, onOpenDrawer }: ChapterCopyProps) {
  switch (chapter.layout) {
    case 'hero':
      return <HeroLayout chapter={chapter} active={active} />;
    case 'right':
      return <RightLayout chapter={chapter} active={active} onOpenDrawer={onOpenDrawer} />;
    case 'left':
      return <LeftLayout chapter={chapter} active={active} onOpenDrawer={onOpenDrawer} />;
    case 'narrative':
      return <NarrativeLayout active={active} />;
    case 'capabilities':
      return <CapabilitiesLayout chapter={chapter} active={active} onOpenDrawer={onOpenDrawer} />;
    default:
      return null;
  }
}
