/**
 * Cookie choice storage for the public site. The only first-party cookie is
 * strictly necessary: it remembers which optional categories the visitor
 * accepted. No analytics or advertising script runs before consent.
 */

export const CONSENT_COOKIE = 'mpho_cookie_consent';
export const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;

export interface CookieConsentChoice {
  analytics: boolean;
  decidedAt: string;
}

const VALUE_PATTERN = /^v1\.(a|e)\.(\d+)$/;

export function readConsent(): CookieConsentChoice | null {
  if (typeof document === 'undefined') return null;

  const prefix = `${CONSENT_COOKIE}=`;
  const row = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  if (!row) return null;

  let value: string;
  try {
    value = decodeURIComponent(row.slice(prefix.length));
  } catch {
    return null;
  }

  const match = VALUE_PATTERN.exec(value);
  if (!match) return null;
  const decidedAt = Number(match[2]);
  if (!Number.isFinite(decidedAt)) return null;

  return {
    analytics: match[1] === 'a',
    decidedAt: new Date(decidedAt).toISOString(),
  };
}

export function saveConsent(analytics: boolean): CookieConsentChoice {
  const now = Date.now();
  const value = `v1.${analytics ? 'a' : 'e'}.${now}`;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${CONSENT_COOKIE}=${value}; Max-Age=${CONSENT_MAX_AGE_SECONDS}; Path=/; SameSite=Lax${secure}`;

  const choice: CookieConsentChoice = {
    analytics,
    decidedAt: new Date(now).toISOString(),
  };
  window.dispatchEvent(new CustomEvent('mpho:consent-changed', { detail: choice }));
  return choice;
}

/** True only when the visitor accepted optional analytics. */
export function hasAnalyticsConsent(): boolean {
  return readConsent()?.analytics === true;
}
