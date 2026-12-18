export class ContentValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContentValidationError';
  }
}

const BACKGROUND_KINDS = new Set(['image', 'video']);

function validateBackground(value: unknown): void {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ContentValidationError('"background" is not valid.');
  }

  const { kind, src } = value as { kind?: unknown; src?: unknown };
  if (typeof kind !== 'string' || !BACKGROUND_KINDS.has(kind)) {
    throw new ContentValidationError('The site background must be an image or a video.');
  }

  const directory = kind === 'video' ? '/videos/' : '/images/';
  const label = kind === 'video' ? 'video' : 'image';

  if (typeof src !== 'string' || !src.trim()) {
    throw new ContentValidationError(`The site background needs a ${label} file or URL.`);
  }

  if (src.startsWith('/')) {
    if (!src.startsWith(directory) || src.includes('..') || /\s/.test(src)) {
      throw new ContentValidationError(
        `The site background must use a file under ${directory} or a public HTTPS link.`,
      );
    }
    return;
  }

  try {
    const url = new URL(src);
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) {
      throw new Error('Invalid URL');
    }
  } catch {
    throw new ContentValidationError(
      `The site background must use a file under ${directory} or a public HTTPS link.`,
    );
  }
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

  if (!Array.isArray(record.chapters) || record.chapters.length !== 7) {
    throw new ContentValidationError('"chapters" must hold exactly 7 sections');
  }

  record.chapters.forEach((chapter, index) => {
    if (!chapter || typeof chapter !== 'object' || Array.isArray(chapter)) {
      throw new ContentValidationError(`Section ${index + 1} is not valid.`);
    }
  });

  validateSocials(record.footer);
}
