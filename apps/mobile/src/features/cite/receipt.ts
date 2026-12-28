/**
 * X/Twitter & chat receipt formatting for BlackStory mobile.
 *
 * X counts every URL as 23 characters via t.co regardless of raw length. `formatShortReceipt`
 * trims body text cleanly on word boundaries so `body + " " + url` fits within 280 X characters
 * while always preserving the canonical `https://blackstory.app/...` verification link.
 */
import { CANONICAL_WEB_ORIGIN } from '@/features/entity/share';

export const X_CHAR_LIMIT = 280;
export const X_TCO_URL_LENGTH = 23;

/** Computes X/Twitter character count (any http(s) URL counts as 23 chars). */
export function xCharacterLength(text: string): number {
  return text.replace(/https?:\/\/\S+/g, 'x'.repeat(X_TCO_URL_LENGTH)).length;
}

/** Builds a canonical `https://blackstory.app/...` URL from a native or web route. */
export function canonicalWebUrl(route?: string): string {
  if (!route) return CANONICAL_WEB_ORIGIN;
  if (/^https?:\/\//i.test(route)) return route;
  const normalized = route.startsWith('/') ? route : `/${route}`;
  // `/handbook` does not have a standalone web route; anchor on `/data`.
  if (normalized === '/handbook') return `${CANONICAL_WEB_ORIGIN}/data`;
  return `${CANONICAL_WEB_ORIGIN}${normalized}`;
}

/**
 * Formats a concise, verifiable receipt that fits X's 280-char budget with a canonical URL.
 */
export function formatShortReceipt(body: string, routeOrUrl?: string): string {
  const url = canonicalWebUrl(routeOrUrl);
  const cleanBody = body.replace(/\s+/g, ' ').trim();
  // Reserve 1 space + 23 t.co chars for the URL.
  const maxBodyChars = X_CHAR_LIMIT - X_TCO_URL_LENGTH - 1;

  if (cleanBody.length <= maxBodyChars) {
    return `${cleanBody} ${url}`;
  }

  const slice = cleanBody.slice(0, maxBodyChars - 3);
  const lastSpace = slice.lastIndexOf(' ');
  const trimmed = (lastSpace > 40 ? slice.slice(0, lastSpace) : slice).replace(/[.,;:!?-]+$/, '');
  return `${trimmed}... ${url}`;
}
