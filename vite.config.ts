import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { TLSSocket } from 'node:tls';
import inquiryHandler from './api/inquiry';
import { validateContent } from './src/config/validateContent';
import {
  MEDIA_FORMATS,
  hasExpectedMediaSignature,
  mediaFormatFromExtension,
  sanitizeUploadName,
} from './server/media';
import {
  buildAdminHead,
  buildIndexHead,
  buildRobotsTxt,
  buildSecurityTxt,
  buildSitemapXml,
  normalizeSiteUrl,
  type SeoContent,
} from './server/seo';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const contentPath = path.join(projectRoot, 'src', 'config', 'content.json');
const publicDir = path.join(projectRoot, 'public');
const backupRoot = path.join(projectRoot, 'backups');
const uploadTmpDir = path.join(backupRoot, '.uploads');

const MAX_CONTENT_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');

class LocalUploadError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'LocalUploadError';
  }
}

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
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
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

/**
 * Streams a raw file body straight to disk. There is no body or video size
 * limit, so multi-gigabyte videos never sit in memory or in a base64 payload.
 */
async function receiveUpload(req: IncomingMessage, res: ServerResponse): Promise<void> {
  let tempPath: string | null = null;
  let out: fs.WriteStream | null = null;

  try {
    const rawNameHeader = req.headers['x-file-name'];
    let rawName = typeof rawNameHeader === 'string' ? rawNameHeader : '';
    try {
      rawName = decodeURIComponent(rawName);
    } catch {
      // keep the header text as-is; sanitizeUploadName cleans it below
    }

    const headerMime = String(req.headers['content-type'] ?? '')
      .split(';')[0]
      .trim()
      .toLowerCase();
    let format = MEDIA_FORMATS[headerMime];
    let mime = headerMime;
    if (!format) {
      const extension = rawName.includes('.') ? (rawName.split('.').pop() ?? '') : '';
      const resolved = mediaFormatFromExtension(extension);
      if (!resolved) {
        req.resume();
        sendJson(res, 400, { error: 'Use a PNG, JPG, WEBP, AVIF, MP4 or WEBM file' });
        return;
      }
      format = resolved.format;
      mime = resolved.mime;
    }

    const filename = sanitizeUploadName(rawName || undefined, format.extension, format.kind);
    fs.mkdirSync(uploadTmpDir, { recursive: true });
    const partPath = path.join(
      uploadTmpDir,
      `upload-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.part`,
    );
    tempPath = partPath;

    out = fs.createWriteStream(partPath, { flags: 'wx' });
    let streamError: Error | null = null;
    out.on('error', (error) => {
      streamError = error;
    });

    let total = 0;
    let prefix = Buffer.alloc(0);
    for await (const chunk of req) {
      if (streamError) throw streamError;
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buffer.length;
      if (prefix.length < 16) {
        prefix = Buffer.concat([prefix, buffer.subarray(0, 16 - prefix.length)]);
      }
      if (!out.write(buffer)) await once(out, 'drain');
    }
    if (streamError) throw streamError;
    await new Promise<void>((resolve, reject) => {
      out!.once('error', reject);
      out!.end(() => resolve());
    });
    out = null;

    if (total === 0) throw new LocalUploadError(400, 'The file is empty');
    if (format.kind === 'image' && total > MAX_IMAGE_BYTES) {
      throw new LocalUploadError(413, 'The image must be 12 MB or smaller');
    }
    if (!hasExpectedMediaSignature(prefix, mime)) {
      throw new LocalUploadError(
        400,
        format.kind === 'image'
          ? 'The image file does not match its type'
          : 'The video file does not match its type',
      );
    }

    const targetDir = path.join(publicDir, format.directory);
    const target = path.join(targetDir, filename);
    fs.mkdirSync(targetDir, { recursive: true });
    if (fs.existsSync(target)) {
      const mediaBackupDir = path.join(backupRoot, format.directory);
      fs.mkdirSync(mediaBackupDir, { recursive: true });
      fs.copyFileSync(target, path.join(mediaBackupDir, `${filename}.${stamp()}`));
    }
    fs.rmSync(target, { force: true });
    fs.renameSync(partPath, target);
    tempPath = null;

    sendJson(res, 200, {
      ok: true,
      src: `/${format.directory}/${filename}`,
      kind: format.kind,
      bytes: total,
    });
  } catch (error) {
    if (out) out.destroy();
    if (tempPath) {
      try {
        fs.rmSync(tempPath, { force: true });
      } catch {
        // ignore cleanup failure for a partial upload
      }
    }
    const status = error instanceof LocalUploadError ? error.status : 500;
    const message =
      error instanceof LocalUploadError
        ? error.message
        : /aborted|ECONNRESET|premature close/i.test(error instanceof Error ? error.message : '')
          ? 'The upload was interrupted. Try again.'
          : 'Could not save the file. Check free disk space and try again.';
    if (!res.headersSent && !res.writableEnded) sendJson(res, status, { error: message });
    if (!(error instanceof LocalUploadError) && !/aborted|ECONNRESET/i.test(String(error))) {
      console.error('Local media upload failed:', error);
    }
  }
}

/** Short fingerprint of the content file; changes whenever content is saved. */
const contentVersion = () =>
  crypto.createHash('sha256').update(fs.readFileSync(contentPath)).digest('hex').slice(0, 12);

/** Emits /version.json in each build so open public pages detect new releases. */
function siteVersion(): Plugin {
  return {
    name: 'mpho-site-version',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ version: contentVersion() }),
      });
    },
  };
}

function readSeoContent(): SeoContent {
  try {
    return JSON.parse(fs.readFileSync(contentPath, 'utf8')) as SeoContent;
  } catch {
    return {};
  }
}

/** Latest content or legal page edit date, used as the sitemap lastmod value. */
function sitemapLastmod(): string {
  try {
    const contentTime = fs.statSync(contentPath).mtimeMs;
    const legalFiles = ['LegalPage.tsx', 'legal.css'].map((file) =>
      path.join(projectRoot, 'src', 'legal', file),
    );
    const legalTime = Math.max(...legalFiles.map((file) => fs.statSync(file).mtimeMs));
    return new Date(Math.max(contentTime, legalTime)).toISOString().slice(0, 10);
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/**
 * Builds the SEO head for each HTML entry and emits crawler/security files at
 * build time. The site URL comes from VITE_SITE_URL so canonical links, social
 * cards, sitemap and security.txt always share one origin.
 */
function siteSeo(siteUrl: string, clerkPublishableKey?: string): Plugin {
  let isBuild = false;

  return {
    name: 'mpho-site-seo',
    configResolved(config) {
      isBuild = config.command === 'build';
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/admin' || req.url === '/admin/') {
          res.statusCode = 302;
          res.setHeader('Location', '/admin.html');
          res.end();
          return;
        }
        next();
      });
    },
    transformIndexHtml(html, ctx) {
      if (!html.includes('<!-- seo-head -->')) return html;
      const file = path.basename(ctx.filename || ctx.path || '');
      let head: string;
      if (file === 'index.html') {
        head = buildIndexHead(readSeoContent(), siteUrl, isBuild);
      } else if (file === 'admin.html') {
        head = buildAdminHead(siteUrl, isBuild, clerkPublishableKey);
      } else {
        return html;
      }
      return html.replace('<!-- seo-head -->', head);
    },
    generateBundle() {
      const lastmod = sitemapLastmod();
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: buildRobotsTxt(siteUrl) });
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: buildSitemapXml(siteUrl, lastmod),
      });
      this.emitFile({
        type: 'asset',
        fileName: '.well-known/security.txt',
        source: buildSecurityTxt(siteUrl),
      });
    },
  };
}

/** Dev-only endpoints so the /admin panel can read and write project files. */
function contentPanel(): Plugin {
  return {
    name: 'mpho-content-panel',
    apply: 'serve',
    configureServer(server) {
      // Large local videos can take as long as they take; never time out a
      // streaming upload on the dev server.
      if (server.httpServer) {
        const httpServer = server.httpServer as Server;
        httpServer.requestTimeout = 0;
        httpServer.headersTimeout = 0;
        httpServer.timeout = 0;
      }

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

        void receiveUpload(req, res);
      });

      // Same handler that Vercel uses, so the inquiry form works in local dev.
      server.middlewares.use('/api/inquiry', (req, res) => {
        void inquiryHandler(req, res);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, '');
  const siteUrl = normalizeSiteUrl(env.VITE_SITE_URL || process.env.VITE_SITE_URL);
  const clerkPublishableKey =
    env.VITE_CLERK_PUBLISHABLE_KEY || process.env.VITE_CLERK_PUBLISHABLE_KEY;
  const web3formsAccessKey =
    env.VITE_WEB3FORMS_ACCESS_KEY ||
    process.env.VITE_WEB3FORMS_ACCESS_KEY ||
    env.WEB3FORMS_ACCESS_KEY ||
    process.env.WEB3FORMS_ACCESS_KEY ||
    '';

  // Make the optional webhook URL from .env visible to the local API handler.
  for (const key of ['INQUIRY_WEBHOOK_URL']) {
    if (!process.env[key] && env[key]) process.env[key] = env[key];
  }

  return {
    plugins: [react(), contentPanel(), siteVersion(), siteSeo(siteUrl, clerkPublishableKey)],
    define: {
      __SITE_VERSION__: JSON.stringify(contentVersion()),
      'import.meta.env.VITE_WEB3FORMS_ACCESS_KEY': JSON.stringify(web3formsAccessKey),
    },
    build: {
      sourcemap: false,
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
  };
});
