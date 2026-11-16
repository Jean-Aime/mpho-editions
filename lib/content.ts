export const VILLA_SLUGS = [
  'canopy-treehouse',
  'mist-villa',
  'crater-suite',
  'bamboo-retreat',
] as const;

export type VillaSlug = (typeof VILLA_SLUGS)[number];

export interface Villa {
  slug: VillaSlug;
  name: string;
  tagline: string;
  description: string;
  size: string;
  guests: string;
  priceFrom: string;
}

export const VILLAS: Villa[] = [
  {
    slug: 'canopy-treehouse',
    name: 'Canopy Treehouse',
    tagline: 'Suspended nine metres into the hagenia canopy',
    description:
      'A single cedar-and-glass pavilion wrapped around a living tree, with a copper bath facing the valley and a private deck that disappears into the leaves at dusk.',
    size: '78 m²',
    guests: '2 guests',
    priceFrom: 'USD 940 / night',
  },
  {
    slug: 'mist-villa',
    name: 'Mist Villa',
    tagline: 'Two suites above the cloud line',
    description:
      'Twin suites linked by a heated stone terrace. Wake to the inversion layer dissolving beneath you, coffee poured at the rail, gorilla families moving two ridges east.',
    size: '124 m²',
    guests: '2–4 guests',
    priceFrom: 'USD 1,480 / night',
  },
  {
    slug: 'crater-suite',
    name: 'Crater Suite',
    tagline: 'An earth-sheltered suite facing the caldera',
    description:
      'Built into the hillside with a rammed-earth spine and a sunken lounge, the Crater Suite opens onto a spring-fed plunge pool that holds the sky after dark.',
    size: '96 m²',
    guests: '2 guests',
    priceFrom: 'USD 1,120 / night',
  },
  {
    slug: 'bamboo-retreat',
    name: 'Bamboo Retreat',
    tagline: 'The family house at the forest edge',
    description:
      'Woven bamboo walls, three bedrooms and a long communal table under a thatched dome. Private guide, private vehicle and a fire lit on the terrace every evening.',
    size: '186 m²',
    guests: '4–6 guests',
    priceFrom: 'USD 2,260 / night',
  },
];

export function getVilla(slug: string): Villa | undefined {
  return VILLAS.find((villa) => villa.slug === slug);
}

export const RESORT_CONTENT = {
  brand: {
    name: 'Ikirezi',
    tagline: 'Sanctuary in the Mist',
  },
  nav: [
    { label: 'The Sanctuary', href: '#about' },
    { label: 'Experiences', href: '#experiences' },
    { label: 'Villas', href: '#villas' },
    { label: 'Enquire', href: '#inquiry' },
  ],
  hero: {
    eyebrow: 'Volcanoes National Park · Rwanda',
    headline: 'Ikirezi',
    subheadline:
      'A private lodge where the rainforest begins — and the world below disappears into cloud.',
    secondStageEyebrow: 'The Ascent',
    secondStageTitle: 'Above the forest floor',
    scrollPrompt: 'Scroll to descend',
  },
  reveal: {
    eyebrow: 'The Sanctuary',
    title: 'Nine villas. One canopy.',
    subtitle:
      'Set in four hectares of regenerated montane forest, Ikirezi is reached by a single road that ends at our gate — and by a canopy that begins at your window.',
  },
  about: {
    eyebrow: 'Our Ethos',
    title: 'Built to disappear',
    paragraphs: [
      'Ikirezi began as a reforestation project. Twelve years on, the hills around the lodge hold more than forty thousand native trees — hagenia, podocarpus, bamboo — and the gorilla families that follow them north.',
      'Everything you touch here was made within eighty kilometres of it: cedar from Musanze, basalt from the Virunga foothills, linen woven in Kigali. The lodge runs on solar and gravity, and the kitchen gardens are the reason our menu changes daily.',
    ],
    stats: [
      { value: '40,000+', label: 'Native trees planted' },
      { value: '9', label: 'Villas across four hectares' },
      { value: '100%', label: 'Solar and rainwater' },
      { value: '12', label: 'Years of forest restoration' },
    ],
  },
  experiences: {
    eyebrow: 'Days Here',
    title: 'Six ways to lose the day',
    subtitle:
      'Every itinerary is written for your party alone. Permits, guides and vehicles are arranged before you arrive.',
    items: [
      {
        icon: 'mountain',
        title: 'Gorilla trekking',
        meta: 'Dawn · 4–6 hours',
        description:
          'A private guide and porter team lead you to a habituated family, with permits secured months ahead and a hot breakfast waiting at the trailhead.',
      },
      {
        icon: 'footprints',
        title: 'Canopy walk',
        meta: 'Golden hour · 90 minutes',
        description:
          'A suspended boardwalk through primary hagenia forest, ending at a viewing platform above the mist with tea and a small fire.',
      },
      {
        icon: 'coffee',
        title: 'Coffee ritual',
        meta: 'Morning · 2 hours',
        description:
          'Pick, pulp and roast with the co-operative that supplies our kitchen, then drink it on the terrace as the valley clears.',
      },
      {
        icon: 'moon',
        title: 'Night forest walk',
        meta: 'After dark · 2 hours',
        description:
          'Tree hyrax, bushbabies and the occasional buffalo trail by torchlight — with a guide who has walked this ridge for twenty years.',
      },
      {
        icon: 'leaf',
        title: 'Forest bathing',
        meta: 'Afternoon · 3 hours',
        description:
          'A slow, silent descent through the restoration plots, followed by a eucalyptus steam bath and a long massage in the spa pavilion.',
      },
      {
        icon: 'utensils',
        title: 'Private dining',
        meta: 'Evening · your table',
        description:
          'Six courses served wherever you choose — the canopy deck, the crater rim, or beside the fire in the courtyard.',
      },
    ],
  },
  villas: {
    eyebrow: 'Rooms',
    title: 'Four ways to stay',
    subtitle:
      'Nine villas in total, each freestanding and each with an open fire. Rates include all meals, guides and house transfers.',
  },
  inquiry: {
    eyebrow: 'Reservations',
    title: 'Begin a conversation',
    subtitle:
      'Tell us when you would like to come and we will send availability, a suggested itinerary and permit options within one working day.',
  },
  footer: {
    address: 'Gateway road, Kinigi · Volcanoes National Park, Rwanda',
    note: 'Ikirezi is a member of the Rwanda Tourism Chamber and contributes one percent of revenue to the Gorilla Guardians fund.',
    copyright: `© ${new Date().getFullYear()} Ikirezi Sanctuary. All rights reserved.`,
  },
} as const;
