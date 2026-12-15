export class ContentValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContentValidationError';
  }
}

const MEDIA_KINDS = new Set(['image', 'video', 'model']);

function validateChapterAsset(asset: unknown, index: number): void {
  if (asset === undefined) return;

  if (!asset || typeof asset !== 'object' || Array.isArray(asset)) {
    throw new ContentValidationError(`Section ${index + 1} has an invalid media entry.`);
  }

  const { kind, src } = asset as { kind?: unknown; src?: unknown };
  if (typeof kind !== 'string' || !MEDIA_KINDS.has(kind)) {
    throw new ContentValidationError(`Section ${index + 1} has an unsupported visual type.`);
  }

  if (typeof src !== 'string' || !src.trim()) {
    throw new ContentValidationError(
      `Section ${index + 1} needs a ${kind === 'video' ? 'video' : kind === 'image' ? 'image' : 'model'} file or URL.`,
    );
  }

  const directory = kind === 'video' ? '/videos/' : kind === 'image' ? '/images/' : '/models/';
  if (src.startsWith('/')) {
    if (!src.startsWith(directory) || src.includes('..') || /\s/.test(src)) {
      throw new ContentValidationError(
        `Section ${index + 1} must use a file under ${directory} or a public HTTPS link.`,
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
      `Section ${index + 1} must use a file under ${directory} or a public HTTPS link.`,
    );
  }
}

export function validateContent(data: unknown): asserts data is Record<string, unknown> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new ContentValidationError('Content must be a JSON object');
  }

  const record = data as Record<string, unknown>;
  const keys = [
    'brand',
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

  if (!Array.isArray(record.chapters) || record.chapters.length !== 7) {
    throw new ContentValidationError('"chapters" must hold exactly 7 sections');
  }

  record.chapters.forEach((chapter, index) => {
    if (!chapter || typeof chapter !== 'object' || Array.isArray(chapter)) {
      throw new ContentValidationError(`Section ${index + 1} is not valid.`);
    }
    validateChapterAsset((chapter as Record<string, unknown>).asset, index);
  });
}
