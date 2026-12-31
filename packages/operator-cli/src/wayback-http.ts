/**
 * DNS-pinned SafeHttpClient for Internet Archive capture traffic: SPN2 (POST /save,
 * GET /save/status on web.archive.org) and the availability lookup
 * (GET /wayback/available on archive.org). Delegates to shared `pinnedHttpsRequest`
 * with `allowSubdomains: true` so both `archive.org` and `web.archive.org` are covered.
 */
import type { SafeHttpClient, SafeHttpRequest, SafeHttpResponse } from '@repo/domain';
import { pinnedHttpsRequest } from './pinned-https.js';

const REQUEST_TIMEOUT_MS = 30_000;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
/** Exported so the allowlist test binds to the real value instead of restating the literal. */
export const WAYBACK_HOSTS = ['archive.org'] as const;

/** Production SafeHttpClient for Internet Archive capture endpoints only. */
export const waybackSafeHttpClient: SafeHttpClient = async (
  request: SafeHttpRequest,
): Promise<SafeHttpResponse> => {
  const method = request.method ?? 'GET';
  if (method !== 'GET' && method !== 'POST') {
    throw new Error(`waybackSafeHttpClient only supports GET and POST; got "${String(method)}"`);
  }
  const raw = await pinnedHttpsRequest({
    url: request.url,
    allowedHostnames: WAYBACK_HOSTS,
    allowSubdomains: true,
    method,
    ...(request.headers !== undefined ? { headers: request.headers } : {}),
    ...(request.body !== undefined ? { body: request.body } : {}),
    ...(request.allowedContentTypes && request.allowedContentTypes.length > 0
      ? { allowedContentTypes: request.allowedContentTypes }
      : {}),
    maxBytes: MAX_RESPONSE_BYTES,
    timeoutMs: REQUEST_TIMEOUT_MS,
  });
  return {
    status: raw.status,
    headers: raw.headers,
    bodyText: raw.body.toString('utf8'),
    finalUrl: raw.finalUrl,
  };
};
