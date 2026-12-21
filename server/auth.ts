import { verifyToken } from '@clerk/backend';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { TLSSocket } from 'node:tls';

export type ApiRequest = IncomingMessage & { body?: unknown };

export function sendJson(res: ServerResponse, status: number, data: unknown): void {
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

export function isSameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (typeof origin !== 'string' || !host) return false;

  try {
    const parsedOrigin = new URL(origin);
    const forwardedProtocol = req.headers['x-forwarded-proto'];
    const protocolHeader = Array.isArray(forwardedProtocol)
      ? forwardedProtocol[0]
      : forwardedProtocol;
    const protocol =
      typeof protocolHeader === 'string'
        ? protocolHeader.split(',')[0].trim()
        : req.socket instanceof TLSSocket
          ? 'https'
          : 'http';
    return parsedOrigin.origin === `${protocol}://${host}`;
  } catch {
    return false;
  }
}

export async function requireAdmin(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<boolean> {
  const secretKey = process.env.CLERK_SECRET_KEY;
  const adminIds = (process.env.ADMIN_CLERK_USER_IDS ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

  if (!secretKey || adminIds.length === 0) {
    console.error('Missing CLERK_SECRET_KEY or ADMIN_CLERK_USER_IDS environment variable.');
    sendJson(res, 503, { error: 'Admin authentication is not configured.' });
    return false;
  }

  const authorization = req.headers.authorization;
  const match = typeof authorization === 'string' && /^Bearer ([^\s]+)$/.exec(authorization);
  if (!match) {
    sendJson(res, 401, { error: 'Sign in to use the admin panel.' });
    return false;
  }

  try {
    const claims = await verifyToken(match[1], { secretKey });
    const userId = claims.sub;
    if (!userId) {
      sendJson(res, 401, { error: 'Your sign-in has expired. Please sign in again.' });
      return false;
    }

    if (!adminIds.includes(userId)) {
      sendJson(res, 403, { error: 'This account is not authorized to edit the site.' });
      return false;
    }
  } catch {
    // Expired, malformed or wrongly signed tokens are an authentication failure,
    // not a server fault. Never log the token value.
    sendJson(res, 401, { error: 'Your sign-in has expired. Please sign in again.' });
    return false;
  }

  return true;
}

export async function readJsonBody(req: ApiRequest, maxBytes: number): Promise<unknown> {
  const declaredLength = Number(req.headers['content-length'] ?? 0);
  if (declaredLength > maxBytes) throw new Error('The request is too large.');

  if (req.body !== undefined) {
    const serialized = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    if (Buffer.byteLength(serialized, 'utf8') > maxBytes) {
      throw new Error('The request is too large.');
    }
    return JSON.parse(serialized);
  }

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBytes) throw new Error('The request is too large.');
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
