export class ContentValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContentValidationError';
  }
}

const MEDIA_KINDS = new Set(['image', 'video']);

function validateMediaSource(value: unknown, kind: 'image' | 'video', what: string): void {
  const directory = kind === 'video' ? '/videos/' : '/images/';
  const label = kind === 'video' ? 'video' : 'image';

  if (typeof value !== 'string' || !value.trim()) {
    throw new ContentValidationError(`${what} needs a ${label} file or URL.`);
  }

  if (value.startsWith('/')) {
    if (!value.startsWith(directory) || value.includes('..') || /\s/.test(value)) {
      throw new ContentValidationError(
        `${what} must use a file under ${directory} or a public HTTPS link.`,
      );
    }
    return;
  }

  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) {
      throw new Error('Invalid URL');
    }
  } catch {
    throw new ContentValidationError(
      `${what} must use a file under ${directory} or a public HTTPS link.`,
    );
  }
}

function validateBackground(value: unknown): void {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ContentValidationError('"background" is not valid.');
  }

  const { kind, src } = value as { kind?: unknown; src?: unknown };
  if (typeof kind !== 'string' || !MEDIA_KINDS.has(kind)) {
    throw new ContentValidationError('The site background must be an image or a video.');
  }

  validateMediaSource(src, kind as 'image' | 'video', 'The site background');
}

function validateFilm(value: unknown): void {
  if (value === undefined) return;
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ContentValidationError('"film" is not valid.');
  }

  const { enabled, video } = value as { enabled?: unknown; video?: unknown };
  if (enabled === false) return;

  if (!video || typeof video !== 'object' || Array.isArray(video)) {
    throw new ContentValidationError('The film section needs a video.');
  }

  validateMediaSource((video as { src?: unknown }).src, 'video', 'The film section video');
}

function validateDrawerMedia(value: unknown, what: string): void {
  if (value === undefined || value === null) return;
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new ContentValidationError(`${what} is not valid.`);
  }

  const { kind, src } = value as { kind?: unknown; src?: unknown };
  // An empty source means "no media in this sidebar yet".
  if (typeof src !== 'string' || !src.trim()) return;

  if (typeof kind !== 'string' || !MEDIA_KINDS.has(kind)) {
    throw new ContentValidationError(`${what} must be an image or a video.`);
  }

  validateMediaSource(src, kind as 'image' | 'video', what);
}

function validateSocials(footer: unknown): void {
  if (!footer || typeof footer !== 'object' || Array.isArray(footer)) return;
  const record = footer as Record<string, unknown>;
  if (!('socials' in record) || record.socials === undefined) return;

  if (!Array.isArray(record.socials)) {
    throw new ContentValidationError('"footer.socials" must be a list of links.');
  }

  record.socials.forEach((entry, index) => {
    const label = `Social link ${index + 1}`;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new ContentValidationError(`${label} is not valid.`);
    }
    const { label: name, url } = entry as { label?: unknown; url?: unknown };
    if (typeof name !== 'string' || !name.trim()) {
      throw new ContentValidationError(`${label} needs a name, for example Instagram.`);
    }
    if (typeof url !== 'string' || !url.trim()) {
      throw new ContentValidationError(`${label} needs a link.`);
    }
    try {
      const parsed = new URL(url.trim());
      if (
        (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
        !parsed.hostname ||
        parsed.username ||
        parsed.password
      ) {
        throw new Error('Invalid link');
      }
    } catch {
      throw new ContentValidationError(
        `${label} needs a full link that starts with https:// or http://.`,
      );
    }
  });
}

export function validateContent(data: unknown): asserts data is Record<string, unknown> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new ContentValidationError('Content must be a JSON object');
  }

  const record = data as Record<string, unknown>;
  const keys = [
    'brand',
    'background',
    'chapters',
    'skills',
    'stay',
    'narrative',
    'capabilities',
    'finalCta',
    'footer',
    'hudDrawers',
  ];

  for (const key of keys) {
    if (!(key in record)) throw new ContentValidationError(`The file is missing "${key}"`);
  }

  validateBackground(record.background);
  validateFilm(record.film);

  if (!Array.isArray(record.chapters) || record.chapters.length !== 7) {
    throw new ContentValidationError('"chapters" must hold exactly 7 sections');
  }

  record.chapters.forEach((chapter, index) => {
    if (!chapter || typeof chapter !== 'object' || Array.isArray(chapter)) {
      throw new ContentValidationError(`Section ${index + 1} is not valid.`);
    }
    const drawer = (chapter as { drawer?: unknown }).drawer;
    if (drawer && typeof drawer === 'object' && !Array.isArray(drawer)) {
      validateDrawerMedia(
        (drawer as { media?: unknown }).media,
        `Sidebar media for section ${index + 1}`,
      );
    }
  });

  if (Array.isArray(record.skills)) {
    record.skills.forEach((skill, index) => {
      if (!skill || typeof skill !== 'object' || Array.isArray(skill)) return;
      validateDrawerMedia(
        (skill as { media?: unknown }).media,
        `Sidebar media for experience ${index + 1}`,
      );
    });
  }

  const hudDrawers = record.hudDrawers;
  if (hudDrawers && typeof hudDrawers === 'object' && !Array.isArray(hudDrawers)) {
    const sustainability = (hudDrawers as { sustainability?: unknown }).sustainability;
    if (sustainability && typeof sustainability === 'object' && !Array.isArray(sustainability)) {
      validateDrawerMedia(
        (sustainability as { media?: unknown }).media,
        'Sustainability sidebar media',
      );
    }
  }

  validateSocials(record.footer);
}
