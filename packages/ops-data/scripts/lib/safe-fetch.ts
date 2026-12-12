/**
 * General-purpose safe outbound fetch for the research pipeline, backed by the
 * REAL `@repo/security` URL-safety primitives (DNS pinned once, private/
 * loopback/link-local/metadata answers rejected before any socket opens, TLS
 * SNI/Host sent for the original hostname while connecting to the pinned IP —
 * never a second, unpinned DNS lookup). This is `executeSafeFetch`
 * (packages/security/src/url-safety/fetch.ts) wired with a transport, the
 * SAME pattern `apps/web/src/lib/geocode/safe-http-client.ts` uses for the
 * Census Geocoder, generalized to arbitrary external hosts (no fixed
 * `allowedDomains` list) with an http-or-https transport instead of https-only.
 *
 * Why this exists as a *second* implementation instead of importing the Census
 * one: `packages/ops-data` cannot import from `apps/web`, and the Census
 * client is intentionally narrow (HTTPS-only, one allowlisted host). Every
 * research-pipeline script that fetches an external URL — a subject's own
 * citation, a Wikipedia page's outbound references, a SearXNG search result —
 * MUST go through this, never a bare `fetch()`: those URLs are scraped from
 * untrusted pages, exactly the SSRF surface `executeSafeFetch` exists to
 * close, and this process also talks to local services (Ollama, SearXNG) that
 * an unpinned request could be tricked into hitting.
 */
import { lookup } from 'node:dns/promises';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import {
  executeSafeFetch,
  type PinnedTransportRequest,
  type PinnedTransportResponse,
  type SafeFetchResult,
  type SafeParserResult,
} from '@repo/security/url-safety';
import { extractWithTrafilatura } from './trafilatura.ts';

async function resolveHost(hostname: string) {
  const answers = await lookup(hostname, { all: true, verbatim: true });
  return answers.map((answer) => ({ address: answer.address, family: answer.family as 4 | 6 }));
}

function performPinnedRequest(input: PinnedTransportRequest): Promise<PinnedTransportResponse> {
  return new Promise((resolve, reject) => {
    const target = new URL(input.url);
    const requestFn = target.protocol === 'http:' ? httpRequest : httpsRequest;
    const req = requestFn(
      {
        host: input.pinnedAddress,
        port: input.port,
        path: `${target.pathname}${target.search}`,
        method: 'GET',
        servername: target.protocol === 'https:' ? input.hostname : undefined,
        headers: { host: input.hostname, ...input.headers },
        timeout: 15_000,
        signal: input.signal,
      },
      (res) => {
        resolve({
          status: res.statusCode ?? 0,
          headers: Object.fromEntries(
            Object.entries(res.headers).map(([key, value]) => [
              key.toLowerCase(),
              Array.isArray(value) ? value.join(', ') : value,
            ]),
          ),
          remoteAddress: input.pinnedAddress,
          body: res,
        });
      },
    );
    req.on('timeout', () => req.destroy(new Error('request_timeout')));
    req.on('error', reject);
    req.end();
  });
}

type ParserWithRawHtml = SafeParserResult & { readonly rawHtml: string };

/**
 * `parseContentInSandbox`'s `active_content` check (any `<script>`/`<iframe>`/
 * `on*=`/`javascript:`) exists to protect a consumer that might RENDER or
 * EXECUTE the content (e.g. a citation-preview feature) — reused verbatim it
 * rejects nearly every real institutional website, since virtually all of
 * them carry a `<script>` tag somewhere (analytics, nav) with no bearing on
 * whether the page is malicious. Confirmed directly: nps.gov itself trips it.
 *
 * This module's consumer never renders or executes fetched HTML — only reads
 * text out of it (via Trafilatura or a regex strip) for an LLM judge — so
 * that check doesn't apply here. The genuinely universal malware-signature
 * checks (EICAR test string, executable magic bytes) are reused AS-IS from
 * `parseContentInSandbox`'s exact logic, not weakened; only `active_content`
 * is dropped, and only for this text-only consumption path.
 */
export function checkMalwareSignatures(
  content: Uint8Array,
): readonly ('eicar_test_signature' | 'executable_magic')[] {
  const indicators: ('eicar_test_signature' | 'executable_magic')[] = [];
  const text = new TextDecoder('utf-8', { fatal: false }).decode(content);
  if (text.includes('EICAR-STANDARD-ANTIVIRUS-TEST-FILE')) indicators.push('eicar_test_signature');
  const prefix = content.subarray(0, 4);
  if (
    (prefix[0] === 0x4d && prefix[1] === 0x5a) ||
    (prefix[0] === 0x7f && prefix[1] === 0x45 && prefix[2] === 0x4c && prefix[3] === 0x46)
  ) {
    indicators.push('executable_magic');
  }
  return indicators;
}

export async function parseTextOnly(
  content: Uint8Array,
  contentType: string,
): Promise<ParserWithRawHtml> {
  const rawHtml = new TextDecoder('utf-8', { fatal: false }).decode(content);
  const indicators = checkMalwareSignatures(content);
  const extractedText = contentType.includes('html')
    ? rawHtml
        // `[^>]*` after the end-tag name: an end tag runs to the first `>`, so `</script >` and
        // `</script\t\n bar>` close the element and browsers honor both. A stricter pattern
        // leaves the element's contents in the extracted text (CodeQL js/bad-tag-filter).
        .replace(/<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)\b[^>]*>/giu, ' ')
        .replace(/<[^>]+>/gu, ' ')
        .replace(/\s+/gu, ' ')
        .trim()
    : rawHtml.replace(/\s+/gu, ' ').trim();
  return {
    safe: indicators.length === 0,
    indicators,
    extractedText: extractedText.slice(0, 100_000),
    rawHtml,
  };
}

export type SafeFetchedPage = {
  readonly html: string;
  readonly text: string;
  readonly finalUrl: string;
};

/**
 * Safely fetches `url` and returns its decoded text, or `undefined` if the
 * URL is rejected by policy, unreachable, not a 2xx, too large, wrong content type, or
 * trips a malware indicator. Never throws — every research-pipeline caller
 * treats "couldn't get this source" as a normal, expected outcome.
 */
export async function safeFetchText(
  url: string,
  options: { readonly allowedContentTypes?: readonly string[] } = {},
): Promise<{ readonly text: string; readonly finalUrl: string } | undefined> {
  const page = await safeFetchPage(url, options);
  return page ? { text: page.text, finalUrl: page.finalUrl } : undefined;
}

const JSON_CONTENT_TYPES = ['application/json', 'application/sparql-results+json'];

export type SafeFetchJsonResult =
  | { readonly ok: true; readonly value: unknown; readonly finalUrl: string }
  | { readonly ok: false; readonly reason: string };

/**
 * Same DNS-pinned path as `safeFetchText`, for a public JSON API rather than a web page.
 *
 * Separate from `safeFetchPage` because that one hands the body to Trafilatura, which exists to
 * pull prose out of a news page and has nothing to say about a SPARQL result set. This reads the
 * decoded bytes and parses them as JSON.
 *
 * `userAgent` is passed through to the transport. Wikimedia's user-agent policy asks a script to
 * name itself and give a contact address, and the shared default cannot carry one.
 *
 * Returns a reason instead of throwing, and the reason is the safe-fetch failure code
 * (`content_type_not_allowed`, `transport_failed`, `duration_exceeded`, a policy denial) so a
 * caller can tell "this host refused us" from "this host is not reachable at all".
 */
export async function safeFetchJson(
  url: string,
  options: {
    readonly userAgent?: string;
    readonly allowedContentTypes?: readonly string[];
    readonly maxDurationMs?: number;
  } = {},
): Promise<SafeFetchJsonResult> {
  const result: SafeFetchResult = await executeSafeFetch(
    url,
    { resolveHost, transport: performPinnedRequest, parser: parseTextOnly },
    {
      limits: {
        allowedContentTypes: options.allowedContentTypes ?? JSON_CONTENT_TYPES,
        ...(options.maxDurationMs === undefined ? {} : { maxDurationMs: options.maxDurationMs }),
      },
      ...(options.userAgent === undefined ? {} : { userAgent: options.userAgent }),
    },
  );
  if (!result.ok) return { ok: false, reason: result.reason };
  if (!result.parser.safe) return { ok: false, reason: 'malware_indicator' };
  const body = (result.parser as ParserWithRawHtml).rawHtml;
  try {
    return { ok: true, value: JSON.parse(body) as unknown, finalUrl: result.finalUrl };
  } catch {
    return { ok: false, reason: 'invalid_json' };
  }
}

/**
 * Head-of-line liveness check: does this host still answer over HTTPS with a 2xx?
 *
 * Used by the source register's drift check. Any content type is acceptable — the question is
 * whether the site is still there, not what it serves — so this reports the safe-fetch failure
 * reason rather than a body. `content_type_not_allowed` counts as reachable: the response came
 * back, we just did not want to read it.
 */
export async function safeFetchIsReachable(
  url: string,
  options: { readonly userAgent?: string; readonly maxDurationMs?: number } = {},
): Promise<{ readonly reachable: boolean; readonly reason?: string }> {
  const result: SafeFetchResult = await executeSafeFetch(
    url,
    { resolveHost, transport: performPinnedRequest, parser: parseTextOnly },
    {
      // The default 10s budget is a page-fetch budget. An institutional homepage that
      // redirects once and then takes eight seconds to render is alive, not drifted, and a
      // liveness check that says otherwise trains people to ignore it.
      limits: { maxDurationMs: options.maxDurationMs ?? 30_000 },
      ...(options.userAgent === undefined ? {} : { userAgent: options.userAgent }),
    },
  );
  if (result.ok) {
    const status = result.status ?? 200;
    return status >= 200 && status < 300
      ? { reachable: true }
      : { reachable: false, reason: `http_${status}` };
  }
  // The response came back; we simply declined to read it. That is still a live host.
  if (result.reason === 'content_type_not_allowed' || result.reason === 'response_too_large') {
    return { reachable: true };
  }
  return { reachable: false, reason: result.reason };
}

export type SafeFetchPageOptions = {
  readonly allowedContentTypes?: readonly string[];
  readonly maxDurationMs?: number;
  readonly maxResponseBytes?: number;
};

/** For a chosen source rather than a crawl: archives serve scanned PDFs, large and slowly. */
export const LEAD_PAGE_OPTIONS: SafeFetchPageOptions = {
  allowedContentTypes: ['text/html', 'application/xhtml+xml', 'application/pdf'],
  maxDurationMs: 45_000,
  maxResponseBytes: 15 * 1024 * 1024,
};

export type SafeFetchPageResult =
  | { readonly ok: true; readonly page: SafeFetchedPage }
  | { readonly ok: false; readonly reason: string };

/** A completed response is only a source when the server said so: an error page is text too. */
export function refusedStatus(status: number | undefined): string | undefined {
  return status !== undefined && (status < 200 || status > 299) ? `http_${status}` : undefined;
}

/** PDF text comes from the same extractor the nomination collector uses; HTML is unchanged. */
async function parsePage(content: Uint8Array, contentType: string): Promise<ParserWithRawHtml> {
  if (!contentType.includes('pdf')) return parseTextOnly(content, contentType);
  const indicators = checkMalwareSignatures(content);
  if (indicators.length > 0) return { safe: false, indicators, extractedText: '', rawHtml: '' };
  const { extractText, getDocumentProxy } = await import('unpdf');
  const { text } = await extractText(await getDocumentProxy(content), { mergePages: true });
  return { safe: true, indicators, extractedText: text.trim(), rawHtml: '' };
}

/** `safeFetchPage` with the reason kept, so a dead link, a refusal and an outage stay distinct. */
export async function safeFetchPageResult(
  url: string,
  options: SafeFetchPageOptions = {},
): Promise<SafeFetchPageResult> {
  const result: SafeFetchResult = await executeSafeFetch(
    url,
    { resolveHost, transport: performPinnedRequest, parser: parsePage },
    { limits: options },
  );
  if (!result.ok) return { ok: false, reason: result.reason };
  const refused = refusedStatus(result.status);
  if (refused !== undefined) return { ok: false, reason: refused };
  const parser = result.parser as ParserWithRawHtml;
  // parseContentInSandbox's regex strip is the malware-safety gate (kept as-is);
  // Trafilatura re-extraction on the SAME already-safety-checked HTML is a pure
  // quality upgrade (drops nav/boilerplate the regex can't distinguish from
  // content) — falls back to the regex text if the Python worker is unavailable.
  const trafilatura =
    parser.rawHtml === ''
      ? undefined
      : await extractWithTrafilatura(parser.rawHtml, result.finalUrl);
  return {
    ok: true,
    page: {
      html: parser.rawHtml,
      text: trafilatura?.text ?? parser.extractedText,
      finalUrl: result.finalUrl,
    },
  };
}

export type SafeFetchBytesResult =
  | {
      readonly ok: true;
      readonly bytes: Uint8Array;
      readonly contentType: string;
      readonly finalUrl: string;
    }
  | { readonly ok: false; readonly reason: string };

/**
 * DNS-pinned safe fetch for binary documents such as NRHP nomination PDFs.
 * Uses the same SSRF and malware-signature gates as `safeFetchPage`.
 */
export async function safeFetchBytes(
  url: string,
  options: {
    readonly allowedContentTypes: readonly string[];
    readonly maxBytes?: number;
    readonly maxDurationMs?: number;
    readonly userAgent?: string;
  },
): Promise<SafeFetchBytesResult> {
  let capturedBytes: Uint8Array | undefined;
  const result: SafeFetchResult = await executeSafeFetch(
    url,
    {
      resolveHost,
      transport: performPinnedRequest,
      parser: async (content) => {
        const indicators = checkMalwareSignatures(content);
        capturedBytes = content;
        return { safe: indicators.length === 0, indicators, extractedText: '' };
      },
    },
    {
      limits: {
        allowedContentTypes: options.allowedContentTypes,
        ...(options.maxBytes === undefined ? {} : { maxBytes: options.maxBytes }),
        ...(options.maxDurationMs === undefined ? {} : { maxDurationMs: options.maxDurationMs }),
      },
      ...(options.userAgent === undefined ? {} : { userAgent: options.userAgent }),
    },
  );
  if (!result.ok) return { ok: false, reason: result.reason };
  if (!result.parser.safe || !capturedBytes) return { ok: false, reason: 'malware_indicator' };
  return {
    ok: true,
    bytes: capturedBytes,
    contentType: result.contentType ?? '',
    finalUrl: result.finalUrl,
  };
}

/** Same as `safeFetchText` but also returns the raw HTML, for citation-link extraction. */
export async function safeFetchPage(
  url: string,
  options: SafeFetchPageOptions = {},
): Promise<SafeFetchedPage | undefined> {
  const result = await safeFetchPageResult(url, options);
  return result.ok ? result.page : undefined;
}
