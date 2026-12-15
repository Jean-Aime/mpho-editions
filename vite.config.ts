import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { TLSSocket } from 'node:tls';
import { validateContent } from './src/config/validateContent';
import {
  MEDIA_DATA_URL_PATTERN,
  MEDIA_FORMATS,
  hasExpectedMediaSignature,
  sanitizeUploadName,
} from './server/media';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const contentPath = path.join(projectRoot, 'src', 'config', 'content.json');
const publicDir = path.join(projectRoot, 'public');
const backupRoot = path.join(projectRoot, 'backups');

const MAX_CONTENT_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_VIDEO_BYTES = 60 * 1024 * 1024;
// Base64 adds about a third to the binary size; leave room for the JSON wrapper.
const MAX_UPLOAD_REQUEST_BYTES = Math.ceil((MAX_VIDEO_BYTES * 4) / 3) + 1024 * 1024;

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');

function readBody(req: IncomingMessage, limit: number): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('The file is too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(data));
}

function isSameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (typeof origin !== 'string' || !host) return false;

  try {
    const parsedOrigin = new URL(origin);
    const protocol = req.socket instanceof TLSSocket ? 'https:' : 'http:';
    return (
      parsedOrigin.protocol === protocol &&
      parsedOrigin.host === host &&
      parsedOrigin.pathname === '/' &&
      !parsedOrigin.search &&
      !parsedOrigin.hash
    );
  } catch {
    return false;
  }
}

/** Dev-only endpoints so the /admin panel can read and write project files. */
function contentPanel(): Plugin {
  return {
    name: 'mpho-content-panel',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/admin' || req.url === '/admin/') {
          res.statusCode = 302;
          res.setHeader('Location', '/admin.html');
          res.end();
          return;
        }
        next();
      });

      server.middlewares.use('/api/content', (req, res) => {
        if (req.method === 'GET') {
          try {
            res.setHeader('Content-Type', 'application/json');
            res.end(fs.readFileSync(contentPath, 'utf8'));
          } catch {
            sendJson(res, 500, { error: 'Cannot read src/config/content.json' });
          }
          return;
        }

        if (req.method === 'POST') {
          if (!isSameOrigin(req)) {
            sendJson(res, 403, { error: 'This action must come from the local admin panel.' });
            return;
          }

          void (async () => {
            try {
              const parsed: unknown = JSON.parse(await readBody(req, MAX_CONTENT_BYTES));
              validateContent(parsed);
              fs.mkdirSync(backupRoot, { recursive: true });
              fs.copyFileSync(contentPath, path.join(backupRoot, `content-${stamp()}.json`));
              const next = `${JSON.stringify(parsed, null, 2)}\n`;
              const temp = `${contentPath}.tmp`;
              fs.writeFileSync(temp, next, 'utf8');
              fs.renameSync(temp, contentPath);
              sendJson(res, 200, { ok: true, savedAt: new Date().toISOString() });
            } catch (error) {
              sendJson(res, 400, {
                error: error instanceof Error ? error.message : 'Invalid content',
              });
            }
          })();
          return;
        }

        sendJson(res, 405, { error: 'Method not allowed' });
      });

      server.middlewares.use('/api/upload', (req, res) => {
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'Method not allowed' });
          return;
        }

        if (!isSameOrigin(req)) {
          sendJson(res, 403, { error: 'This action must come from the local admin panel.' });
          return;
        }

        void (async () => {
          try {
            const payload = JSON.parse(await readBody(req, MAX_UPLOAD_REQUEST_BYTES)) as {
              name?: unknown;
              dataUrl?: unknown;
            };
            const dataUrl = typeof payload.dataUrl === 'string' ? payload.dataUrl : '';
            const match = MEDIA_DATA_URL_PATTERN.exec(dataUrl);
            if (!match) throw new Error('Use a PNG, JPG, WEBP, AVIF, MP4 or WEBM file');

            const format = MEDIA_FORMATS[match[1]];
            const buffer = Buffer.from(match[2], 'base64');
            if (buffer.length === 0) throw new Error('The file is empty');

            const maxBytes = format.kind === 'image' ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
            if (buffer.length > maxBytes) {
              throw new Error(
                format.kind === 'image'
                  ? 'The image must be 12 MB or smaller'
                  : 'The video must be 60 MB or smaller',
              );
            }
            if (!hasExpectedMediaSignature(buffer, match[1])) {
              throw new Error(
                format.kind === 'image'
                  ? 'The image file does not match its type'
                  : 'The video file does not match its type',
              );
            }

            const filename = sanitizeUploadName(
              typeof payload.name === 'string' ? payload.name : undefined,
              format.extension,
              format.kind,
            );
            const targetDir = path.join(publicDir, format.directory);
            const target = path.join(targetDir, filename);

            fs.mkdirSync(targetDir, { recursive: true });
            if (fs.existsSync(target)) {
              const mediaBackupDir = path.join(backupRoot, format.directory);
              fs.mkdirSync(mediaBackupDir, { recursive: true });
              fs.copyFileSync(target, path.join(mediaBackupDir, `${filename}.${stamp()}`));
            }
            fs.writeFileSync(target, buffer);

            sendJson(res, 200, {
              ok: true,
              src: `/${format.directory}/${filename}`,
              kind: format.kind,
            });
          } catch (error) {
            const message = error instanceof Error ? error.message : 'Upload failed';
            sendJson(res, /too large/i.test(message) ? 413 : 400, { error: message });
          }
        })();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), contentPanel()],
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(projectRoot, 'index.html'),
        admin: path.resolve(projectRoot, 'admin.html'),
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
