const EMAIL_RE = /^[^\s@<>,;:]+@[^\s@<>,;:]+\.[^\s@<>,;:]+$/;

/**
 * Normalises a RESEND_FROM_EMAIL value into the exact `Name <address>` form
 * Resend accepts.
 *
 * Handles the three shapes that end up in env files by accident:
 *   "Name <a@b.co>"  -> "Name <a@b.co>"
 *   "a@b.co"         -> "a@b.co"
 *   "Name : a@b.co"  -> "Name <a@b.co>"
 *   "Name, a@b.co"   -> "Name <a@b.co>"
 *
 * Returns null when no usable address is present.
 */
export function normalizeFromAddress(raw: string | undefined): string | null {
  if (!raw) return null;

  const value = raw.trim().replace(/^["']|["']$/g, '').trim();
  if (!value) return null;

  let displayName = '';
  let address = value;

  const angleMatch = value.match(/^(.*?)[<\s]*<([^<>]+)>\s*$/);
  if (angleMatch) {
    displayName = angleMatch[1].trim().replace(/^["']|["']$/g, '').trim();
    address = angleMatch[2].trim();
  } else {
    const separatorMatch = value.match(/^(.*?)\s*(?:[,;:]|\s-\s)\s*([^\s,;:]+@[^\s,;:]+)$/);
    if (separatorMatch) {
      displayName = separatorMatch[1].trim().replace(/^["']|["']$/g, '').trim();
      address = separatorMatch[2].trim();
    }
  }

  if (!EMAIL_RE.test(address)) return null;

  // Display names containing angle brackets or commas break Resend's parser.
  if (displayName) {
    const safeName = displayName.replace(/[<>",;:]/g, '').replace(/\s+/g, ' ').trim();
    return safeName ? `${safeName} <${address}>` : address;
  }

  return address;
}

export const DEFAULT_FROM_ADDRESS =
  normalizeFromAddress(process.env.RESEND_FROM_EMAIL) ??
  'Ikirezi Reservations <onboarding@resend.dev>';

export const INQUIRY_RECIPIENT =
  process.env.RESORT_INQUIRY_EMAIL?.trim() || 'reservations@ikirezi.rw';
