export type MediaKind = 'image' | 'video';

export interface MediaFormat {
  kind: MediaKind;
  extension: string;
  directory: 'images' | 'videos';
}

export const MEDIA_FORMATS: Record<string, MediaFormat> = {
  'image/png': { kind: 'image', extension: 'png', directory: 'images' },
  'image/jpeg': { kind: 'image', extension: 'jpg', directory: 'images' },
  'image/webp': { kind: 'image', extension: 'webp', directory: 'images' },
  'image/avif': { kind: 'image', extension: 'avif', directory: 'images' },
  'video/mp4': { kind: 'video', extension: 'mp4', directory: 'videos' },
  'video/webm': { kind: 'video', extension: 'webm', directory: 'videos' },
};

export const MEDIA_DATA_URL_PATTERN =
  /^data:(image\/(?:png|jpeg|webp|avif)|video\/(?:mp4|webm));base64,([A-Za-z0-9+/]+={0,2})$/;

export class MediaUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MediaUploadError';
  }
}

export function mediaFormatFromExtension(
  extension: string,
): { mime: string; format: MediaFormat } | null {
  const normalized = extension.trim().toLowerCase().replace(/^\./, '');
  for (const [mime, format] of Object.entries(MEDIA_FORMATS)) {
    if (format.extension === normalized) return { mime, format };
  }
  return null;
}

export function hasExpectedMediaSignature(buffer: Buffer, mime: string): boolean {
  if (mime === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    );
  }
  if (mime === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mime === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP'
    );
  }
  if (mime === 'image/avif') {
    return (
      buffer.length >= 12 &&
      buffer.toString('ascii', 4, 8) === 'ftyp' &&
      /^(avif|avis)$/.test(buffer.toString('ascii', 8, 12))
    );
  }
  if (mime === 'video/mp4') {
    if (buffer.length < 12 || buffer.toString('ascii', 4, 8) !== 'ftyp') return false;
    const brand = buffer.toString('ascii', 8, 12);
    return !/^(avif|avis|heic|heix|hevc|hevx|mif1|msf1)$/.test(brand);
  }
  if (mime === 'video/webm') {
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x1a &&
      buffer[1] === 0x45 &&
      buffer[2] === 0xdf &&
      buffer[3] === 0xa3
    );
  }
  return false;
}

export function sanitizeUploadName(
  name: string | undefined,
  extension: string,
  fallbackPrefix: string,
): string {
  const base =
    (name ?? '')
      .split(/[\\/]/)
      .pop()
      ?.replace(/\.(png|jpe?g|webp|avif|mp4|webm)$/i, '')
      .replace(/[^a-zA-Z0-9._-]/g, '-')
      .replace(/^[.-]+/, '')
      .slice(0, 80) || `${fallbackPrefix}-${Date.now()}`;
  return `${base}.${extension}`;
}
