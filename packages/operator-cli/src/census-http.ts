/**
 * DNS-pinned SafeHttpClient for Census Geocoder calls from the operator CLI.
 * Mirrors apps/web/src/lib/geocode/safe-http-client.ts — Census hostname allowlist only.
 */
import { pinnedHttpsRequest } from './pinned-https.js';
import type { SafeHttpClient, SafeHttpRequest, SafeHttpResponse } from '@repo/domain';

const REQUEST_TIMEOUT_MS = 8_000;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const CENSUS_HOSTS = ['geocoding.geo.census.gov'] as const;

/** Production SafeHttpClient for geocoding.geo.census.gov only. */
export const censusSafeHttpClient: SafeHttpClient = async (
  request: SafeHttpRequest,
): Promise<SafeHttpResponse> => {
  if (request.method !== undefined && request.method !== 'GET') {
    throw new Error(`censusSafeHttpClient only supports GET; got "${request.method}"`);
  }
  const response = await pinnedHttpsRequest({
    url: request.url,
    allowedHostnames: CENSUS_HOSTS,
    method: 'GET',
    headers: { accept: 'application/json', ...(request.headers ?? {}) },
    allowedContentTypes: request.allowedContentTypes ?? ['application/json', 'text/json'],
    maxBytes: MAX_RESPONSE_BYTES,
    timeoutMs: REQUEST_TIMEOUT_MS,
  });
  return {
    status: response.status,
    headers: response.headers,
    bodyText: response.body.toString('utf8'),
    finalUrl: response.finalUrl,
  };
};
