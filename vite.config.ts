import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { TLSSocket } from 'node:tls';
import { validateContent } from './src/config/validateContent';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const contentPath = path.join(projectRoot, 'src', 'config', 'content.json');
const imagesDir = path.join(projectRoot, 'public', 'images');
const backupRoot = path.join(projectRoot, 'backups');

const MAX_CONTENT_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;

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
            const payload = JSON.parse(await readBody(req, 20 * 1024 * 1024)) as {
              name?: string;
              dataUrl?: string;
            };
            const match = /^data:image\/(png|jpeg|webp|avif);base64,(.+)$/s.exec(payload.dataUrl ?? '');
            if (!match) throw new Error('Use a PNG, JPG, WEBP or AVIF image');

            const buffer = Buffer.from(match[2], 'base64');
            if (buffer.length > MAX_IMAGE_BYTES) throw new Error('The image must be 12 MB or smaller');

            const extension = match[1] === 'jpeg' ? 'jpg' : match[1];
            const base = path
              .basename(payload.name || `image-${Date.now()}.${extension}`)
              .replace(/\.(png|jpe?g|webp|avif)$/i, '')
              .replace(/[^a-zA-Z0-9._-]/g, '-')
              .slice(0, 80) || `image-${Date.now()}`;
            const filename = `${base}.${extension}`;

            fs.mkdirSync(imagesDir, { recursive: true });
            const target = path.join(imagesDir, filename);
            if (fs.existsSync(target)) {
              fs.mkdirSync(path.join(backupRoot, 'images'), { recursive: true });
              fs.copyFileSync(target, path.join(backupRoot, 'images', `${filename}.${stamp()}`));
            }
            fs.writeFileSync(target, buffer);

            sendJson(res, 200, { ok: true, src: `/images/${filename}` });
          } catch (error) {
            sendJson(res, 400, {
              error: error instanceof Error ? error.message : 'Upload failed',
            });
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
