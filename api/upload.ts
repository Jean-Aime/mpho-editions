import type { ServerResponse } from 'node:http';
import { requireAdmin, readJsonBody, sendJson, isSameOrigin, type ApiRequest } from '../server/auth.js';
import { commitRepositoryFile, GitHubApiError } from '../server/github.js';
import {
  MEDIA_DATA_URL_PATTERN,
  MEDIA_FORMATS,
  hasExpectedMediaSignature,
  sanitizeUploadName,
} from '../server/media.js';

// Vercel serverless requests are capped at about 4.5 MB. Base64 makes the
// media about a third larger, so hosted uploads stay at 2.5 MB per file.
const MAX_HOSTED_BYTES = 2.5 * 1024 * 1024;
const MAX_REQUEST_BYTES = 3_800_000;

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
      sendJson(res, 400, { error: 'Choose a supported image or video file.' });
      return;
    }

    const match = MEDIA_DATA_URL_PATTERN.exec(payload.dataUrl);
    if (!match) {
      sendJson(res, 400, { error: 'Use a PNG, JPG, WEBP, AVIF, MP4 or WEBM file.' });
      return;
    }

    const format = MEDIA_FORMATS[match[1]];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0) {
      sendJson(res, 400, { error: 'The file is empty.' });
      return;
    }
    if (buffer.length > MAX_HOSTED_BYTES) {
      sendJson(res, 413, {
        error:
          format.kind === 'image'
            ? 'Images must be 2.5 MB or smaller when using the hosted panel.'
            : 'Videos must be 2.5 MB or smaller when using the hosted panel. Use a public HTTPS video URL for larger files.',
      });
      return;
    }
    if (!hasExpectedMediaSignature(buffer, match[1])) {
      sendJson(res, 400, {
        error:
          format.kind === 'image'
            ? 'The image file does not match its file type.'
            : 'The video file does not match its file type.',
      });
      return;
    }

    const filename = sanitizeUploadName(payload.name, format.extension, format.kind);
    await commitRepositoryFile(
      `public/${format.directory}/${filename}`,
      buffer,
      `Upload ${filename} from admin panel`,
    );

    sendJson(res, 200, {
      ok: true,
      src: `/${format.directory}/${filename}`,
      kind: format.kind,
    });
  } catch (error) {
    console.error('Admin media upload failed:', error);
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
        error: 'Could not save the file to GitHub.',
      });
      return;
    }
    if (error instanceof Error && error.message.includes('not configured')) {
      sendJson(res, 503, { error: 'Media storage is not configured.' });
      return;
    }
    sendJson(res, 500, { error: 'Could not upload the file. Check server logs.' });
  }
}
