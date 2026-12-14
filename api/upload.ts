import type { ServerResponse } from 'node:http';
import { requireAdmin, readJsonBody, sendJson, isSameOrigin, type ApiRequest } from '../server/auth.js';
import { commitRepositoryFile, GitHubApiError } from '../server/github.js';

const MAX_IMAGE_BYTES = 2.5 * 1024 * 1024;
const MAX_REQUEST_BYTES = 3_800_000;

function hasExpectedSignature(buffer: Buffer, mime: string): boolean {
  if (mime === 'image/png') {
    return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (mime === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mime === 'image/webp') {
    return buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  }
  return (
    mime === 'image/avif' &&
    buffer.length >= 12 &&
    buffer.toString('ascii', 4, 8) === 'ftyp' &&
    /^(avif|avis)$/.test(buffer.toString('ascii', 8, 12))
  );
}

export default async function handler(req: ApiRequest, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  if (!isSameOrigin(req)) {
    sendJson(res, 403, { error: 'This action must come from the admin site.' });
    return;
  }
  try {
    if (!(await requireAdmin(req, res))) return;

    const payload = (await readJsonBody(req, MAX_REQUEST_BYTES)) as {
      name?: unknown;
      dataUrl?: unknown;
    };
    if (typeof payload.dataUrl !== 'string' || typeof payload.name !== 'string') {
      sendJson(res, 400, { error: 'Choose a supported image file.' });
      return;
    }

    const match = /^data:(image\/(?:png|jpeg|webp|avif));base64,([A-Za-z0-9+/]+={0,2})$/.exec(
      payload.dataUrl,
    );
    if (!match) {
      sendJson(res, 400, { error: 'Use a PNG, JPG, WEBP or AVIF image.' });
      return;
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > MAX_IMAGE_BYTES) {
      sendJson(res, 413, { error: 'Images must be 2.5 MB or smaller when using the hosted panel.' });
      return;
    }
    if (!hasExpectedSignature(buffer, match[1])) {
      sendJson(res, 400, { error: 'The image file does not match its file type.' });
      return;
    }

    const extension = match[1] === 'image/jpeg' ? 'jpg' : match[1].slice('image/'.length);
    const base =
      payload.name
        .split(/[\\/]/)
        .pop()
        ?.replace(/\.(png|jpe?g|webp|avif)$/i, '')
        .replace(/[^a-zA-Z0-9._-]/g, '-')
        .slice(0, 80) || `image-${Date.now()}`;
    const filename = `${base}.${extension}`;
    await commitRepositoryFile(
      `public/images/${filename}`,
      buffer,
      `Upload ${filename} from admin panel`,
    );

    sendJson(res, 200, { ok: true, src: `/images/${filename}` });
  } catch (error) {
    console.error('Admin image upload failed:', error);
    if (error instanceof SyntaxError) {
      sendJson(res, 400, { error: 'The upload request is invalid.' });
      return;
    }
    if (error instanceof Error && error.message.includes('too large')) {
      sendJson(res, 413, { error: error.message });
      return;
    }
    if (error instanceof GitHubApiError) {
      sendJson(res, error.status === 409 || error.status === 422 ? 409 : 502, {
        error: 'Could not save the image to GitHub.',
      });
      return;
    }
    if (error instanceof Error && error.message.includes('not configured')) {
      sendJson(res, 503, { error: 'Image storage is not configured.' });
      return;
    }
    sendJson(res, 500, { error: 'Could not upload the image. Check server logs.' });
  }
}
