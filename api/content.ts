import type { ServerResponse } from 'node:http';
import { requireAdmin, readJsonBody, sendJson, isSameOrigin, type ApiRequest } from '../server/auth.js';
import { commitRepositoryFile, GitHubApiError, readRepositoryContent } from '../server/github.js';
import { ContentValidationError, validateContent } from '../src/config/validateContent.js';

const CONTENT_PATH = 'src/config/content.json';
const MAX_CONTENT_BYTES = 2 * 1024 * 1024;

export default async function handler(req: ApiRequest, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'POST') {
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
      const content = await readRepositoryContent(CONTENT_PATH);
      validateContent(content);
      sendJson(res, 200, content);
      return;
    }

    const content = await readJsonBody(req, MAX_CONTENT_BYTES);
    validateContent(content);
    const serialized = `${JSON.stringify(content, null, 2)}\n`;
    if (Buffer.byteLength(serialized, 'utf8') > MAX_CONTENT_BYTES) {
      sendJson(res, 413, { error: 'Content must be 2 MB or smaller.' });
      return;
    }

    const sha = await commitRepositoryFile(
      CONTENT_PATH,
      Buffer.from(serialized, 'utf8'),
      'Update site content from admin panel',
    );
    sendJson(res, 200, { ok: true, savedAt: new Date().toISOString(), commit: sha });
  } catch (error) {
    console.error('Admin content API failed:', error);
    if (error instanceof GitHubApiError) {
      sendJson(res, error.status === 409 || error.status === 422 ? 409 : 502, {
        error:
          error.status === 409 || error.status === 422
            ? 'The content changed elsewhere. Reload the panel and try again.'
            : 'Could not save to GitHub. Check the repository settings and try again.',
      });
      return;
    }
    if (error instanceof ContentValidationError) {
      sendJson(res, 400, { error: error.message });
      return;
    }
    if (error instanceof SyntaxError) {
      sendJson(res, 400, { error: 'The submitted content is not valid JSON.' });
      return;
    }
    if (error instanceof Error && error.message.includes('too large')) {
      sendJson(res, 413, { error: error.message });
      return;
    }
    if (error instanceof Error && error.message.includes('not configured')) {
      sendJson(res, 503, { error: 'Content storage is not configured.' });
      return;
    }
    sendJson(res, 500, { error: 'Could not complete the content request. Check server logs.' });
  }
}
