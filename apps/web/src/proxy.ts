/**
 * Composes maintenance controls, query normalization, staff authentication and response
 * security headers. Next.js uses one proxy entry point. A fresh nonce is forwarded through
 * x-nonce and applied consistently to every response branch; the theme bootstrap uses its
 * explicit content hash.
 */

import { EXHIBIT_MEDIA } from './lib/exhibit-media';
import { adminFramingHeaders } from './lib/web-security/admin-framing';
import { type NextRequest, NextResponse } from 'next/server';
import { adminAuthGate } from './admin/admin-auth-gate';
import { handleMaintenance } from './lib/maintenance/maintenance-gate';
import { denyExpensiveAiCrawler } from './lib/traffic-class/edge-deny';
import { handleWebSecurity } from './lib/web-security/edge-security';
import { CSP_NONCE_HEADER } from './lib/web-security/constants';
import { buildGlobalSecurityHeaders } from './lib/web-security/security-headers';
import { surfaceClassFor } from './lib/nav/surface-classes';
import { archiveLensRedirect, legacyArchiveRedirect } from './lib/redirects/archive-routing';
import {
  isPublicRecordPath,
  normalizeQueryString,
} from './lib/runtime-hardening/query-normalization';

/** Base64 per-request nonce for CSP `script-src 'nonce-<value>'`. Edge-runtime safe: both
 * `crypto` (Web Crypto, global) and `Buffer` (Next's edge polyfill) are available here. */
function generateNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString('base64');
}

/**
 * Public documents are the same for every visitor, so Vercel's CDN may keep them. This is the
 * header that says so, sent from here because a request-rendered page cannot: Next stamps
 * `private, no-cache, no-store` on every dynamic render and that is what `Cache-Control` from
 * next.config.mjs loses to (measured 2026-08-09). `Vercel-CDN-Cache-Control` is consumed by
 * Vercel alone, outranks `Cache-Control` in its cache, and is never forwarded, so the browser
 * and Cloudflare still see the page's own policy.
 *
 * Nonce safety: the CDN stores header and body together, so a cached document carries the CSP
 * whose nonce is in its own script tags. The same argument already holds for `/` at Cloudflare.
 *
 * Five minutes fresh, one hour stale-while-revalidate: an in-place correction reaches readers
 * within about five minutes without any purge, and a burst never lines up behind one render.
 *
 * RSC payloads are cached too, on purpose. Next strips `rsc` and the router headers from the
 * request before this proxy runs (verified against the dev server: an `rsc: 1` request is not
 * distinguishable here), but the page's own `Vary: rsc, next-router-state-tree, ...` makes
 * Vercel key the entry on those request headers, so an RSC navigation and the HTML document
 * never share an entry and a navigation back to `/` is served from the edge instead of a
 * 2.5 MB render. Cloudflare cannot vary on headers on the Free plan, which is why its rules
 * exclude `rsc` requests; this layer does not need to.
 *
 * Whether Vercel honors this on a dynamic page whose `Cache-Control` says `no-store` is a
 * documented precedence, not yet an observed one: after deploy, the second request for an entity
 * page must answer `x-vercel-cache: HIT` (`repo-ogo3j.3`). If it does not, this header costs
 * nothing.
 */
export const PUBLIC_DOCUMENT_CDN_CACHE_CONTROL =
  'public, s-maxage=300, stale-while-revalidate=3600';

/**
 * A response the CDN may keep: a GET or HEAD for a rendered public surface (per the surface
 * registry, which already excludes endpoints and everything under `/admin`), and never a
 * correction receipt, whose URL is the only thing protecting it.
 */
function isPrivateStoryPreviewPath(pathname: string): boolean {
  return pathname === '/stories/preview' || pathname.startsWith('/stories/preview/');
}

export function isPublicDocumentCacheable(request: NextRequest): boolean {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  if (isUncacheableDiscoveryDocument(request)) return false;
  const pathname = request.nextUrl.pathname;
  if (pathname.startsWith('/exhibits/')) return false;
  if (pathname.startsWith('/corrections/status')) return false;
  if (isPrivateStoryPreviewPath(pathname)) return false;
  if (pathname === '/design-system' || pathname.startsWith('/design-system/')) return false;
  if (pathname === '/_studio' || pathname.startsWith('/_studio/')) return false;
  return surfaceClassFor(pathname) !== null;
}

/**
 * Named collections and record arrival context can have arbitrarily many valid values, even
 * after malformed values collapse through the shared codecs. Do not advertise those rendered
 * documents as shared-cache entries. Bare record documents and released data reads retain
 * their existing policy. An outer CDN configured to override origin headers must separately
 * bypass these request shapes; no-store alone is not an origin rate limit.
 */
function isUncacheableDiscoveryDocument(request: NextRequest): boolean {
  const { pathname, searchParams } = request.nextUrl;
  if (isPublicRecordPath(pathname)) {
    return normalizeQueryString(pathname, searchParams).length > 0;
  }
  return (
    (pathname === '/archive' || pathname === '/records' || pathname === '/explore') &&
    searchParams.getAll('collection').some((value) => value.trim().length > 0)
  );
}

function applyPublicDocumentCdnCache(request: NextRequest, response: NextResponse): NextResponse {
  // Private token-gated story previews and correction receipts must never enter any shared or
  // browser cache across any status class (200 document/RSC, 3xx redirect, or 4xx/5xx error).
  if (
    isPrivateStoryPreviewPath(request.nextUrl.pathname) ||
    request.nextUrl.pathname.startsWith('/corrections/status')
  ) {
    response.headers.set('Cache-Control', 'private, no-store');
    response.headers.set('Vercel-CDN-Cache-Control', 'no-store');
    return response;
  }
  // A maintenance 503 or a crawler 403 decided here is not a document. Vercel would not keep
  // either status anyway; this just keeps the header off responses that were never candidates.
  if (response.status >= 400) return response;
  const isUncacheableRedirect =
    response.status >= 300 &&
    response.status < 400 &&
    response.headers.get('Cache-Control') === 'no-store';
  if (isUncacheableRedirect || isUncacheableDiscoveryDocument(request)) {
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('Vercel-CDN-Cache-Control', 'no-store');
    return response;
  }
  // Only the checked, versioned files can be immutable. A maintenance response, redirect
  // or failed request must never acquire the asset lifetime.
  if (
    response.status === 200 &&
    (request.method === 'GET' || request.method === 'HEAD') &&
    !request.nextUrl.search &&
    EXHIBIT_MEDIA.has(request.nextUrl.pathname)
  ) {
    response.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    response.headers.set('Vercel-CDN-Cache-Control', 'public, s-maxage=31536000');
    return response;
  }
  if (!isPublicDocumentCacheable(request)) return response;
  response.headers.set('Vercel-CDN-Cache-Control', PUBLIC_DOCUMENT_CDN_CACHE_CONTROL);
  return response;
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  // Issued once per request, before any branch below, so every one of them — including early
  // returns (maintenance wall, AI-crawler deny, admin sign-in redirect) — can carry it forward.
  // Mutating the live `request.headers` (rather than a copy) means every downstream helper that
  // re-reads `request` for its own `NextResponse.next({ request })` — `adminAuthGate` already
  // does this for Supabase cookie refresh — picks the nonce up for free.
  const nonce = generateNonce();
  const authUrl =
    request.nextUrl.pathname === '/admin' || request.nextUrl.pathname.startsWith('/admin/')
      ? process.env.NEXT_PUBLIC_SUPABASE_URL
      : undefined;
  const securityHeaders = buildGlobalSecurityHeaders({ nonce, ...(authUrl ? { authUrl } : {}) });
  const contentSecurityPolicy = securityHeaders.find(
    ({ key }) => key === 'Content-Security-Policy',
  )?.value;
  if (!contentSecurityPolicy) {
    throw new Error('Global security headers must include Content-Security-Policy');
  }
  // Admin pages may frame same-origin documents; the studio's embedded preview may be framed.
  // Decided here so the request copy Next reads and the response header agree.
  const framing = adminFramingHeaders(request.nextUrl.pathname, contentSecurityPolicy);
  const policy = framing?.csp ?? contentSecurityPolicy;
  request.headers.set(CSP_NONCE_HEADER, nonce);
  // Next parses the request CSP before rendering and copies its nonce onto framework scripts.
  // x-nonce remains available to Server Components that render manual scripts.
  request.headers.set('Content-Security-Policy', policy);

  const response = await resolveProxyResponse(request);
  // Applied last and unconditionally so CSP (with this request's nonce) reaches every response
  // this proxy returns, not only the narrower `isSecurityNormalizedPath` set below. Any CSP a
  // branch already set (maintenance-gate.ts, edge-security.ts both call `applySecurityHeaders`
  // without a nonce) is overwritten here with the nonce-bearing value — `Headers.set` replaces,
  // it does not append.
  for (const { key, value } of securityHeaders) {
    response.headers.set(key, value);
  }
  // `/receipt-card` emits public, rights-safe typographic PNGs intended for link previews and
  // third-party embeds; preserve cross-origin resource loading instead of clamping to same-site.
  if (request.nextUrl.pathname === '/receipt-card') {
    response.headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
  }
  if (framing) {
    response.headers.set('Content-Security-Policy', policy);
    if (framing.frameOptions) response.headers.set('X-Frame-Options', framing.frameOptions);
  }
  return applyPublicDocumentCdnCache(request, response);
}

async function resolveProxyResponse(request: NextRequest): Promise<NextResponse> {
  // The site has no WebSocket endpoint. Vercel hands an upgrade request to the page function as a
  // socket, the streamed page never closes it, and the function runs to its 300-second limit
  // (two such timeouts from `/ws` probes on 2026-12-04). Answering here ends the request before
  // any render. Paths the matcher excludes (`/brand/`, static assets) are not covered.
  if (request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
    return new NextResponse(null, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }

  // First, always. A walled request must not reach a route, a React render, or `published` —
  // and that includes `/admin`: a maintenance window is not staff-exempt by default. Staff use
  // the same MAINTENANCE_BYPASS_TOKEN cookie redemption as anyone let through on purpose.
  const maintenanceResponse = handleMaintenance(request);
  if (maintenanceResponse !== null) {
    return maintenanceResponse;
  }

  const aiDeny = denyExpensiveAiCrawler(request);
  if (aiDeny !== null) {
    return aiDeny;
  }

  // `/admin` is a staff-gated console, not a public page: it gets the Supabase-session check
  // instead of query normalization, and returns here rather than falling through. `adminAuthGate` makes its own pass-through decision for `/admin/login` and
  // `/admin/api/**` (bearer-token auth) via `isAuthGatedPath`.
  if (
    request.nextUrl.pathname === '/admin' ||
    request.nextUrl.pathname.startsWith('/admin/') ||
    request.nextUrl.pathname === '/design-system' ||
    request.nextUrl.pathname.startsWith('/design-system/') ||
    request.nextUrl.pathname === '/_studio' ||
    request.nextUrl.pathname.startsWith('/_studio/')
  ) {
    return adminAuthGate(request);
  }

  // Retired Archive addresses and lens aliases answer one permanent (308) redirect to their
  // canonical address (archive-url-contract.md, 10.4). Kept `no-store` so query-bearing redirects
  // (such as named collections) never create shared negative CDN cache entries.
  const requested = new URL(request.nextUrl.href);
  const moved = legacyArchiveRedirect(requested) ?? archiveLensRedirect(requested);
  if (moved !== null) {
    const response = NextResponse.redirect(new URL(moved, requested), 308);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  }

  // Outside the security/normalization surface this is a bare pass-through, which is what these
  // paths got before the matcher was widened for maintenance mode. See `config` below.
  // `{ request }` (rather than a bare `NextResponse.next()`) forwards the nonce header set
  // above into the request the app renders from.
  return isSecurityNormalizedPath(request.nextUrl.pathname)
    ? handleWebSecurity(request)
    : NextResponse.next({ request });
}

/**
 * The real security/normalization surface: public HTML routes only.
 *
 * This predicate is the former `config.matcher` list, moved from build-time routing to a runtime
 * check. The matcher itself had to widen to everything so maintenance mode can answer any path
 * at the edge, and a matcher cannot be computed from `process.env` — Next requires it to be
 * statically analyzable. Rather than let the wider matcher quietly extend query normalization
 * over endpoints that must never see it, the old list is enforced here instead, unchanged.
 *
 * Endpoints must never appear here: an endpoint's contract *is* its query string, and
 * normalization 308s it away before the handler ever parses it. `/history/api` and `/submit/api`
 * were the two that had slipped in, both with an empty allowlist, so both were answering a
 * stripped request. Every other endpoint (`/explore/api`, `/search/api`, `/locate/api`, the
 * `/corrections/*` handlers) is already out and stays out.
 *
 * `/history` is out for exactly that reason: it renders nothing and exists only to map `decade`
 * onto `era` and resolve to `/records`. Matched, its parse→build normalization rewrote the
 * reader's own params first — a bare `decade=1930` failed the `\d{4}s` parse and was dropped
 * outright — so the fold cost two hops and lost the decade on the way. `/search` stays matched:
 * it carries a free-text `q` that has to be sanitised before it is echoed anywhere.
 *
 * `/explore` is the Explore instrument (not a redirect to `/`). It keeps its facet allowlist.
 * `/records` was unmatched until 2026-09-29, so any query rendered afresh at the origin; crawlers
 * made it the largest source of Cloudflare misses. It now canonicalizes through records-query.ts.
 * `/` is the Door and has an empty allowlist, so leftover Explore params 308 away instead of
 * fragmenting the Cloudflare HTML cache. `/atlas/catalog` accepts only the finite `v=3`/`v=4`
 * cache version; `/sitemap.xml` takes no query. Cache-busting `?x=` drops on both.
 * Search/refine/geocode APIs stay out so their
 * contracts are not stripped.
 */
const SECURITY_NORMALIZED_EXACT = new Set([
  '/',
  '/search',
  '/archive',
  '/explore',
  '/records',
  '/atlas/catalog',
  '/atlas/lights',
  '/atlas/photos',
  '/door/photos',
  '/sitemap.xml',
  '/robots.txt',
  '/ai.txt',
  '/.well-known/mcp.json',
  '/errata/feed.json',
  '/errata/feed.xml',
  '/data',
  '/books',
  '/lives',
  '/lives/explorer',
  '/presidents',
  '/sources',
  '/law',
  '/legal',
  '/errata',
  '/about',
  '/methodology',
  '/stories',
  '/faq',
  '/privacy',
  '/terms',
  '/support',
  '/near',
  '/memorial',
  '/corrections',
  '/submit',
]);

/** Prefix forms of the `:path*` segments in the original matcher. */
const SECURITY_NORMALIZED_PREFIXES = [
  '/exhibits/',
  '/place/',
  '/invention/',
  '/entity/',
  '/data/',
  '/books/',
  '/presidents/',
  '/law/',
  '/legal/',
  '/errata/',
  '/stories/',
] as const;

export function isSecurityNormalizedPath(pathname: string): boolean {
  if (SECURITY_NORMALIZED_EXACT.has(pathname)) {
    return true;
  }
  return SECURITY_NORMALIZED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

/**
 * Everything except build output and brand art.
 *
 * Wide because maintenance mode has to be able to answer *any* path — including `/robots.txt`
 * and `/sitemap.xml`, whose site-wide 503 is the signal that tells crawlers to back off instead
 * of reindexing the archive as a maintenance notice. The exclusions mirror
 * `ALWAYS_ALLOWED_PREFIXES` in `maintenance-policy.ts`: static build output and `/brand` stay
 * reachable so a bypassed operator gets a working site and the maintenance page can render its
 * lockup.
 *
 * With the wall down, the extra paths this now matches cost one `NextResponse.next()` each; on
 * Vercel they were already counted as edge requests before the proxy ran.
 */
export const config = {
  matcher: ['/((?!_next/static|_next/image|brand/|favicon.ico).*)'],
};
