/**
 * ============================================================================
 *  EXPERIENCE CONFIG — Mpho Editions
 * ============================================================================
 *
 *  ALL CONTENT lives in `content.json` next to this file. The local panel at
 *  `/admin` edits that file, so text, settings and brand strings can change
 *  without touching code.
 *
 *  This file keeps the types, the scroll tuning and the derived helpers
 *  (chapter ranges, nav items, preload list).
 *
 *  STRUCTURE (fixed, set with the design):
 *  - one shared background image or video behind all story sections
 *  - story chapters, each with its own scroll budget and layout (the admin
 *    panel can add and remove chapters)
 *  - experience hotspots for the Experiences chapter (also managed in admin)
 *  - stay estimator labels, currencies and rates
 * ============================================================================
 */

import content from './content.json';

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

export type Hex = string;

export interface Theme {
  /** gradient top (vUv.y = 1) */
  top: Hex;
  /** gradient bottom (vUv.y = 0) */
  bottom: Hex;
  /** accent used for glows and image highlights */
  accent: Hex;
  /** light-mode flag kept in the content file for future themes */
  light: boolean;
}

export type ChapterLayout = 'hero' | 'right' | 'left' | 'narrative' | 'capabilities';

export interface DrawerBlock {
  label: string;
  body: string;
}

/** One background image or video sits behind every story section. */
export interface BackgroundContent {
  kind: 'image' | 'video';
  src: string;
  /** optional crop/zoom of the plane */
  zoom?: number;
}

export interface SocialLink {
  label: string;
  url: string;
}

/** Optional image or video shown at the top of the left sidebar. */
export interface DrawerMedia {
  kind: 'image' | 'video';
  src: string;
}

export interface DrawerContent {
  title: string;
  /** small kicker above the title, e.g. "Sanctuary detail" */
  kicker?: string;
  /** image or video shown above the text blocks */
  media?: DrawerMedia;
  fact: DrawerBlock;
  practice: DrawerBlock;
}

export interface Chapter {
  /** stable id, used for React keys only */
  id: string;
  /** placeholder slot id from the spec (documentation) */
  slot: string;
  /** short label for the bottom-left chapter index card */
  navLabel: string;
  /** display number; `null` for interstitial chapters */
  displayIndex: number | null;
  /** scroll budget for this chapter, in viewport heights */
  scrollVh: number;
  /** optional override of `liquid.holdFraction` — lower answers the first notch */
  holdFraction?: number;
  theme: Theme;
  layout: ChapterLayout;
  eyebrow?: string;
  title?: string;
  titleSerif?: string;
  body?: string;
  /** label on the slide-over CTA pill */
  cta?: string;
  drawer?: DrawerContent;
}

export interface Skill {
  id: string;
  /** index printed inside the hotspot pin */
  index: number;
  /** short name revealed on hover */
  name: string;
  /** full name in the drawer */
  title: string;
  /** normalised viewport position of the pin (0..1) */
  position: { x: number; y: number };
  /** phase offset for the idle sway, keeps pins out of sync */
  swayPhase: number;
  /** image or video shown above the sidebar text */
  media?: DrawerMedia;
  fact: DrawerBlock;
  practice: DrawerBlock;
}

export type StayFieldId = string;

/** How one slider adds to the estimate. */
export type StayRole = 'nights' | 'guest-multiplier' | 'per-night' | 'suites' | 'once' | 'none';

export interface StayControl {
  id: StayFieldId;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  /** tiny unit shown beside the value badge */
  unit: string;
  /** how this slider adds to the price (defaults by id for older content) */
  role?: StayRole;
  /** price in USD for one unit when the slider's role has a separate fee */
  price?: number;
}

export type StayResultId = 'exclusivity' | 'estimate' | 'conservation' | 'season';

export interface StayResultDef {
  id: StayResultId;
  label: string;
  kind: 'text' | 'currency';
}

export interface Currency {
  code: string;
  symbol: string;
  /** multiplier applied to the USD base rates */
  rate: number;
  locale: string;
}

export interface StayContent {
  enableCalculator: boolean;
  navLabel: string;
  eyebrow: string;
  headline: string;
  subhead: string;
  panelTitle: string;
  resultsTitle: string;
  currencies: Currency[];
  defaultCurrency: string;
  controls: StayControl[];
  results: StayResultDef[];
  rates: {
    suiteNightly: number;
    permitFee: number;
    ritualFee: number;
    conservationRate: number;
  };
  suitesPerProperty: number;
  seasonWindow: { standard: string; buyout: string };
  inclusions: string;
  disclaimer: string;
}

export interface FooterContent {
  left: string;
  center: string;
  right: string;
  copyright: string;
  socials?: SocialLink[];
}

export interface FilmContent {
  enabled: boolean;
  eyebrow: string;
  title: string;
  titleSerif?: string;
  body: string;
  video: { kind: 'video'; src: string };
}

/* -------------------------------------------------------------------------- */
/*  Content                                                                   */
/* -------------------------------------------------------------------------- */

export const brand = content.brand;
export const background = content.background as BackgroundContent;
export const chapters = content.chapters as unknown as Chapter[];
export const skills = content.skills as unknown as Skill[];
export const stay = content.stay as unknown as StayContent;
export const narrative = content.narrative;
export const capabilities = content.capabilities;
export const finalCta = content.finalCta;
export const footer = content.footer as FooterContent;
export const hudDrawers = content.hudDrawers as unknown as { sustainability: DrawerContent };

const rawFilm = (content as unknown as { film?: Partial<FilmContent> }).film;
export const film: FilmContent = {
  enabled: Boolean(rawFilm?.enabled),
  eyebrow: rawFilm?.eyebrow ?? '',
  title: rawFilm?.title ?? '',
  titleSerif: rawFilm?.titleSerif ?? '',
  body: rawFilm?.body ?? '',
  video: { kind: 'video', src: rawFilm?.video?.src ?? '' },
};

/* -------------------------------------------------------------------------- */
/*  Scroll tuning (not content)                                               */
/* -------------------------------------------------------------------------- */

export const liquid = {
  /** chapter fraction before the next chapter's copy starts to appear */
  holdFraction: 0.38,
};

export const scrollSettings = {
  // lerp is the per-frame catch-up of the smoothed scroll; 0.22 keeps the
  // scroll light and responsive between the stepped headings.
  lenis: { lerp: 0.22, smoothWheel: true, wheelMultiplier: 1.45 },
};

/* -------------------------------------------------------------------------- */
/*  Derived helpers                                                           */
/* -------------------------------------------------------------------------- */

/** Total scroll height of the pinned chapter run, in viewport heights. */
export const totalScrollVh = chapters.reduce((sum, chapter) => sum + chapter.scrollVh, 0);

/** Cumulative start/end progress for each chapter inside the pinned run. */
export const chapterRanges = (() => {
  let acc = 0;
  return chapters.map((chapter) => {
    const start = acc / totalScrollVh;
    acc += chapter.scrollVh;
    const end = acc / totalScrollVh;
    return { id: chapter.id, start, end };
  });
})();

/** Replace `{brand}` / `{year}` tokens in config copy. */
export function fillCopy(template: string): string {
  return template
    .replace(/\{brand\}/g, brand.name)
    .replace(/\{year\}/g, String(new Date().getFullYear()));
}

/** Chapters shown in the chapter index card (interstitials skipped). */
export const navChapters = chapters.filter((chapter) => chapter.displayIndex !== null);

export interface IndexItem {
  id: string;
  label: string;
  index: number;
}

/** The labels of the bottom-left index card. */
export const indexItems: IndexItem[] = [
  ...navChapters.map((chapter) => ({
    id: chapter.id,
    label: chapter.navLabel,
    index: chapter.displayIndex as number,
  })),
  ...(stay.enableCalculator
    ? [{ id: 'estimator', label: stay.navLabel, index: navChapters.length + 1 }]
    : []),
];

/** All image sources that must be preloaded before entry. */
export const preloadAssets =
  background.kind === 'image' && background.src ? [background.src] : [];
