import crypto from 'node:crypto';

export const FALLBACK_SITE_URL = 'https://www.mpho-editions.com';

const SITE_NAME = 'Mpho Editions';
const SITE_TITLE = 'Mpho Editions — Sanctuaries in Kinigi, Rwanda';
const SITE_DESCRIPTION =
  "An ultra-intimate collection of conservation-led sanctuaries at the foot of Rwanda's Volcanoes National Park. Mila Nest and Skojet by Mpho Editions, Kinigi.";
const OG_IMAGE_PATH = '/images/og-image.jpg';
const OG_IMAGE_ALT =
  'A Virunga volcano rising above mist and forest at sunrise, with the Mpho Editions wordmark.';
const THEME_COLOR = '#0C1713';

export interface SeoSocialLink {
  url?: string;
}

export interface SeoContent {
  brand?: {
    name?: string;
    logo?: { tagline?: string };
  };
  footer?: {
    socials?: SeoSocialLink[];
  };
}

/** Returns a clean absolute site origin (plus optional base path), without a trailing slash. */
export function normalizeSiteUrl(value: string | undefined): string {
  const raw = value?.trim();
  if (!raw) return FALLBACK_SITE_URL;

  try {
    const url = new URL(raw);
    if (url.username || url.password || url.search || url.hash) return FALLBACK_SITE_URL;
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return FALLBACK_SITE_URL;
    const basePath = url.pathname.replace(/\/+$/, '');
    return `${url.origin}${basePath}`;
  } catch {
    return FALLBACK_SITE_URL;
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeXml(value: string): string {
  return escapeHtml(value).replace(/'/g, '&apos;');
}

function brandName(content: SeoContent): string {
  const name = content.brand?.name?.trim();
  return name || SITE_NAME;
}

function sameAsLinks(content: SeoContent): string[] {
  const links = content.footer?.socials ?? [];
  return links
    .map((link) => link.url?.trim() ?? '')
    .filter((url) => {
      try {
        const parsed = new URL(url);
        const isRootPage = parsed.pathname === '/' || parsed.pathname === '';
        // Only real profile links belong in sameAs; bare network home pages do not.
        return (
          (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
          Boolean(parsed.hostname) &&
          !isRootPage
        );
      } catch {
        return false;
      }
    });
}

function buildGraph(content: SeoContent, siteUrl: string) {
  const name = brandName(content);
  const tagline = content.brand?.logo?.tagline?.trim();
  const socials = sameAsLinks(content);
  const pageUrl = `${siteUrl}/`;
  const imageUrl = `${siteUrl}${OG_IMAGE_PATH}`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${pageUrl}#organization`,
        name,
        alternateName: 'Mpho-editions',
        url: pageUrl,
        logo: {
          '@type': 'ImageObject',
          url: `${siteUrl}/icon-512.png`,
          width: 512,
          height: 512,
        },
        image: imageUrl,
        description: SITE_DESCRIPTION,
        ...(tagline ? { slogan: tagline } : {}),
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Kinigi',
          addressRegion: 'Northern Province',
          addressCountry: 'RW',
        },
        areaServed: {
          '@type': 'Place',
          name: 'Volcanoes National Park, Rwanda',
        },
        ...(socials.length > 0 ? { sameAs: socials } : {}),
      },
      {
        '@type': 'WebSite',
        '@id': `${pageUrl}#website`,
        url: pageUrl,
        name,
        description: SITE_DESCRIPTION,
        inLanguage: 'en',
        publisher: { '@id': `${pageUrl}#organization` },
      },
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: SITE_TITLE,
        description: SITE_DESCRIPTION,
        inLanguage: 'en',
        isPartOf: { '@id': `${pageUrl}#website` },
        about: { '@id': `${pageUrl}#organization` },
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: imageUrl,
          width: 1200,
          height: 630,
          caption: OG_IMAGE_ALT,
        },
      },
    ],
  };
}

/**
 * Content Security Policy for the public pages. It is sent as a meta tag in
 * production builds. `frame-ancestors` comes from the HTTP header in vercel.json
 * because browsers ignore it inside a meta tag.
 */
export function buildPublicCsp(scriptHashes: string[] = []): string {
  const scriptSources = ["'self'", ...scriptHashes.map((hash) => `'sha256-${hash}'`)].join(' ');
  return [
    "default-src 'self'",
    `script-src ${scriptSources}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    'upgrade-insecure-requests',
  ].join('; ');
}

function cspMetaTag(content: string): string {
  return `<meta http-equiv="Content-Security-Policy" content="${escapeHtml(content)}" />`;
}

function iconTags(): string {
  return [
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml" />',
    '<link rel="icon" href="/favicon-32x32.png" type="image/png" sizes="32x32" />',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" />',
    '<link rel="manifest" href="/site.webmanifest" />',
  ].join('\n    ');
}

function socialTags(options: {
  title: string;
  description: string;
  url?: string;
  imageUrl?: string;
  imageAlt?: string;
}): string {
  const lines = [
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:title" content="${escapeHtml(options.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(options.description)}" />`,
  ];
  if (options.url) lines.push(`<meta property="og:url" content="${escapeHtml(options.url)}" />`);
  if (options.imageUrl) {
    lines.push(
      `<meta property="og:image" content="${escapeHtml(options.imageUrl)}" />`,
      `<meta property="og:image:secure_url" content="${escapeHtml(options.imageUrl)}" />`,
      '<meta property="og:image:type" content="image/jpeg" />',
      '<meta property="og:image:width" content="1200" />',
      '<meta property="og:image:height" content="630" />',
    );
    if (options.imageAlt) {
      lines.push(`<meta property="og:image:alt" content="${escapeHtml(options.imageAlt)}" />`);
    }
  }
  lines.push(
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${escapeHtml(options.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(options.description)}" />`,
  );
  if (options.imageUrl) {
    lines.push(`<meta name="twitter:image" content="${escapeHtml(options.imageUrl)}" />`);
    if (options.imageAlt) {
      lines.push(`<meta name="twitter:image:alt" content="${escapeHtml(options.imageAlt)}" />`);
    }
  }
  return lines.join('\n    ');
}

/** Full head for the main experience page, including JSON-LD and an optional build CSP. */
export function buildIndexHead(
  content: SeoContent,
  siteUrl: string,
  includeCsp: boolean,
): string {
  const name = brandName(content);
  const canonical = `${siteUrl}/`;
  const imageUrl = `${siteUrl}${OG_IMAGE_PATH}`;
  const jsonLd = JSON.stringify(buildGraph(content, siteUrl)).replace(/</g, '\\u003c');
  const hash = crypto.createHash('sha256').update(jsonLd, 'utf8').digest('base64');

  const tags = [
    `<title>${escapeHtml(SITE_TITLE)}</title>`,
    `<meta name="description" content="${escapeHtml(SITE_DESCRIPTION)}" />`,
    `<meta name="author" content="${escapeHtml(name)}" />`,
    '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />',
    `<meta name="keywords" content="Mpho Editions, Mila Nest, Skojet Boutique, Kinigi, Rwanda, Volcanoes National Park, Virunga, gorilla trekking, conservation-led sanctuaries, slow living, luxury lodges Rwanda" />`,
    `<meta name="theme-color" content="${THEME_COLOR}" />`,
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    iconTags(),
    socialTags({
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      url: canonical,
      imageUrl,
      imageAlt: OG_IMAGE_ALT,
    }),
    `<script type="application/ld+json">${jsonLd}</script>`,
  ];

  if (includeCsp) {
    tags.unshift(cspMetaTag(buildPublicCsp([hash])));
  }

  return tags.join('\n    ');
}

/**
 * Reads the Clerk Frontend API host from a publishable key.
 * Publishable keys look like pk_live_<base64("clerk.example.com$")>.
 */
export function clerkFapiHostFromKey(publishableKey: string | undefined): string {
  const raw = publishableKey?.trim();
  if (!raw) return '';
  const match = /^pk_(?:live|test)_([A-Za-z0-9+/=_-]+)$/.exec(raw);
  const payload = match?.[1];
  if (!payload) return '';
  try {
    const decoded = Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64')
      .toString('utf8')
      .replace(/\$$/, '')
      .trim()
      .toLowerCase();
    if (/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(decoded)) {
      return decoded;
    }
  } catch {
    // fall through to the site-based hosts
  }
  return '';
}

function clerkHostsFor(domain: string): string[] {
  return [`https://clerk.${domain}`, `https://*.clerk.${domain}`];
}

export function buildAdminCsp(siteUrl: string, publishableKey?: string): string {
  let host = '';
  try {
    host = new URL(siteUrl).hostname;
  } catch {
    host = '';
  }
  const bareHost = host.replace(/^www\./, '');
  const siteDomain = bareHost || host;
  const fapiHost = clerkFapiHostFromKey(publishableKey);
  const fapiHosts = fapiHost
    ? [
        `https://${fapiHost}`,
        ...(fapiHost.startsWith('clerk.')
          ? clerkHostsFor(fapiHost.slice('clerk.'.length))
          : [`https://*.${fapiHost}`]),
      ]
    : [];
  const clerkHosts = Array.from(
    new Set([
      ...(siteDomain ? clerkHostsFor(siteDomain) : []),
      ...fapiHosts,
    ]),
  );
  const clerkScriptSources = [
    ...clerkHosts,
    'https://*.clerk.accounts.dev',
    'https://clerk.com',
    'https://*.clerk.com',
    'https://*.protect.clerk.com',
    'https://challenges.cloudflare.com',
  ].join(' ');
  const clerkBase = [
    ...clerkHosts,
    'https://*.clerk.accounts.dev',
    'https://*.clerk.com',
    'https://*.protect.clerk.com:*',
  ].join(' ');

  return [
    "default-src 'self'",
    // Clerk's React components inject runtime scripts/styles; the admin panel is
    // protected by Clerk sign-in and an approved-user allowlist on the API.
    `script-src 'self' 'unsafe-inline' ${clerkScriptSources}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    `font-src 'self' data: https://fonts.gstatic.com ${clerkHosts.join(' ')} https://*.clerk.accounts.dev https://*.clerk.com`.trim(),
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    `connect-src 'self' ${clerkBase} https://clerk-telemetry.com https://*.clerk-telemetry.com https://img.clerk.com https://vercel.com https://*.vercel-storage.com`,
    `frame-src 'self' https://challenges.cloudflare.com https://*.protect.clerk.com ${clerkHosts.join(' ')} https://*.clerk.accounts.dev https://*.clerk.com`.trim(),
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    'upgrade-insecure-requests',
  ].join('; ');
}

/** CSP for the staff panel. Only emitted in production builds. */
export function buildAdminHead(
  siteUrl: string,
  includeCsp: boolean,
  publishableKey?: string,
): string {
  return includeCsp ? cspMetaTag(buildAdminCsp(siteUrl, publishableKey)) : '';
}

export function buildRobotsTxt(siteUrl: string): string {
  const aiCrawlers = [
    'GPTBot',
    'CCBot',
    'Google-Extended',
    'ClaudeBot',
    'anthropic-ai',
    'PerplexityBot',
    'Bytespider',
    'Applebot-Extended',
    'meta-externalagent',
  ];

  const groups = [
    ['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /api/'].join('\n'),
    ...aiCrawlers.map((bot) => `User-agent: ${bot}\nDisallow: /`),
  ];

  return `${groups.join('\n\n')}\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
}

export function buildSitemapXml(siteUrl: string, lastmod: string): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <url>',
    `    <loc>${escapeXml(`${siteUrl}/`)}</loc>`,
    `    <lastmod>${escapeXml(lastmod)}</lastmod>`,
    '    <changefreq>weekly</changefreq>',
    '    <priority>1.0</priority>',
    '  </url>',
    '  <url>',
    `    <loc>${escapeXml(`${siteUrl}/legal`)}</loc>`,
    `    <lastmod>${escapeXml(lastmod)}</lastmod>`,
    '    <changefreq>yearly</changefreq>',
    '    <priority>0.3</priority>',
    '  </url>',
    '</urlset>',
    '',
  ].join('\n');
}

export function buildSecurityTxt(siteUrl: string, now = new Date()): string {
  const expires = new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000).toISOString();
  return [
    `Contact: ${siteUrl}/legal#security`,
    `Expires: ${expires}`,
    'Preferred-Languages: en',
    `Canonical: ${siteUrl}/.well-known/security.txt`,
    `Policy: ${siteUrl}/legal#security`,
    '',
  ].join('\n');
}
