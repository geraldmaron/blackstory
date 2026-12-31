/**
 * Shared DNS-pinned HTTPS request helper for exact-host operator API and dataset fetches.
 * Reuses `@repo/security/url-safety` URL parsing and DNS pinning without exposing bare `fetch`.
 * Enforces HTTPS, exact hostname allowlisting, no redirects, pinned Host header, absolute
 * deadline, streaming byte limit, and content-type checking.
 */
import { lookup } from 'node:dns/promises';
import { request as httpsRequest } from 'node:https';
import {
  evaluateExternalUrl,
  resolveAndPinDestination,
  type ResolveHost,
} from '@repo/security/url-safety';

const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_BYTES = 4 * 1024 * 1024;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export type PinnedHttpsRequest = {
  readonly url: string;
  readonly allowedHostnames: readonly string[];
  /** When true, subdomains of `allowedHostnames` are also admitted (default: exact match only). */
  readonly allowSubdomains?: boolean;
  /** When true, `allowedContentTypes` is enforced even on non-2xx responses (default: 2xx only). */
  readonly enforceContentTypeOnErrors?: boolean;
  readonly method?: 'GET' | 'POST';
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: string;
  readonly allowedContentTypes?: readonly string[];
  readonly maxBytes?: number;
  readonly timeoutMs?: number;
  readonly resolveHost?: ResolveHost;
};

export type PinnedHttpsResponse = {
  readonly status: number;
  readonly headers: Readonly<Record<string, string | undefined>>;
  readonly body: Buffer;
  readonly finalUrl: string;
};

const defaultResolveHost: ResolveHost = async (hostname) => {
  const answers = await lookup(hostname, { all: true, verbatim: true });
  return answers.map((answer) => ({ address: answer.address, family: answer.family as 4 | 6 }));
};

function contentTypeEssence(value: string | undefined): string {
  return (value ?? '').split(';', 1)[0]!.trim().toLowerCase();
}

export async function pinnedHttpsRequest(input: PinnedHttpsRequest): Promise<PinnedHttpsResponse> {
  const method = input.method ?? 'GET';
  const maxBytes = input.maxBytes ?? DEFAULT_MAX_BYTES;
  const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new Error('pinnedHttpsRequest maxBytes must be a positive integer');
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) {
    throw new Error('pinnedHttpsRequest timeoutMs must be positive');
  }

  let submitted: URL;
  try {
    submitted = new URL(input.url);
  } catch {
    throw new Error('URL rejected by safe-fetch policy: invalid_url');
  }
  if (submitted.protocol !== 'https:') {
    throw new Error(`URL rejected by safe-fetch policy: https_required (${submitted.protocol})`);
  }
  const normalizedAllowed = input.allowedHostnames.map((h) => h.toLowerCase());
  const allowSubdomains = input.allowSubdomains === true;
  const hostPermitted = (hostname: string): boolean => {
    const normalized = hostname.toLowerCase().replace(/^\[|\]$/gu, '');
    return normalizedAllowed.some((allowed) =>
      allowSubdomains
        ? normalized === allowed || normalized.endsWith(`.${allowed}`)
        : normalized === allowed,
    );
  };
  if (!hostPermitted(submitted.hostname)) {
    throw new Error(
      `URL rejected by safe-fetch policy: domain_not_allowed (${submitted.hostname})`,
    );
  }

  const parsed = evaluateExternalUrl(input.url, {
    allowedDomains: normalizedAllowed,
    allowedPorts: [443],
  });
  if (!parsed.allowed) {
    throw new Error(`URL rejected by safe-fetch policy: ${parsed.reason}`);
  }
  if (!hostPermitted(parsed.value.hostname)) {
    throw new Error(
      `URL rejected by safe-fetch policy: domain_not_allowed (${parsed.value.hostname})`,
    );
  }
  const destination = await resolveAndPinDestination(
    parsed.value,
    input.resolveHost ?? defaultResolveHost,
  );
  if (!destination.allowed) {
    throw new Error(`URL rejected by safe-fetch DNS pinning: ${destination.reason}`);
  }

  const allowedTypes = input.allowedContentTypes?.map((value) => value.toLowerCase());
  const target = new URL(destination.value.normalizedUrl);

  return new Promise<PinnedHttpsResponse>((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void): void => {
      if (settled) return;
      settled = true;
      clearTimeout(deadlineTimer);
      fn();
    };

    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(input.headers ?? {})) {
      if (key.toLowerCase() === 'host') continue;
      headers[key] = value;
    }
    headers.host = destination.value.hostname.includes(':')
      ? `[${destination.value.hostname}]`
      : destination.value.hostname;
    if (
      input.body !== undefined &&
      !Object.keys(headers).some((k) => k.toLowerCase() === 'content-length')
    ) {
      headers['content-length'] = String(Buffer.byteLength(input.body));
    }

    const req = httpsRequest(
      {
        host: destination.value.pinnedAddress,
        port: destination.value.port,
        path: `${target.pathname}${target.search}`,
        method,
        servername: destination.value.hostname,
        headers,
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const responseHeaders: Record<string, string | undefined> = {};
        for (const [key, value] of Object.entries(res.headers)) {
          responseHeaders[key.toLowerCase()] = Array.isArray(value) ? value.join(', ') : value;
        }
        if (REDIRECT_STATUSES.has(status)) {
          res.resume();
          req.destroy();
          finish(() => reject(new Error(`redirect_not_allowed (${status})`)));
          return;
        }
        const checkContentType =
          input.enforceContentTypeOnErrors === true || (status >= 200 && status < 300);
        if (checkContentType && allowedTypes && allowedTypes.length > 0) {
          const essence = contentTypeEssence(responseHeaders['content-type']);
          if (!essence || !allowedTypes.includes(essence)) {
            res.resume();
            req.destroy();
            finish(() =>
              reject(
                new Error(
                  `content_type_not_allowed ("${responseHeaders['content-type'] ?? 'none'}")`,
                ),
              ),
            );
            return;
          }
        }
        const declaredLength = Number(responseHeaders['content-length'] ?? 0);
        if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
          res.resume();
          req.destroy();
          finish(() => reject(new Error('response_too_large')));
          return;
        }
        const chunks: Buffer[] = [];
        let byteLength = 0;
        res.on('data', (chunk: Buffer) => {
          byteLength += chunk.byteLength;
          if (byteLength > maxBytes) {
            req.destroy(new Error('response_too_large'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          finish(() =>
            resolve({
              status,
              headers: responseHeaders,
              body: Buffer.concat(chunks),
              finalUrl: destination.value.normalizedUrl,
            }),
          );
        });
        res.on('error', (error) => finish(() => reject(error)));
        res.on('aborted', () => finish(() => reject(new Error('response_aborted'))));
        res.on('close', () => {
          if (!res.complete) {
            finish(() => reject(new Error('response_closed_incomplete')));
          }
        });
      },
    );

    const deadlineTimer = setTimeout(() => {
      req.destroy(new Error('request_timeout'));
    }, timeoutMs);
    req.on('error', (error) => finish(() => reject(error)));
    if (input.body !== undefined) {
      req.write(input.body);
    }
    req.end();
  });
}
