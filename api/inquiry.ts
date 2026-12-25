import type { ServerResponse } from 'node:http';
import { readJsonBody, sendJson, isSameOrigin, type ApiRequest } from '../server/auth.js';
import {
  deliverInquiry,
  inquiryDeliveryConfigured,
  InquiryValidationError,
  parseInquiry,
} from '../server/inquiry.js';

const MAX_BYTES = 16 * 1024;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT = 6;
const recentByIp = new Map<string, number[]>();

function clientIp(req: ApiRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  const value = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const address = typeof value === 'string' ? value.split(',')[0].trim() : '';
  return address || req.socket.remoteAddress || 'unknown';
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const stamps = (recentByIp.get(ip) ?? []).filter((time) => now - time < RATE_WINDOW_MS);
  if (stamps.length >= RATE_LIMIT) {
    recentByIp.set(ip, stamps);
    return true;
  }
  stamps.push(now);
  recentByIp.set(ip, stamps);
  if (recentByIp.size > 2000) {
    const oldest = recentByIp.keys().next().value;
    if (oldest !== undefined) recentByIp.delete(oldest);
  }
  return false;
}

export default async function handler(req: ApiRequest, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  if (!isSameOrigin(req)) {
    sendJson(res, 403, { error: 'This action must come from the site.' });
    return;
  }
  if (isRateLimited(clientIp(req))) {
    sendJson(res, 429, { error: 'Too many requests. Please try again in a few minutes.' });
    return;
  }

  if (!inquiryDeliveryConfigured()) {
    console.error(
      'Inquiry form is not connected: set WEB3FORMS_ACCESS_KEY or INQUIRY_WEBHOOK_URL in the environment.',
    );
    sendJson(res, 503, { error: 'The inquiry form is not connected yet. Please try again later.' });
    return;
  }

  try {
    const body = await readJsonBody(req, MAX_BYTES);
    const inquiry = parseInquiry(body);
    if (inquiry.website) {
      // Bot trap: pretend the inquiry arrived, but drop it.
      sendJson(res, 200, { ok: true });
      return;
    }
    await deliverInquiry(inquiry);
    sendJson(res, 200, { ok: true });
  } catch (error) {
    if (error instanceof InquiryValidationError) {
      sendJson(res, 400, { error: error.message });
      return;
    }
    if (
      error instanceof SyntaxError ||
      (error instanceof Error && error.message.includes('too large'))
    ) {
      sendJson(res, 400, { error: 'The request is not valid.' });
      return;
    }
    console.error('Inquiry delivery failed:', error);
    sendJson(res, 502, {
      error: 'We could not send your inquiry. Please try again in a moment.',
    });
  }
}
