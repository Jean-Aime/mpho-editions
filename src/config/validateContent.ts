export class ContentValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContentValidationError';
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
}
