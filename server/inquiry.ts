/**
 * Inquiry form handling: validate the submitted fields and deliver them to the
 * reservations inbox (Web3Forms) or a CRM / automation webhook.
 */

export interface InquiryPayload {
  name: string;
  email: string;
  property: string;
  arrival: string;
  departure: string;
  message: string;
  /** Honeypot field. Real visitors never fill this in. */
  website: string;
}

export class InquiryValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InquiryValidationError';
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function cleanString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isValidDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function parseInquiry(body: unknown): InquiryPayload {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new InquiryValidationError('The form data is not valid.');
  }
  const data = body as Record<string, unknown>;

  const name = cleanString(data.name);
  if (!name) throw new InquiryValidationError('Enter your name.');
  if (name.length > 120) throw new InquiryValidationError('The name is too long.');

  const email = cleanString(data.email).toLowerCase();
  if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new InquiryValidationError('Enter a valid email address.');
  }

  const property = cleanString(data.property).slice(0, 120) || 'General inquiry';

  const arrival = cleanString(data.arrival);
  if (arrival && !isValidDate(arrival)) {
    throw new InquiryValidationError('Enter a valid arrival date.');
  }

  const departure = cleanString(data.departure);
  if (departure && !isValidDate(departure)) {
    throw new InquiryValidationError('Enter a valid departure date.');
  }

  if (arrival && departure && departure < arrival) {
    throw new InquiryValidationError('The departure date must be after the arrival date.');
  }

  const message = cleanString(data.message);
  if (message.length > 4000) throw new InquiryValidationError('The message is too long.');

  return {
    name,
    email,
    property,
    arrival,
    departure,
    message,
    website: cleanString(data.website),
  };
}

interface DeliveryConfig {
  web3formsKey: string;
  webhookUrl: string;
}

function readConfig(): DeliveryConfig {
  return {
    web3formsKey: (process.env.WEB3FORMS_ACCESS_KEY ?? '').trim(),
    webhookUrl: (process.env.INQUIRY_WEBHOOK_URL ?? '').trim(),
  };
}

/** True when at least one delivery destination is configured on the server. */
export function inquiryDeliveryConfigured(): boolean {
  const { web3formsKey, webhookUrl } = readConfig();
  return Boolean(web3formsKey || webhookUrl);
}

async function sendViaWeb3Forms(accessKey: string, inquiry: InquiryPayload): Promise<void> {
  const response = await fetch('https://api.web3forms.com/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      access_key: accessKey,
      subject: `Stay inquiry — ${inquiry.property} — ${inquiry.name}`,
      from_name: 'Mpho Editions website',
      replyto: inquiry.email,
      name: inquiry.name,
      email: inquiry.email,
      property: inquiry.property,
      arrival: inquiry.arrival || 'Not set',
      departure: inquiry.departure || 'Not set',
      message: inquiry.message || 'No extra message',
      botcheck: false,
    }),
  });

  const result = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    message?: string;
  };
  if (!response.ok || result.success === false) {
    throw new Error(result.message || `Email service returned status ${response.status}.`);
  }
}

async function sendViaWebhook(url: string, inquiry: InquiryPayload): Promise<void> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('INQUIRY_WEBHOOK_URL is not a valid URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('INQUIRY_WEBHOOK_URL must start with https://');
  }

  const response = await fetch(parsed, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      type: 'stay-inquiry',
      source: 'Mpho Editions website',
      submittedAt: new Date().toISOString(),
      name: inquiry.name,
      email: inquiry.email,
      property: inquiry.property,
      arrival: inquiry.arrival || null,
      departure: inquiry.departure || null,
      message: inquiry.message || null,
    }),
  });

  if (!response.ok) {
    throw new Error(`Webhook returned status ${response.status}.`);
  }
}

/** Send the inquiry to the configured destination. Throws when delivery fails. */
export async function deliverInquiry(inquiry: InquiryPayload): Promise<'webhook' | 'web3forms'> {
  const { web3formsKey, webhookUrl } = readConfig();
  if (webhookUrl) {
    await sendViaWebhook(webhookUrl, inquiry);
    return 'webhook';
  }
  if (web3formsKey) {
    await sendViaWeb3Forms(web3formsKey, inquiry);
    return 'web3forms';
  }
  throw new Error('Inquiry delivery is not configured.');
}
