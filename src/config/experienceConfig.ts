/**
 * ============================================================================
 *  EXPERIENCE CONFIG — Mpho Editions
 * ============================================================================
 *
 *  ALL CONTENT lives in `content.json` next to this file. The local panel at
 *  `/admin` edits that file, so text, images, colours, hotspots, estimator
 *  copy and brand strings can change without touching code.
 *
 *  This file keeps the types, the motion / shader tuning and the derived
 *  helpers (chapter ranges, nav items, preload list).
 *
 *  STRUCTURE (fixed, set with the design):
 *  - 7 chapter beats, each with its own scroll budget and layout
 *  - 7 experience hotspots for the final chapter
 *  - stay estimator labels, currencies and rates
 * ============================================================================
 */

import content from './content.json';

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

export type Hex = string;

export type MediaAsset =
  | { kind: 'image'; src: string; /** optional crop/zoom of the plane */ zoom?: number }
  | {
      kind: 'model';
      src: string;
      /** GLTF animation clip name to loop as ambient idle (optional) */
      idleClip?: string;
      /** playback rate of the idle clip */
      idleTimeScale?: number;
    };

export interface Theme {
  /** gradient top (vUv.y = 1) */
  top: Hex;
  /** gradient bottom (vUv.y = 0) */
  bottom: Hex;
  /** accent used for glows / rims / image highlights */
  accent: Hex;
  /** light-mode chapter (flips HUD + copy ink) */
  light: boolean;
  /** optional liquid horizon band colour (Slow Living) */
  horizon?: Hex;
}

export interface Framing {
  /** subject plane height as a multiple of viewport height (>1 = macro crop) */
  scale: number;
  /** normalised horizontal offset, -1 (left edge) … 1 (right edge) */
  x: number;
  /** normalised vertical offset, -1 (bottom) … 1 (top) */
  y: number;
  /** base z-rotation in radians */
  rotate?: number;
  /** periodic organic blink / glint (macro detail) */
  blink?: boolean;
}

export type ChapterLayout =
  | 'hero'
  | 'right'
  | 'left'
  | 'macro-right'
  | 'adapt'
  | 'narrative'
  | 'capabilities';

export interface DrawerBlock {
  label: string;
  body: string;
}

export interface DrawerContent {
  title: string;
  /** small kicker above the title, e.g. "Sanctuary detail" */
  kicker?: string;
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
  /** omit for interstitial chapters with no 3D subject */
  asset?: MediaAsset;
  framing?: Framing;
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
  fact: DrawerBlock;
  practice: DrawerBlock;
}

export type StayFieldId = 'nights' | 'guests' | 'suites' | 'permits' | 'rituals';

export interface StayControl {
  id: StayFieldId;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  /** tiny unit shown beside the value badge */
  unit: string;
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
    guestNightly: number;
    permitFee: number;
    ritualFee: number;
    conservationRate: number;
  };
  suitesPerProperty: number;
  seasonWindow: { standard: string; buyout: string };
  inclusions: string;
  disclaimer: string;
}

/* -------------------------------------------------------------------------- */
/*  Content                                                                   */
/* -------------------------------------------------------------------------- */

export const brand = content.brand;
export const chapters = content.chapters as unknown as Chapter[];
export const skills = content.skills as unknown as Skill[];
export const stay = content.stay as unknown as StayContent;
export const narrative = content.narrative;
export const capabilities = content.capabilities;
export const finalCta = content.finalCta;
export const footer = content.footer;
export const hudDrawers = content.hudDrawers as unknown as { sustainability: DrawerContent };

/* -------------------------------------------------------------------------- */
/*  Motion + shader tuning (not content)                                      */
/* -------------------------------------------------------------------------- */

export const motion = {
  /** idle vertical float amplitude (world units) */
  floatAmplitude: 0.06,
  floatSpeed: 0.85,
  swayAmplitude: 0.025,
  swaySpeed: 0.5,
  /** pointer parallax damping per frame (THREE.MathUtils.lerp factor) */
  parallaxDamping: 0.04,
  parallaxX: 0.28,
  parallaxY: 0.18,
  /** camera look-at counter rotation */
  lookAtSway: 0.03,
  /** damped camera follow per frame */
  cameraLerp: 0.06,
  /** forward dolly across each chapter's hold, so a single wheel notch moves the frame */
  chapterDolly: 0.16,
  /** macro chapter blink interval range (seconds) */
  blinkInterval: [4.5, 7.0] as [number, number],
  /** idle playback rate for rigged GLTF clips */
  idleTimeScale: 0.65,
  particles: {
    /** drifting pollen / embers rather than bioluminescence */
    count: 150,
    riseMin: 0.04,
    riseMax: 0.12,
    color: '#E5C99B',
    colorLight: '#2E5244',
    size: 22,
  },
  scramble: {
    minDuration: 450,
    maxDuration: 650,
    glyphs: '#$%@[]&*0-9A-Z',
  },
};

export const liquid = {
  /** waterline travel in UV space */
  startY: -0.15,
  endY: 1.15,
  /** amplitude range, scaled by absolute scroll velocity */
  amplitudeMin: 0.028,
  amplitudeMax: 0.055,
  /** how much scroll velocity counts as "fast" (normalised 0..1) */
  velocityNorm: 42,
  primaryFrequency: 4.5,
  primarySpeed: 1.8,
  primaryWeight: 0.022,
  secondaryFrequency: 11.0,
  secondarySpeed: 2.7,
  secondaryWeight: 0.008,
  feather: 0.012,
  /** warm champagne-gold specular rim — vec3(0.88, 0.78, 0.58) */
  rimColor: '#E0C794',
  rimIntensity: 0.35,
  refractionBand: 0.14,
  refractionPeak: 0.045,
  aberration: 0.0065,
  reflectionDepth: 0.08,
  reflectionMix: 0.18,
  /** seconds of inertial catch-up on the transition progress */
  inertia: 0.55,
  /** chapter fraction that holds the camera before the wipe starts */
  holdFraction: 0.55,
};

export const scrollSettings = {
  // lerp is the per-frame catch-up of the smoothed scroll: low values feel
  // heavy and swallow a single wheel notch. 0.14 answers the first notch.
  lenis: { lerp: 0.14, smoothWheel: true, wheelMultiplier: 1.05 },
  /** scrub duration (seconds) applied to scroll-linked tweens */
  scrub: 1.15,
};

/* -------------------------------------------------------------------------- */
/*  Derived helpers                                                           */
/* -------------------------------------------------------------------------- */

/** Total scroll height of the pinned 3D chapter run, in viewport heights. */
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

/** Replace `{brand}` / `{parent}` / `{year}` tokens in config copy. */
export function fillCopy(template: string): string {
  return template
    .replace(/\{brand\}/g, brand.name)
    .replace(/\{parent\}/g, brand.parent.name)
    .replace(/\{year\}/g, String(new Date().getFullYear()));
}

/** Chapters shown in the chapter index card (interstitials skipped). */
export const navChapters = chapters.filter((chapter) => chapter.displayIndex !== null);

export interface IndexItem {
  id: string;
  label: string;
  index: number;
}

/** The seven labels of the bottom-left index card. */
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
export const preloadAssets = Array.from(
  new Set(
    chapters
      .map((chapter) => (chapter.asset?.kind === 'image' ? chapter.asset.src : null))
      .filter((src): src is string => Boolean(src)),
  ),
);
