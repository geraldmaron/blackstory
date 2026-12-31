/**
 * Next.js config for the public web surface.
 * Static entity routes prefer CDN caching; middleware strips unknown query params.
 * Dev and production both build with Turbopack. The workspace packages use NodeNext `.js`
 * specifiers for `.ts` files, which Turbopack cannot map (vercel/next.js#82945), so
 * `scripts/turbopack-ts-specifier-loader.cjs` rewrites them in memory while compiling.
 *
 * Building locally: `.env.local` sets NODE_ENV=development, which makes `next build` fail while
 * prerendering `/_global-error`. Run builds with NODE_ENV unset.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { securityHeadersForNextConfig } from './src/lib/web-security/next-config-headers.mjs';
import { redirectsForNextConfig } from './src/lib/redirects/next-config-redirects.mjs';

const appDir = path.dirname(fileURLToPath(import.meta.url));
const monorepoRoot = path.join(appDir, '../..');

const globalSecurityHeaders = securityHeadersForNextConfig();

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Public images use <img> directly; disabling Next Image Optimization eliminates /_next/image
  // transformation compute and spend-cap abuse across all assets.
  images: {
    unoptimized: true,
  },
  // Isolate validation builds from the running local editor and its recovery state.
  distDir: process.env.APP_NEXT_DIST_DIR ?? '.next',
  // Allow local verification via 127.0.0.1 as well as localhost.
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  // Keep `next build` focused on emit; typecheck stays a separate CI gate.
  typescript: {
    ignoreBuildErrors: true,
  },
  transpilePackages: [
    // Keep the theme provider and subpath controls in one compiled React context graph.
    'baseui',
    '@repo/config',
    '@repo/domain',
    '@repo/schemas',
    '@repo/ui',
    '@repo/security',
    '@repo/observability',
  ],
  // Vercel serves the Next build directly — do not emit `output: 'standalone'`.
  // Constitution JSON is read at runtime via fs (not import); include it in serverless traces.
  outputFileTracingRoot: monorepoRoot,
  // Public exhibit files are served directly. Broad filesystem traces from data adapters
  // otherwise include even the Cabinet Bed film in unrelated server functions.
  outputFileTracingExcludes: {
    '**': ['./public/exhibits/**/*'],
  },
  outputFileTracingIncludes: {
    // Globs resolve relative to the app dir (apps/web), so monorepo files need ../../.
    '/*': ['./packages/schemas/constitution/**/*', '../../packages/schemas/constitution/**/*'],
    // Record maps name a county from this outline at render time (`record-place.ts`).
    '/entity/*': ['./public/geo/us-counties-20m.geojson'],
    '/stories/*': ['./public/geo/us-counties-20m.geojson'],
    '/place/*': ['./public/geo/us-counties-20m.geojson'],
    '/invention/*': ['./public/geo/us-counties-20m.geojson'],
    '/admin/stories/*': ['./public/geo/us-counties-20m.geojson'],
    // `/receipt-card` reads Outfit Regular and official lockup PNGs from disk at runtime.
    '/receipt-card': [
      '../../brand/fonts/Outfit-Regular.ttf',
      './public/brand/lockup-light.png',
      './public/brand/lockup-dark.png',
    ],
  },
  turbopack: {
    root: monorepoRoot,
    rules: {
      '*.{ts,tsx}': {
        condition: {
          all: [
            { not: 'foreign' },
            { path: /(^|\/)(packages\/[^/]+|apps\/web)\// },
            { content: /\.js["']/ },
          ],
        },
        loaders: [path.join(appDir, 'scripts/turbopack-ts-specifier-loader.cjs')],
      },
    },
    // Node builtins a client graph names but never calls resolve to an empty module instead of
    // failing the client bundle.
    resolveAlias: Object.fromEntries(
      ['child_process', 'crypto', 'dns', 'fs', 'http', 'https', 'net', 'path', 'tls', 'url'].map(
        (name) => [name, { browser: './scripts/empty-module.cjs' }],
      ),
    ),
  },
  experimental: {
    // Prefer cached static segments; avoid eager dynamic revalidation on public pages.
    staleTimes: {
      dynamic: 30,
      static: 300,
    },
  },
  async redirects() {
    return redirectsForNextConfig();
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: globalSecurityHeaders,
      },
      {
        // A receipt code is a private handle to one person's correction. The page is
        // unguessable rather than access-controlled, so the risk is not someone browsing to it
        // but a crawler that saw the URL in a referrer or a pasted link putting it in an index.
        //
        // `noindex` de-lists it; `follow` is kept because the page links back to /corrections.
        // Deliberately NOT paired with a robots.txt Disallow (SP-19, repo-92n2.19): a Disallowed
        // URL is never fetched, so this header would never be read, and the URL could still be
        // indexed from an inbound link with nothing but its own text. Blocking the fetch and
        // asking for removal are opposite instructions, and only one of them works here.
        //
        // Sent as a header rather than a `<meta>` tag, which covers the non-HTML responses the
        // path can return as well as the page itself.
        source: '/corrections/status/:receiptCode*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, follow' }],
      },
      {
        // Unpublished draft previews are token-gated and time-boxed: never index or follow.
        source: '/stories/preview/:token*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
      // Cache-Control here only reaches the CDN for routes that are NOT dynamically rendered.
      //
      // Measured on Vercel, 2026-08-09: a dynamically rendered route sends Next's own
      // `private, no-cache, no-store, max-age=0, must-revalidate`, and that wins over anything
      // declared here. `main` has carried the `/` rule below for weeks and production still
      // answered `/` with no-store and `x-vercel-cache: MISS` on every request. Note this does
      // NOT reproduce under `next start`, where the rule below does take effect: the precedence
      // differs between the local server and Vercel's routing layer, so a local check will tell
      // you these rules work when on Vercel they do not.
      //
      // Practical rule: making a route cacheable is a route-segment-config change (ISR), not a
      // header change. The header is what the CDN then honors.
      {
        // INERT. The root layout is `force-dynamic` for the nonce CSP, so every document is
        // request-rendered and answers `private, no-cache, no-store`; the `revalidate` export on
        // the entity page does nothing under it. What does cache an entity page is the
        // `Vercel-CDN-Cache-Control` the proxy attaches to public documents (see proxy.ts) and
        // the Cloudflare rule for the zone. Measured 2026-09-22: `cf-cache-status: BYPASS`.
        source: '/entity/:id',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=3600, stale-while-revalidate=86400',
          },
        ],
      },
      {
        // INERT for the same reason. `/` is edge-cached by Cloudflare's override-origin rule
        // (`cf-cache-status: HIT`), not by anything declared here.
        source: '/',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=300, stale-while-revalidate=3600',
          },
        ],
      },
      {
        source: '/history',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=60, stale-while-revalidate=300',
          },
        ],
      },
      {
        // INERT while `/explore` is force-dynamic (it reads searchParams). Facet query is
        // allowlisted; do not ignore query at Cloudflare or one state's Atlas is served to all.
        source: '/explore',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=60, stale-while-revalidate=300',
          },
        ],
      },
      {
        source: '/methodology',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=3600, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/submit',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=86400, stale-while-revalidate=604800',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
