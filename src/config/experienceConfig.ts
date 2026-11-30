/**
 * ============================================================================
 *  EXPERIENCE CONFIG — Mpho Editions, the single swap-ready source of truth
 * ============================================================================
 *
 *  Everything the experience renders comes from this file: brand marks, chapter
 *  subjects, copy, drawer content, experience hotspots, stay-estimator pricing
 *  and motion tuning. Shader code and scroll code never contain content.
 *
 *  SLOT MAP (replace values here, keep the keys)
 *  --------------------------------------------------------------------------
 *  [BRAND_NAME]                    brand.name
 *  [BRAND_DIVISION]                brand.logo.division
 *  [HERO_HEADLINE_SANS]            chapters[sanctuary].title
 *  [HERO_HEADLINE_SERIF]           chapters[sanctuary].titleSerif
 *  [HERO_MICRO_COPY]               chapters[sanctuary].body
 *  [SECTION_1_ASSET]               chapters[sanctuary].asset
 *  [SECTION_2_ASSET / _COPY]       chapters[mila-nest].asset / .body / .drawer
 *  [SECTION_3_ASSET / _COPY]       chapters[skojet].asset / .body / .drawer
 *  [SECTION_4_ASSET / _COPY]       chapters[conservation].asset / .body / .drawer
 *  [SECTION_5_ASSET / _COPY]       chapters[slow-living].asset / .drawer
 *  [SECTION_6A_COPY]               narrative.sans / .serif
 *  [SECTION_6_ASSET]               chapters[experiences].asset
 *  [EXPERIENCES_TITLE]             chapters[experiences].title / .titleSerif
 *  [HOTSPOTS_ARRAY]                skills
 *  [STAY_ESTIMATOR_CONFIG]         stay
 *  [FINAL_CTA_COPY]                finalCta
 *  [FOOTER_LINKS]                  footer
 *
 *  IMAGE-FIRST ASSETS
 *  --------------------------------------------------------------------------
 *  Any chapter subject may be either:
 *
 *    { kind: 'image', src: '/images/chapter-1-hero.webp' }   // default, 2.5D
 *    { kind: 'model', src: '/models/subject.glb', ... }      // optional real 3D
 *
 *  Drop a replacement .png / .webp / .jpg into `public/images/` and either
 *  overwrite the file or point `src` at the new one. Images render as a
 *  depth-tilted shader plane with idle float + breathing and mouse parallax —
 *  no shader edits required.
 * ============================================================================
 */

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

/* -------------------------------------------------------------------------- */
/*  Brand                                                                     */
/* -------------------------------------------------------------------------- */

export const brand = {
  /** [BRAND_NAME] */
  name: 'Mpho Editions',
  /** [BRAND_LOGO] — wordmark + icon mark */
  logo: {
    wordmark: 'Mpho Editions',
    /** editorial variant used in the top pill / drawer header */
    wordmarkSmall: 'MPHO EDITIONS',
    /** second half of the top pill: "MPHO EDITIONS | SANCTUARIES" */
    division: 'SANCTUARIES',
    mark: 'leaf' as 'orbit' | 'bloom' | 'prism' | 'leaf',
    tagline: 'Sanctuary in the Virunga mist',
  },
  /** [PARENT_BRAND] */
  parent: {
    name: 'Mpho Editions',
    wordmark: 'MPHO EDITIONS',
  },
  location: {
    short: 'Kinigi, RW',
    line: 'Kinigi, Musanze, Rwanda',
  },
  /** top-pill CTA → opens the private inquiry modal */
  expertCta: 'Inquire for a stay',
  /** top-right property selector: short code shown, full label in the menu */
  regions: [
    { code: 'Kinigi, RW', label: 'Kinigi, Rwanda' },
    { code: 'Mila Nest', label: 'Mila Nest' },
    { code: 'Skojet', label: 'Skojet Boutique' },
  ],
  defaultRegion: 'Kinigi, RW',
  sound: { on: 'Sound on', off: 'Sound off' },
};

/* -------------------------------------------------------------------------- */
/*  Motion + shader tuning                                                    */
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
/*  Chapters                                                                  */
/* -------------------------------------------------------------------------- */

export const chapters: Chapter[] = [
  {
    id: 'sanctuary',
    slot: '[SECTION_1_ASSET]',
    navLabel: 'Sanctuary',
    displayIndex: 1,
    scrollVh: 200,
    /** the opening frame answers the very first wheel notch — no hold */
    holdFraction: 0,
    layout: 'hero',
    theme: { top: '#1B362D', bottom: '#0C1713', accent: '#C8A26A', light: false },
    asset: { kind: 'image', src: '/images/chapter-1-hero.webp' },
    framing: { scale: 0.9, x: 0, y: 0.01 },
    eyebrow: '01 — Sanctuary',
    title: 'Intimate Luxury.',
    titleSerif: 'Rooted in Conservation',
    body:
      'AN ULTRA-INTIMATE COLLECTION OF CONSERVATION-LED SANCTUARIES. BEGINNING IN KINIGI, AT THE FOOT OF RWANDA\u2019S VOLCANOES NATIONAL PARK.',
  },
  {
    id: 'mila-nest',
    slot: '[SECTION_2_ASSET]',
    navLabel: 'Mila Nest',
    displayIndex: 2,
    scrollVh: 260,
    layout: 'right',
    theme: { top: '#2E5244', bottom: '#13251F', accent: '#E5C99B', light: false },
    asset: { kind: 'image', src: '/images/chapter-2-sanctuary.webp' },
    framing: { scale: 0.8, x: -0.24, y: 0.0, rotate: -0.02 },
    eyebrow: '02 — Mila Nest',
    title: 'Mila Nest',
    body:
      'LOCATED MINUTES FROM THE MOUNTAIN GORILLA HABITAT IN KINIGI. MILA NEST IS OUR FLAGSHIP CONSERVATION-LED SANCTUARY — OPENING LATE 2026 / EARLY 2027 WITH LOW-IMPACT STONE AND RECLAIMED WOOD ARCHITECTURE.',
    cta: 'Explore sanctuary',
    drawer: {
      title: 'Mila Nest',
      kicker: 'Sanctuary detail',
      fact: {
        label: 'The design',
        body:
          'Six low-impact suites are cut into a forested slope minutes from the mountain gorilla habitat — locally quarried volcanic stone, reclaimed eucalyptus, hand-thrown clay and lime plaster. Solar arrays, rainwater harvesting and a closed-loop water garden carry the property entirely off the grid.',
      },
      practice: {
        label: 'Privacy & opening',
        body:
          'No more than twelve guests at any time, with private terraces facing the Virunga peaks and no shared corridors. Mila Nest opens to founding guests in late 2026 / early 2027; the waitlist is limited to the first hundred names.',
      },
    },
  },
  {
    id: 'skojet',
    slot: '[SECTION_3_ASSET]',
    navLabel: 'Skojet',
    displayIndex: 3,
    scrollVh: 260,
    layout: 'left',
    theme: { top: '#1B362D', bottom: '#0C1713', accent: '#C8A26A', light: false },
    asset: { kind: 'image', src: '/images/chapter-3-conservation.webp' },
    framing: { scale: 0.84, x: 0.26, y: -0.04, rotate: 0.02 },
    eyebrow: '03 — Skojet',
    title: 'Skojet',
    body:
      'SKOJET BY MPHO EDITION OFFERS JUST FOUR PRIVATE SUITES IN MUSANZE — HOSTING A MAXIMUM OF EIGHT GUESTS AT A TIME WITH VOLCANO VIEWS, OUTDOOR SHOWERS, AND BESPOKE FARM-TO-TABLE DINING.',
    cta: 'View suites',
    drawer: {
      title: 'Skojet',
      kicker: 'Suite detail',
      fact: {
        label: 'The suites',
        body:
          'Four private suites, each with a wood-burning hearth, a sunken stone bath and an open-air shower beneath the eucalyptus canopy. Every room faces the volcanoes; two connect for families travelling with children over twelve.',
      },
      practice: {
        label: 'Booking',
        body:
          'A maximum of eight guests keeps the house quiet and the guiding personal. Stays are booked directly with our reservations team, who arrange permits, transfers from Kigali and a private guide for the length of your visit.',
      },
    },
  },
  {
    id: 'conservation',
    slot: '[SECTION_4_ASSET]',
    navLabel: 'Conservation',
    displayIndex: 4,
    scrollVh: 260,
    layout: 'macro-right',
    theme: { top: '#26463C', bottom: '#0C1713', accent: '#E5C99B', light: false },
    asset: { kind: 'image', src: '/images/chapter-4-rituals.webp' },
    framing: { scale: 1.2, x: -0.18, y: 0.02, blink: true },
    eyebrow: '04 — Conservation',
    title: 'Conservation',
    body:
      'BUILT WITH LOCALLY SOURCED VOLCANIC STONE, SOLAR ENERGY, AND ZERO-WASTE WATER SYSTEMS — DESIGNED TO PROTECT THE VIRUNGA ECOSYSTEM AND UPLIFT LOCAL COMMUNITIES.',
    cta: 'Our impact',
    drawer: {
      title: 'Conservation',
      kicker: 'Impact',
      fact: {
        label: 'The build',
        body:
          'Every structure is assembled by hand from stone quarried within the district, with reclaimed timber and lime-based finishes that breathe with the mountain climate. Solar generation, rainwater capture and a greywater reed bed mean no suite is connected to a municipal supply.',
      },
      practice: {
        label: 'The community',
        body:
          'A fixed 12% share of every stay funds the people who make the forest worth protecting — ranger patrols, indigenous tree nurseries, and scholarships for the children of Kinigi. A written impact statement accompanies every invoice.',
      },
    },
  },
  {
    id: 'slow-living',
    slot: '[SECTION_5_ASSET]',
    navLabel: 'Slow Living',
    displayIndex: 5,
    scrollVh: 260,
    layout: 'adapt',
    theme: {
      top: '#F5F3EE',
      bottom: '#EDE9E0',
      accent: '#C8A26A',
      light: true,
      horizon: '#1B362D',
    },
    asset: { kind: 'image', src: '/images/chapter-5-light.webp' },
    framing: { scale: 0.96, x: -0.15, y: -0.03 },
    eyebrow: '05 — Slow Living',
    title: 'Slow Living',
    cta: 'Daily rituals',
    drawer: {
      title: 'Slow Living',
      kicker: 'Daily rituals',
      fact: {
        label: 'The morning',
        body:
          'Tea is picked on the ridge above the lodge and steeped at your table as the mist lifts. There is no schedule before nine; breakfast arrives whenever you wake, and the only sound is the bamboo and the kettle.',
      },
      practice: {
        label: 'The rhythm',
        body:
          'Afternoons belong to the botanical spa — eucalyptus steam, volcanic-stone massage, and a cold plunge fed by mountain runoff. Evenings end early, by the fire, with a single glass of Rwandan coffee and nothing on the agenda.',
      },
    },
  },
  {
    id: 'interlude',
    slot: '[SECTION_6A_COPY]',
    navLabel: 'Experiences',
    displayIndex: null,
    scrollVh: 180,
    layout: 'narrative',
    theme: { top: '#3A6153', bottom: '#183028', accent: '#E5C99B', light: false },
    body:
      'Mpho Editions connects quiet stillness with rare adventure, curated around the rhythms of the Virunga mountains.',
  },
  {
    id: 'experiences',
    slot: '[SECTION_6_ASSET]',
    navLabel: 'Experiences',
    displayIndex: 6,
    scrollVh: 300,
    layout: 'capabilities',
    theme: { top: '#2E5244', bottom: '#0F1E19', accent: '#C8A26A', light: false },
    asset: { kind: 'image', src: '/images/chapter-6-experiences.webp' },
    framing: { scale: 1.04, x: 0.02, y: 0.0 },
    eyebrow: 'Beyond the lodge',
    titleSerif: 'Curated',
    title: 'Experiences',
  },
];

/** [HOTSPOTS_ARRAY] — pins anchored along the chapter 6 subject. */
export const skills: Skill[] = [
  {
    id: 'gorilla-trekking',
    index: 1,
    name: 'Gorilla Trekking',
    title: 'Gorilla Trekking',
    position: { x: 0.29, y: 0.72 },
    swayPhase: 0.0,
    fact: {
      label: 'The experience',
      body:
        'A private guided trek into the bamboo to spend an hour with one habituated mountain gorilla family — led by trackers who have walked these slopes their whole lives.',
    },
    practice: {
      label: 'Plan it',
      body:
        'Permits are $1,500 per guest and are released months ahead. We secure them on your behalf, arrange the early transfer to the trailhead and pack a proper breakfast for the climb.',
    },
  },
  {
    id: 'golden-monkey',
    index: 2,
    name: 'Golden Monkey Tracking',
    title: 'Golden Monkey Tracking',
    position: { x: 0.4, y: 0.55 },
    swayPhase: 1.4,
    fact: {
      label: 'The experience',
      body:
        'A quieter, faster trek after the endemic golden monkey — a flash of amber through the canopy, moving in troops of thirty or more across the bamboo zone.',
    },
    practice: {
      label: 'Plan it',
      body:
        'A half-day outing suited to any fitness level, usually paired with a gorilla permit the following morning. Private vehicle and guide included for every stay.',
    },
  },
  {
    id: 'farm-to-table',
    index: 3,
    name: 'Farm-to-Table Dining',
    title: 'Farm-to-Table Dining',
    position: { x: 0.53, y: 0.64 },
    swayPhase: 2.9,
    fact: {
      label: 'The experience',
      body:
        'A single nightly menu written by the garden: heirloom beans, tree tomato, wild honey, lake fish and beef from the highlands — cooked over fire and served at one long table or on your terrace.',
    },
    practice: {
      label: 'Plan it',
      body:
        'The kitchen shops the Kinigi market each morning and plans around your palate. Vegetarian, vegan and allergy-led menus are prepared with the same ingredients, never as an afterthought.',
    },
  },
  {
    id: 'botanical-spa',
    index: 4,
    name: 'Botanical Spa',
    title: 'Botanical Spa',
    position: { x: 0.63, y: 0.45 },
    swayPhase: 4.1,
    fact: {
      label: 'The experience',
      body:
        'Treatments built from what grows here — eucalyptus steam, volcanic-stone massage, avocado and honey wraps, and a cold plunge fed by runoff from the Virunga slopes.',
    },
    practice: {
      label: 'Plan it',
      body:
        'Two treatment pavilions open to the forest, booked in ninety-minute windows. The signature ritual pairs a stone massage with a private tea tasting on the terrace afterwards.',
    },
  },
  {
    id: 'tea-coffee',
    index: 5,
    name: 'Tea & Coffee Ceremonies',
    title: 'Tea & Coffee Ceremonies',
    position: { x: 0.72, y: 0.6 },
    swayPhase: 5.3,
    fact: {
      label: 'The experience',
      body:
        'Rwandan tea and single-origin coffee, brewed slowly at your table by the people who grow them — a ceremony of pouring, tasting and quiet conversation as the mist moves across the ridge.',
    },
    practice: {
      label: 'Plan it',
      body:
        'Held each morning at the lodge and on request at sunrise on the ridge. The afternoon coffee ceremony visits a neighbouring cooperative, with beans to take home.',
    },
  },
  {
    id: 'volcano-hikes',
    index: 6,
    name: 'Volcano Hikes',
    title: 'Volcano Hikes',
    position: { x: 0.81, y: 0.38 },
    swayPhase: 0.8,
    fact: {
      label: 'The experience',
      body:
        'Guided climbs to the rim of Bisoke and the saddle beneath Karisimbi — crater lakes, giant lobelia and views across the whole chain of Virunga volcanoes.',
    },
    practice: {
      label: 'Plan it',
      body:
        'Bisoke is a full day, roughly six hours on the trail, with a guide and porter arranged in advance. Altitude and weather decide the route; we plan a buffer day after every climb.',
    },
  },
  {
    id: 'cultural-immersion',
    index: 7,
    name: 'Cultural Immersion',
    title: 'Cultural Immersion',
    position: { x: 0.87, y: 0.68 },
    swayPhase: 2.2,
    fact: {
      label: 'The experience',
      body:
        'An afternoon with the Intore dancers of Kinigi, a lesson in basket weaving, and a visit to the households whose land borders the park — the longer story behind the forest.',
    },
    practice: {
      label: 'Plan it',
      body:
        'Hosted with the community tourism association, never improvised. Guests are invited, not shown; a portion of every visit is returned directly to the cooperative.',
    },
  },
];

/* -------------------------------------------------------------------------- */
/*  Section 7 — Private Stay & Retreat Estimator (toggle off to skip)          */
/* -------------------------------------------------------------------------- */

export const stay = {
  /** set to false to flow directly from Section 6 into Section 8 */
  enableCalculator: true,

  navLabel: 'Stay Estimator',
  eyebrow: 'Design your stay',
  headline: 'Design your private sanctuary stay in Kinigi.',
  subhead:
    'Choose the nights, suites and rituals. We will shape the rest around the rhythm of the Virunga.',

  panelTitle: 'Your Retreat',
  resultsTitle: 'Stay Summary',

  /** currency switcher — rates apply to the USD base rates below */
  currencies: [
    { code: 'USD', symbol: '$', rate: 1, locale: 'en-US' },
    { code: 'EUR', symbol: '€', rate: 0.92, locale: 'en-US' },
    { code: 'GBP', symbol: '£', rate: 0.79, locale: 'en-GB' },
  ] as Currency[],
  defaultCurrency: 'USD',

  controls: [
    { id: 'nights', label: 'Number of nights', min: 2, max: 14, step: 1, defaultValue: 4, unit: 'nights' },
    { id: 'guests', label: 'Number of guests', min: 1, max: 8, step: 1, defaultValue: 2, unit: 'guests' },
    { id: 'suites', label: 'Private suites required', min: 1, max: 4, step: 1, defaultValue: 1, unit: 'suites' },
    { id: 'permits', label: 'Gorilla trekking permits', min: 0, max: 8, step: 1, defaultValue: 2, unit: 'permits' },
    { id: 'rituals', label: 'Curated spa & dining rituals', min: 1, max: 10, step: 1, defaultValue: 3, unit: 'rituals' },
  ] as StayControl[],

  results: [
    { id: 'exclusivity', label: 'Sanctuary Exclusivity', kind: 'text' },
    { id: 'estimate', label: 'Estimated Stay & Experiences', kind: 'currency' },
    { id: 'conservation', label: 'Conservation Contribution', kind: 'currency' },
    { id: 'season', label: 'Season Window', kind: 'text' },
  ] as StayResultDef[],

  /**
   * Deterministic model (USD base rates, multiplied by the currency rate):
   *
   *   stay      = nights × (suites × suiteNightly + guests × guestNightly)
   *             + permits × permitFee
   *             + rituals × ritualFee
   *   conserve  = stay × conservationRate
   *   exclusive = suites ÷ suitesPerProperty (4) of the property, or a full buyout
   *
   * Defaults (4 nights · 2 guests · 1 suite · 2 permits · 3 rituals) → $11,420.
   */
  rates: {
    suiteNightly: 1450,
    guestNightly: 260,
    permitFee: 1500,
    ritualFee: 180,
    conservationRate: 0.12,
  },
  suitesPerProperty: 4,
  seasonWindow: {
    standard: 'Mila Nest Preview / Skojet Open Now',
    buyout: 'Full Buyout · Mila Nest Preview',
  },

  inclusions: 'Includes suites, all dining, guiding and transfers within Musanze.',
  disclaimer:
    'Indicative estimate for planning only. Permits are subject to availability, and final rates are confirmed by our reservations team before booking.',
};

/* -------------------------------------------------------------------------- */
/*  Sections 6A / 8 + footer                                                  */
/* -------------------------------------------------------------------------- */

export const narrative = {
  /** [SECTION_6A_COPY] split into sans + serif runs */
  sans: 'Mpho Editions connects quiet stillness with rare adventure, curated',
  serif: 'around the rhythms of the Virunga mountains.',
  slot: '[SECTION_6A_COPY]',
};

export const capabilities = {
  /** [EXPERIENCES_TITLE] */
  eyebrow: 'Beyond the lodge',
  title: 'Experiences',
  titleSerif: 'Curated',
  /** helper copy for the hotspot hint, desktop / touch variants */
  hint: 'Hover a pin to explore',
  hintTouch: 'Tap a pin to explore',
};

export const finalCta = {
  sans: 'Begin your journey',
  serif: 'into the Virunga mist.',
  button: 'Request private inquiry',
};

export const footer = {
  left: 'Mpho Editions — Kinigi, Musanze, Rwanda',
  center: 'Sustainability & Transparency',
  right: '16 Destinations • 6 Continents',
  copyright: '© {year} {brand}. All rights reserved.',
};

/** Drawer content for the footer's sustainability link. */
export const hudDrawers = {
  sustainability: {
    title: 'Sustainability & Transparency',
    kicker: 'Our commitment',
    fact: {
      label: 'What every stay funds',
      body:
        'A fixed 12% of every Mpho Editions reservation is directed to ranger patrols, indigenous tree nurseries and scholarships in Kinigi. A written impact statement accompanies each invoice, so the contribution is never an abstraction.',
    },
    practice: {
      label: 'How we build',
      body:
        'Locally quarried volcanic stone, reclaimed timber, lime-based finishes, solar generation and closed-loop water systems. We publish annual water, energy and waste figures for every sanctuary in the collection.',
    },
  } satisfies DrawerContent,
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
