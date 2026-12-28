/**
 * sitemap builder tests active release entities become canonical entity URLs.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  buildPublicSitemapEntries,
  serializeSitemapXml,
  SITEMAP_CACHE_CONTROL,
} from './sitemap-builders';
import { allDestinations, crawlableDestinations } from '../nav/destination-registry';

test('buildPublicSitemapEntries includes static core journeys', () => {
  const entries = buildPublicSitemapEntries({
    siteUrl: 'https://blackbook.example',
    releaseGeneratedAt: '2026-07-17T00:00:00.000Z',
  });
  const urls = entries.map((entry) => entry.url);
  // The Archive's list is the crawlable index; `/records` and `/history` redirect into it.
  assert.ok(urls.some((url) => url.endsWith('/archive')));
  assert.ok(urls.some((url) => url.endsWith('/stories')));
  assert.ok(urls.some((url) => url.endsWith('/corrections')));
  assert.ok(urls.some((url) => url.endsWith('/law')));
  assert.ok(urls.some((url) => url.endsWith('/books')));
});

test('the sitemap never advertises a URL that redirects', () => {
  const entries = buildPublicSitemapEntries({
    siteUrl: 'https://blackbook.example',
    releaseGeneratedAt: '2026-07-17T00:00:00.000Z',
  });
  const urls = entries.map((entry) => entry.url);
  // The 4a addresses redirect to `/archive` in phase 4b, and `/archive?view=map` redirects to
  // `/archive#map` (the same document), so none of them is listed.
  assert.ok(!urls.some((url) => url.includes('view=map')), '/archive?view=map redirects');
  for (const retired of ['/explore', '/records', '/collections', '/history']) {
    assert.ok(!urls.some((url) => url.endsWith(retired)), `${retired} redirects`);
  }
  assert.ok(urls.some((url) => url === 'https://blackbook.example/'));
});

test('the sitemap never lists the same URL twice', () => {
  // A public sitemap must contain one `<url>` element per canonical destination.
  const urls = buildPublicSitemapEntries({
    siteUrl: 'https://blackbook.example',
    releaseGeneratedAt: '2026-07-17T00:00:00.000Z',
    entities: [{ id: 'ent_a' }, { id: 'ent_b' }],
  }).map((entry) => entry.url);
  assert.deepEqual([...new Set(urls)].sort(), [...urls].sort());
});

test('published stories are listed at their own address, once each', () => {
  const entries = buildPublicSitemapEntries({
    siteUrl: 'https://blackbook.example',
    releaseGeneratedAt: '2026-07-17T00:00:00.000Z',
    stories: [
      { slug: 'the-count', publishedAt: '2026-08-01', updatedAt: '2026-09-02' },
      { slug: 'george-washington', publishedAt: '2026-08-07' },
      { slug: 'the-count', publishedAt: '2026-08-01' },
      { slug: '  ' },
      { slug: 'mosaic-credits', publishedAt: '2026-08-01' },
    ],
  });
  const staticUrls = new Set(
    buildPublicSitemapEntries({ siteUrl: 'https://blackbook.example' }).map((entry) => entry.url),
  );
  const storyEntries = entries.filter((entry) => !staticUrls.has(entry.url));
  assert.deepEqual(
    storyEntries.map((entry) => entry.url),
    [
      'https://blackbook.example/stories/the-count',
      'https://blackbook.example/stories/george-washington',
    ],
  );
  // The newest date the story carries is its lastmod; a story never edited falls back to its
  // publication date rather than to the release stamp.
  assert.equal(storyEntries[0]?.lastModified, '2026-09-02');
  assert.equal(storyEntries[1]?.lastModified, '2026-08-07');
  assert.match(serializeSitemapXml(storyEntries), /<lastmod>2026-09-02T00:00:00\.000Z<\/lastmod>/);
});

test('a story slug that is also a static route is listed once', () => {
  const urls = buildPublicSitemapEntries({
    siteUrl: 'https://blackbook.example',
    stories: [{ slug: 'mosaic-credits', publishedAt: '2026-08-01' }],
  }).map((entry) => entry.url);
  assert.equal(urls.filter((url) => url.endsWith('/stories/mosaic-credits')).length, 1);
});

/**
 * Every static route the App Router actually serves, read off disk.
 *
 * Route groups (a directory wrapped in parens, e.g. `app/(group)/page.tsx`) contribute no URL
 * segment, and dynamic segments are skipped because the sitemap builds those from the release
 * rather than from the registry.
 */
function renderedStaticRoutes(appDir: string): ReadonlySet<string> {
  const routes = new Set<string>();

  const walk = (dir: string, route: string): void => {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      if (item.isFile() && item.name === 'page.tsx') routes.add(route === '' ? '/' : route);
      if (!item.isDirectory()) continue;
      if (item.name.startsWith('_') || item.name.startsWith('[') || item.name === 'api') continue;
      const segment = item.name.startsWith('(') ? '' : `/${item.name}`;
      walk(join(dir, item.name), `${route}${segment}`);
    }
  };

  walk(appDir, '');
  return routes;
}

test('every path the sitemap advertises is a page that exists', () => {
  // The failure this catches is advertising a route the site does not serve — /story is in the
  // registry as a destination but does not render until SP-10, so it must not carry `crawl` yet.
  // Losing crawl budget to a 404 is the cheap half of the cost; the expensive half is a crawler
  // learning the sitemap is unreliable.
  const rendered = renderedStaticRoutes(join(import.meta.dirname, '../../app'));
  for (const destination of crawlableDestinations()) {
    assert.ok(
      rendered.has(destination.path.split('?')[0]!),
      `${destination.path} is in the sitemap but has no page.tsx`,
    );
  }
});

test('a destination is left out of the sitemap only on purpose', () => {
  // Absent `crawl` is a decision. /design-system is noindex. /terms used to sit on this list
  // alongside it: the destination was in the catalog for native (a real bundled screen at
  // `/terms` on the phone) with no web page behind it, and `crawl` would have advertised a route
  // that 404s. The web page exists now, so /terms came off the list and into the sitemap.
  // /story left this list by leaving the registry entirely when the route was deprecated.
  // /lives is now a public immersive room (crawl monthly). Only /design-system stays out.
  // `/archive#map` is the in-page Atlas hash on `/archive`, not a standalone sitemap URL.
  // Any further omission is an oversight until someone records why.
  const omitted = allDestinations()
    .filter((destination) => destination.crawl === undefined)
    .map((destination) => destination.path);
  assert.deepEqual(omitted.sort(), ['/archive#map', '/design-system']);
});

test('the sitemap is the registry, not a second list of the same routes', () => {
  const urls = buildPublicSitemapEntries({ siteUrl: 'https://blackbook.example' }).map(
    (entry) => entry.url,
  );
  const expected = crawlableDestinations().map((destination) =>
    new URL(destination.path, 'https://blackbook.example').toString(),
  );
  assert.deepEqual(urls, expected);
});

test('a noindexed route is never advertised in the sitemap', () => {
  const urls = buildPublicSitemapEntries({ siteUrl: 'https://blackbook.example' }).map(
    (entry) => entry.url,
  );
  for (const destination of allDestinations()) {
    if (destination.noIndex !== true) continue;
    assert.ok(
      !urls.includes(new URL(destination.path, 'https://blackbook.example').toString()),
      `${destination.path} asks not to be indexed and is in the sitemap anyway`,
    );
  }
});

test('buildPublicSitemapEntries prefers /place for standable records', () => {
  const entries = buildPublicSitemapEntries({
    siteUrl: 'https://blackbook.example',
    entities: [
      {
        id: 'ent_15th_st_church_001',
        displayName: 'Fifteenth Street Presbyterian Church',
        kind: 'institution',
        summary: 'A documented congregation in Washington, D.C.',
        updatedAt: '2026-07-01T00:00:00.000Z',
      },
      {
        id: 'ent_person_001',
        displayName: 'Example Person',
        kind: 'person',
        summary: 'A named person in the archive.',
      },
    ],
  });
  const place = entries.find((entry) =>
    entry.url.includes('/place/fifteenth-street-presbyterian-church'),
  );
  const person = entries.find((entry) => entry.url.includes('/entity/ent_person_001'));
  assert.ok(place);
  assert.ok(person);
  assert.equal(place?.changeFrequency, 'weekly');
  assert.equal(place?.priority, 0.8);
});

test('serializeSitemapXml is protocol XML and escapes loc', () => {
  const xml = serializeSitemapXml([
    {
      url: 'https://example.com/place/a&b',
      lastModified: '2026-09-01T00:00:00.000Z',
      changeFrequency: 'weekly',
      priority: 0.8,
    },
  ]);
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.match(xml, /xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9"/);
  assert.match(xml, /<loc>https:\/\/example.com\/place\/a&amp;b<\/loc>/);
  assert.match(xml, /<lastmod>2026-09-01T00:00:00.000Z<\/lastmod>/);
  assert.match(xml, /<changefreq>weekly<\/changefreq>/);
  assert.match(xml, /<priority>0.8<\/priority>/);
});

test('sitemap route is a CDN-cached handler over the thin search index', () => {
  const route = readFileSync(new URL('../../app/sitemap.xml/route.ts', import.meta.url), 'utf8');
  assert.match(route, /export const dynamic = 'force-dynamic'/);
  assert.match(route, /SITEMAP_CACHE_CONTROL/);
  assert.match(route, /getPublicSearchIndex/);
  assert.doesNotMatch(route, /getSharedPublicEntities|listPublicEntityViews/);
  assert.doesNotMatch(route, /\/topics\//);
  assert.doesNotMatch(route, /\/lives\/explorer|\/lives\/\[region\]/);
  assert.match(SITEMAP_CACHE_CONTROL, /\bpublic\b/);
  assert.match(SITEMAP_CACHE_CONTROL, /s-maxage=\d+/);
  assert.doesNotMatch(SITEMAP_CACHE_CONTROL, /no-store|private/);
});

test('an invention is advertised in its own family, never at a place address', () => {
  const entries = buildPublicSitemapEntries({
    siteUrl: 'https://blackbook.example',
    releaseGeneratedAt: '2026-07-17T00:00:00.000Z',
    entities: [
      {
        id: 'inv_latimer_carbon_process',
        displayName: 'Process of Manufacturing Carbons',
        kind: 'invention',
        summary: 'Latimer’s carbon-manufacturing process for incandescent lamp filaments.',
      },
      {
        id: 'ent_15th_st_church_001',
        displayName: 'Fifteenth Street Presbyterian Church',
        kind: 'place',
        summary: 'A congregation that stood through emancipation and after.',
      },
    ],
  });
  // A Set, not `urls.includes(...)`: array-includes is an exact match, but CodeQL's
  // incomplete-url-substring-sanitization rule cannot tell it from String.includes and reads it
  // as a substring test on a URL. `has` says exactly what the assertion means and is not
  // ambiguous to either reader.
  const urls = new Set(entries.map((entry) => entry.url));
  assert.ok(
    urls.has('https://blackbook.example/invention/process-of-manufacturing-carbons'),
    'the invention is crawlable in its own family',
  );
  assert.ok(
    ![...urls].some((url) => new URL(url).pathname.startsWith('/place/process-of-manufacturing')),
    'the sitemap must not advertise the place address, which now permanently redirects',
  );
  assert.ok(urls.has('https://blackbook.example/place/fifteenth-street-presbyterian-church'));
});

test('a collection story is listed at its canonical collection address, not under /stories', () => {
  const entries = buildPublicSitemapEntries({
    siteUrl: 'https://example.test',
    stories: [{ slug: 'abraham-lincoln', path: '/presidents/abraham-lincoln' }],
  });
  const urls = new Set(entries.map((entry) => entry.url));
  assert.ok(urls.has('https://example.test/presidents/abraham-lincoln'));
  assert.ok(!urls.has('https://example.test/stories/abraham-lincoln'));
});

test('figure pages are listed at their own address', () => {
  const urls = buildPublicSitemapEntries({
    siteUrl: 'https://blackbook.example',
    figures: ['/data/D-01', '/data/D-09'],
  }).map((entry) => entry.url);
  assert.ok(new Set(urls).has('https://blackbook.example/data/D-01'));
  assert.equal(urls.filter((url) => url.endsWith('/data/D-09')).length, 1);
});

test('extraPaths includes canonical book and law pages without duplicating static routes', () => {
  const urls = buildPublicSitemapEntries({
    siteUrl: 'https://blackbook.example',
    extraPaths: [
      '/books/stamped',
      '/law/civil-rights-act-1875',
      '/books/stamped',
      '/books',
      '/topics/civil-rights',
      '/lives/explorer',
      '/lives/deep-south',
      ' ',
    ],
  }).map((entry) => entry.url);
  assert.ok(new Set(urls).has('https://blackbook.example/books/stamped'));
  assert.ok(new Set(urls).has('https://blackbook.example/law/civil-rights-act-1875'));
  assert.equal(urls.filter((url) => url === 'https://blackbook.example/books/stamped').length, 1);
  assert.equal(urls.filter((url) => url === 'https://blackbook.example/books').length, 1);
  assert.ok(!urls.some((url) => url.includes('/topics/')));
  assert.ok(!urls.some((url) => url.includes('/lives/explorer')));
  assert.ok(!urls.some((url) => url.includes('/lives/deep-south')));
});
