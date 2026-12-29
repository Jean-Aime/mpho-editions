import type { ServerResponse } from 'node:http';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { requireAdmin, readJsonBody, sendJson, isSameOrigin, type ApiRequest } from '../server/auth.js';
import { commitRepositoryFile, GitHubApiError } from '../server/github.js';
import {
  MEDIA_DATA_URL_PATTERN,
  MEDIA_FORMATS,
  MediaUploadError,
  hasExpectedMediaSignature,
  mediaFormatFromExtension,
  sanitizeUploadName,
} from '../server/media.js';

// Without Blob storage, hosted uploads travel through a serverless function in
// a base64 JSON body. Vercel caps that request at about 4.5 MB, so keep the
// GitHub fallback at 2.5 MB per file. Large videos use direct multipart upload
// to Vercel Blob, which supports files up to 5 TB.
const MAX_HOSTED_BYTES = 2.5 * 1024 * 1024;
const MAX_BLOB_UPLOAD_BYTES = 5 * 1024 ** 4;
const MAX_REQUEST_BYTES = 3_800_000;
const BLOB_PATH_PATTERN = /^(videos|images)\/([A-Za-z0-9][A-Za-z0-9._-]{0,120})$/;

function isBlobUploadBody(value: unknown): value is HandleUploadBody {
  return Boolean(
    value &&
      typeof value === 'object' &&
      'type' in value &&
      typeof (value as { type?: unknown }).type === 'string' &&
      (value as { type: string }).type.startsWith('blob.'),
  );
}

export default async function handler(req: ApiRequest, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST' && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  if (req.method === 'POST' && !isSameOrigin(req)) {
    sendJson(res, 403, { error: 'This action must come from the admin site.' });
    return;
  }
  try {
    if (!(await requireAdmin(req, res))) return;

    if (req.method === 'GET') {
      sendJson(res, 200, { directUpload: Boolean(process.env.BLOB_READ_WRITE_TOKEN) });
      return;
    }

    const payload = await readJsonBody(req, MAX_REQUEST_BYTES);

    if (isBlobUploadBody(payload)) {
      if (payload.type !== 'blob.generate-client-token') {
        sendJson(res, 400, { error: 'Unsupported upload request.' });
        return;
      }
      const result = await handleUpload({
        body: payload,
        request: req,
        // The handler above already verified the Clerk admin token; this
        // callback only runs after that check succeeds.
        onBeforeGenerateToken: async (pathname, clientPayload) => {
          const match = BLOB_PATH_PATTERN.exec(pathname);
          if (!match) throw new MediaUploadError('Choose a supported image or video file.');
          const [, directory, filename] = match;
          let clientKind = '';
          try {
            clientKind = String(
              (JSON.parse(clientPayload ?? '{}') as { kind?: unknown }).kind ?? '',
            );
          } catch {
            clientKind = '';
          }
          const expectedDirectory =
            clientKind === 'video' ? 'videos' : clientKind === 'image' ? 'images' : '';
          if (!expectedDirectory || expectedDirectory !== directory) {
            throw new MediaUploadError('Choose a supported image or video file.');
          }
          const extension = filename.includes('.') ? (filename.split('.').pop() ?? '') : '';
          const resolved = mediaFormatFromExtension(extension);
          if (!resolved || resolved.format.directory !== directory) {
            throw new MediaUploadError('Use a PNG, JPG, WEBP, AVIF, MP4 or WEBM file.');
          }
          return {
            allowedContentTypes: [resolved.mime],
            maximumSizeInBytes: MAX_BLOB_UPLOAD_BYTES,
            addRandomSuffix: true,
            cacheControlMaxAge: 60 * 60 * 24 * 30,
          };
        },
      });
      sendJson(res, 200, result);
      return;
    }

    const dataPayload = payload as { name?: unknown; dataUrl?: unknown };
    if (typeof dataPayload.dataUrl !== 'string' || typeof dataPayload.name !== 'string') {
      sendJson(res, 400, { error: 'Choose a supported image or video file.' });
      return;
    }

    const match = MEDIA_DATA_URL_PATTERN.exec(dataPayload.dataUrl);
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
            ? 'Images larger than 2.5 MB need Vercel Blob storage. Connect a Blob store to this project or use a public HTTPS image URL.'
            : 'Videos larger than 2.5 MB need Vercel Blob storage. Connect a Blob store to this project or use a public HTTPS video URL.',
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

    const filename = sanitizeUploadName(dataPayload.name, format.extension, format.kind);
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
    if (error instanceof MediaUploadError) {
      sendJson(res, 400, { error: error.message });
      return;
    }
    if (error instanceof SyntaxError) {
      sendJson(res, 400, { error: 'The upload request is invalid.' });
      return;
    }
    if (error instanceof Error && error.message.includes('too large')) {
      sendJson(res, 413, { error: error.message });
      return;
    }
    if (
      error instanceof Error &&
      (error.message.includes('BLOB_READ_WRITE_TOKEN') ||
        error.message.includes('blob credentials'))
    ) {
      sendJson(res, 503, {
        error:
          'Large uploads need Vercel Blob storage. Connect a public Blob store to this project and redeploy.',
      });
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
