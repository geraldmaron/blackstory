/**
 * CSP nonce pipeline: `proxy.ts` must issue a fresh per-request nonce, forward it to
 * the app as the `x-nonce` request header, and set a nonce-based `Content-Security-Policy` on
 * every response it returns — not only the narrower `isSecurityNormalizedPath` set.
 *
 * These exercise `proxy()` directly against a bare `NextRequest`, without a maintenance/admin
 * env configured, so requests take the ordinary pass-through path.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import {
  ATLAS_MEDIA,
  CABINET_MEDIA,
  EXHIBIT_MEDIA,
  HAYTI_CORRIDOR_MEDIA,
  LIVES_RELIEFS_MEDIA,
  METHODOLOGY_MEDIA,
  PRESIDENTS_RELIEF_MEDIA,
  TRAFFIC_SIGNAL_MEDIA,
} from './lib/exhibit-media';
import { INVENTION_MEDIA } from './lib/invention-exhibit-media';
import { NextRequest } from 'next/server';
import { isPublicDocumentCacheable, proxy, PUBLIC_DOCUMENT_CDN_CACHE_CONTROL } from './proxy';
import { CSP_NONCE_HEADER } from './lib/web-security/constants';

function requestFor(pathname: string): NextRequest {
  return new NextRequest(new URL(pathname, 'https://blackstory.app'));
}

test('a WebSocket upgrade request is refused before any page renders', async () => {
  for (const value of ['websocket', 'WebSocket']) {
    const request = new NextRequest(new URL('/lives', 'https://blackstory.app'), {
      headers: { connection: 'Upgrade', upgrade: value },
    });
    const response = await proxy(request);
    assert.equal(response.status, 400);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('x-middleware-next'), null, 'must not pass through');
  }
  assert.notEqual((await proxy(requestFor('/lives'))).status, 400);
});

test('proxy sets a nonce-based CSP with no unsafe-inline in script-src', async () => {
  const response = await proxy(requestFor('/'));
  const csp = response.headers.get('Content-Security-Policy');
  assert.ok(csp, 'proxy response must carry a Content-Security-Policy header');
  assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/);
  assert.match(csp, /script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
});

test('proxy issues a different nonce per request', async () => {
  const first = await proxy(requestFor('/'));
  const second = await proxy(requestFor('/'));
  const nonceOf = (response: Awaited<ReturnType<typeof proxy>>) =>
    response.headers.get('Content-Security-Policy')?.match(/'nonce-([^']+)'/)?.[1];
  const firstNonce = nonceOf(first);
  const secondNonce = nonceOf(second);
  assert.ok(firstNonce);
  assert.ok(secondNonce);
  assert.notEqual(firstNonce, secondNonce);
});

test('proxy carries CSP on a path outside the security-normalized allowlist too', async () => {
  // isSecurityNormalizedPath() does not match this path — coverage must not depend on it now
  // that the static next.config.mjs CSP header is gone.
  const response = await proxy(requestFor('/history'));
  const csp = response.headers.get('Content-Security-Policy');
  assert.ok(csp, 'a route outside the security-normalized allowlist must still get CSP');
  assert.match(csp, /nonce-/);
});

test('proxy forwards the nonce as a request header the app can read via next/headers', async () => {
  // Server Components that carry a manual <script> needing the nonce (the JSON-LD components,
  // stories/[slug]/page.tsx) read this back with `headers()`. app/layout.tsx itself does not —
  // it is on the shell resilience test's no-`await` list, so its one manual script is allowed by
  // a content hash instead (THEME_BOOTSTRAP_SCRIPT_SHA256 in csp.ts).
  const request = requestFor('/');
  const response = await proxy(request);
  // proxy.ts mutates the live NextRequest's headers in place before any branch runs.
  const forwarded = request.headers.get(CSP_NONCE_HEADER);
  assert.ok(forwarded);
  const csp = response.headers.get('Content-Security-Policy');
  assert.match(csp ?? '', new RegExp(`nonce-${forwarded}`));
});

test('proxy forwards the nonce-bearing CSP request header Next uses for framework scripts', async () => {
  const response = await proxy(requestFor('/admin/login'));
  const responseCsp = response.headers.get('Content-Security-Policy');
  const forwardedCsp = response.headers.get('x-middleware-request-content-security-policy');
  assert.ok(responseCsp);
  assert.equal(forwardedCsp, responseCsp);
  assert.match(
    response.headers.get('x-middleware-override-headers') ?? '',
    /content-security-policy/,
  );
});

test('ungated admin login preserves proxy request headers through the auth gate', async () => {
  const response = await proxy(requestFor('/admin/login'));
  const forwardedNonce = response.headers.get(`x-middleware-request-${CSP_NONCE_HEADER}`);
  assert.ok(forwardedNonce);
  assert.match(
    response.headers.get('Content-Security-Policy') ?? '',
    new RegExp(`nonce-${forwardedNonce}`),
  );
});

test('request CSP forwarding also reaches public routes without changing their route config', async () => {
  const response = await proxy(requestFor('/'));
  assert.equal(
    response.headers.get('x-middleware-request-content-security-policy'),
    response.headers.get('Content-Security-Policy'),
  );
});

/**
 * Public documents carry `Vercel-CDN-Cache-Control` so Vercel's edge can keep a request-rendered
 * page that Next itself stamps `no-store`. Endpoints, the staff console and correction receipts
 * must never carry it. RSC payloads do carry it: Next strips the `rsc` header before the proxy
 * runs, and the page's `Vary` keys the edge entry on it, so that is both unavoidable and safe.
 */
test('public documents get the Vercel CDN cache header', async () => {
  for (const pathname of [
    '/',
    '/entity/ent_x',
    '/place/archie-edwards',
    '/invention/carbon-process',
    '/stories/some-slug',
    '/about',
  ]) {
    const response = await proxy(requestFor(pathname));
    assert.equal(
      response.headers.get('Vercel-CDN-Cache-Control'),
      PUBLIC_DOCUMENT_CDN_CACHE_CONTROL,
      pathname,
    );
  }
});

test('endpoints and admin never get the CDN cache header', async () => {
  for (const pathname of [
    '/admin/login',
    '/atlas/catalog',
    '/search/api',
    '/sitemap.xml',
    '/api/request-integrity',
  ]) {
    const response = await proxy(requestFor(pathname));
    assert.equal(response.headers.get('Vercel-CDN-Cache-Control'), null, pathname);
  }
  const post = new NextRequest(new URL('/entity/ent_x', 'https://blackstory.app'), {
    method: 'POST',
  });
  assert.equal(isPublicDocumentCacheable(post), false, 'POST');
});

test('private story preview tokens and correction receipts never get public CDN caching and emit no-store across document, RSC, redirect, and error responses', async () => {
  for (const pathname of [
    '/stories/preview',
    '/stories/preview/fake-token-123',
    '/corrections/status/abc123',
  ]) {
    const request = requestFor(pathname);
    assert.equal(isPublicDocumentCacheable(request), false, pathname);
    const response = await proxy(request);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store', pathname);
    assert.equal(response.headers.get('Vercel-CDN-Cache-Control'), 'no-store', pathname);
  }

  // RSC navigation request
  const rscRequest = new NextRequest(
    new URL('/stories/preview/fake-token-123', 'https://blackstory.app'),
    { headers: { rsc: '1' } },
  );
  assert.equal(isPublicDocumentCacheable(rscRequest), false, 'preview RSC');
  const rscResponse = await proxy(rscRequest);
  assert.equal(rscResponse.headers.get('Cache-Control'), 'private, no-store', 'preview RSC');
  assert.equal(rscResponse.headers.get('Vercel-CDN-Cache-Control'), 'no-store', 'preview RSC');

  // Query-normalization redirect (308)
  const redirectResponse = await proxy(
    requestFor('/stories/preview/fake-token-123?utm_source=test'),
  );
  assert.equal(redirectResponse.status, 308);
  assert.equal(
    redirectResponse.headers.get('Cache-Control'),
    'private, no-store',
    'preview 308 redirect',
  );
  assert.equal(
    redirectResponse.headers.get('Vercel-CDN-Cache-Control'),
    'no-store',
    'preview 308 redirect',
  );

  // Proxy-level 4xx error responses (400 WebSocket upgrade & 413 oversized POST)
  const wsErrorResponse = await proxy(
    new NextRequest(new URL('/stories/preview/fake-token-123', 'https://blackstory.app'), {
      headers: { upgrade: 'websocket' },
    }),
  );
  assert.equal(wsErrorResponse.status, 400);
  assert.equal(wsErrorResponse.headers.get('Cache-Control'), 'private, no-store', 'preview 400');
  assert.equal(wsErrorResponse.headers.get('Vercel-CDN-Cache-Control'), 'no-store', 'preview 400');

  const oversizedResponse = await proxy(
    new NextRequest(new URL('/stories/preview/fake-token-123', 'https://blackstory.app'), {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': '99999999' },
    }),
  );
  assert.equal(oversizedResponse.status, 413);
  assert.equal(oversizedResponse.headers.get('Cache-Control'), 'private, no-store', 'preview 413');
  assert.equal(
    oversizedResponse.headers.get('Vercel-CDN-Cache-Control'),
    'no-store',
    'preview 413',
  );
});

test('a place page sets no cookie, so the edge can keep it', async () => {
  const response = await proxy(requestFor('/place/archie-edwards-alpha-tonsorial-palace'));
  assert.equal(response.headers.get('set-cookie'), null);
});

test('component fixtures and studio workbench require staff authentication and never receive public CDN caching', async () => {
  for (const path of [
    '/design-system',
    '/design-system/',
    '/design-system/fixture.png',
    '/_studio',
    '/_studio/',
    '/_studio/fixture.png',
  ]) {
    const response = await proxy(requestFor(path));
    assert.equal(response.status, 307);
    assert.match(new URL(response.headers.get('location')!).pathname, /^\/admin\/login\/?$/);
    assert.equal(response.headers.get('Vercel-CDN-Cache-Control'), null);
  }
});

test('retired Archive and lens addresses redirect permanently (308) in one hop', async () => {
  const cases: readonly (readonly [string, string])[] = [
    ['/records', 'https://blackstory.app/archive'],
    ['/records?kind=people&state=ga', 'https://blackstory.app/archive?kind=people&state=GA'],
    ['/explore', 'https://blackstory.app/archive#map'],
    ['/explore?state=GA', 'https://blackstory.app/archive?state=GA#map'],
    ['/search?q=tulsa', 'https://blackstory.app/archive?q=tulsa'],
    ['/history?decade=1930', 'https://blackstory.app/archive?era=1930s'],
    ['/collections', 'https://blackstory.app/archive'],
    ['/locate', 'https://blackstory.app/archive#map-find'],
    ['/story', 'https://blackstory.app/'],
    ['/archive?view=map', 'https://blackstory.app/archive#map'],
    ['/archive?lens=law&q=vote', 'https://blackstory.app/law?q=vote'],
    ['/archive?lens=inventions', 'https://blackstory.app/archive?kind=inventions'],
  ];

  for (const [path, expected] of cases) {
    const response = await proxy(requestFor(path));
    assert.equal(response.status, 308, `${path} must redirect permanently (308)`);
    assert.equal(response.headers.get('location'), expected, path);
  }
});

test('named collection documents never create shared negative cache entries', async () => {
  for (const path of ['/records?collection=story%3Athe-count', '/explore?collection=missing']) {
    const request = requestFor(path);
    assert.equal(isPublicDocumentCacheable(request), false);
    const response = await proxy(request);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('Vercel-CDN-Cache-Control'), 'no-store');
  }
});

for (const path of ['/entity/ent_test', '/place/test-place', '/invention/test-invention']) {
  test(`${path} normalizes collection values and never caches the redirect or arrival document`, async () => {
    const dirty = requestFor(`${path}?collection=arbitrary-a`);
    assert.equal(isPublicDocumentCacheable(dirty), false);
    const redirect = await proxy(dirty);
    assert.equal(redirect.status, 308);
    assert.equal(new URL(redirect.headers.get('location')!).search, '?collection=invalid');
    assert.equal(redirect.headers.get('Cache-Control'), 'no-store');
    assert.equal(redirect.headers.get('Vercel-CDN-Cache-Control'), 'no-store');
    for (const query of [
      'collection=invalid',
      'collection=story%3Athe-count',
      'collection=story%3Aunknown-slug',
      'q=school',
      'from=list&state=DC',
    ]) {
      const request = requestFor(`${path}?${query}`);
      assert.equal(isPublicDocumentCacheable(request), false);
      const response = await proxy(request);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('Cache-Control'), 'no-store');
      assert.equal(response.headers.get('Vercel-CDN-Cache-Control'), 'no-store');
    }
    const head = new NextRequest(new URL(`${path}?collection=invalid`, 'https://example.test'), {
      method: 'HEAD',
    });
    assert.equal((await proxy(head)).headers.get('Vercel-CDN-Cache-Control'), 'no-store');
    const bare = await proxy(requestFor(path));
    assert.equal(bare.headers.get('Vercel-CDN-Cache-Control'), PUBLIC_DOCUMENT_CDN_CACHE_CONTROL);
  });

  test(`${path} does not upgrade normalization redirects to shared caching`, async () => {
    const response = await proxy(requestFor(`${path}?utm_source=test`));
    assert.equal(response.status, 308);
    assert.equal(new URL(response.headers.get('location')!).search, '');
    assert.equal(response.headers.get('Vercel-CDN-Cache-Control'), 'no-store');
  });
}

test('/data strips combinatorial ?view= and junk params via 308 while keeping legacy ?s=lives', async () => {
  const viewTrap = await proxy(requestFor('/data?view=D-01:numbers,D-02:portrait'));
  assert.equal(viewTrap.status, 308);
  assert.equal(new URL(viewTrap.headers.get('location')!).pathname, '/data');
  assert.equal(new URL(viewTrap.headers.get('location')!).search, '');

  const junk = await proxy(requestFor('/data?x=1&utm_source=bot'));
  assert.equal(junk.status, 308);
  assert.equal(new URL(junk.headers.get('location')!).search, '');

  const legacyLives = await proxy(requestFor('/data?s=lives&area=deep-south'));
  assert.equal(legacyLives.status, 200);
});

test('/data/[figure], /presidents, and static pages strip junk query strings via 308', async () => {
  const figJunk = await proxy(requestFor('/data/D-01?view=bogus&utm_source=x'));
  assert.equal(figJunk.status, 308);
  assert.equal(new URL(figJunk.headers.get('location')!).search, '');

  const figPortrait = await proxy(requestFor('/data/D-01?view=portrait'));
  assert.equal(figPortrait.status, 200);

  for (const dirty of [
    '/presidents?utm_source=x',
    '/presidents/abraham-lincoln?ref=abc',
    '/sources?foo=bar',
    '/books/beloved?fbclid=123',
    '/memorial?x=1',
  ]) {
    const res = await proxy(requestFor(dirty));
    assert.equal(res.status, 308, dirty);
    assert.equal(new URL(res.headers.get('location')!).search, '', dirty);
  }
});

test('immutable exhibit URLs reflect the shipped bytes and only cache the known media', async () => {
  const shipped = new Set<string>();
  for (const folder of [
    ATLAS_MEDIA,
    CABINET_MEDIA,
    HAYTI_CORRIDOR_MEDIA,
    LIVES_RELIEFS_MEDIA,
    METHODOLOGY_MEDIA,
    PRESIDENTS_RELIEF_MEDIA,
    TRAFFIC_SIGNAL_MEDIA,
    ...Object.values(INVENTION_MEDIA).map(({ stills }) => stills),
  ]) {
    const dir = new URL('../public' + folder + '/', import.meta.url);
    const hash = createHash('sha256');
    for (const file of readdirSync(dir).sort()) {
      hash.update(file).update(readFileSync(new URL(file, dir)));
      const path = folder + '/' + file;
      shipped.add(path);
      assert.equal(isPublicDocumentCacheable(requestFor(path)), false);
      const res = await proxy(requestFor(path));
      assert.equal(res.headers.get('Cache-Control'), 'public, max-age=31536000, immutable');
      assert.equal(res.headers.get('Vercel-CDN-Cache-Control'), 'public, s-maxage=31536000');
    }
    const digest = hash.digest('hex').slice(0, 12);
    assert.ok(
      folder.endsWith('-' + digest),
      'Changed media needs a fresh path ending in -' + digest,
    );
  }
  assert.deepEqual(shipped, EXHIBIT_MEDIA);
});

test('exhibit media never turns unknown files, query variants or rejected requests into immutable responses', async () => {
  const path = ATLAS_MEDIA + '/dot.webp';
  const query = await proxy(requestFor(path + '?view=extra'));
  assert.equal(query.status, 308);
  assert.equal(query.headers.get('Cache-Control'), 'no-store');
  assert.equal(query.headers.get('Vercel-CDN-Cache-Control'), 'no-store');
  const url = requestFor(path).url;
  for (const request of [
    requestFor(ATLAS_MEDIA + '/missing.webp'),
    new NextRequest(url, { method: 'POST' }),
    new NextRequest(url, { headers: { upgrade: 'websocket' } }),
  ]) {
    const response = await proxy(request);
    assert.doesNotMatch(response.headers.get('Cache-Control') ?? '', /immutable/);
    assert.equal(response.headers.get('Vercel-CDN-Cache-Control'), null);
  }
});
