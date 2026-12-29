/**
 * metadata builder tests protected fields must never reach previews.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import robots, {
  CRAWL_DISALLOWED_PRIVATE_PREFIXES,
  CRAWL_DISALLOWED_QUERY_SHAPES,
} from '../../app/robots';
import { isNoIndexPath } from '../nav/destination-registry';
import {
  buildEntityPageMetadata,
  buildPublicMetadataPreview,
  buildStaticPageMetadata,
} from './metadata-builders';
import { PROTECTED_METADATA_KEYS, stripProtectedFields } from './protected-fields';

test('stripProtectedFields removes confidence scores and coordinates', () => {
  const stripped = stripProtectedFields({
    displayName: 'Safe title',
    confidenceScore: 0.92,
    mapPin: { x: 12, y: 34 },
    summary: 'Public-safe summary',
  });
  assert.equal(stripped.displayName, 'Safe title');
  assert.equal(stripped.confidenceScore, undefined);
  assert.equal(stripped.mapPin, undefined);
});

test('buildEntityPageMetadata omits residential addresses and dispute notes from description', () => {
  const metadata = buildEntityPageMetadata({
    id: 'ent_test',
    displayName: 'Sample school',
    summary: '123 Main Street, Springfield — internal only',
    disputeNote: 'moderation note',
    confidenceScore: 0.88,
    sensitivity: { class: 'contextual', basisClaimIds: ['clm_hidden'] },
  });
  assert.equal(typeof metadata.description, 'string');
  assert.doesNotMatch(metadata.description as string, /123 Main Street/i);
  assert.doesNotMatch(metadata.description as string, /moderation/i);
  assert.doesNotMatch(metadata.description as string, /0\.88/);
});

test('buildPublicMetadataPreview sets canonical and openGraph without protected keys', () => {
  const preview = buildPublicMetadataPreview({
    title: 'Search',
    description: 'Keyword search over published records.',
    canonicalPath: '/search',
  });
  assert.equal(preview.title, 'Search');
  assert.equal(preview.openGraph?.url?.endsWith('/search'), true);
  for (const key of PROTECTED_METADATA_KEYS) {
    const serialized = JSON.stringify(preview);
    assert.doesNotMatch(serialized, new RegExp(`"${key}"`));
  }
});

test('buildStaticPageMetadata honors noIndex for non-public surfaces', () => {
  const metadata = buildStaticPageMetadata({
    path: '/admin',
    title: 'Admin',
    description: 'Restricted',
    noIndex: true,
  });
  // `follow` stays true (SP-19). Dropping a page from the index is not a reason to also throw
  // away where it points; the two instructions were conflated here before.
  assert.deepEqual(metadata.robots, { index: false, follow: true });
});

test('a route marked noIndex in the registry cannot ship an indexable head', () => {
  // /design-system passes no `noIndex` of its own — the registry is what decides, so the flag
  // cannot be lost by editing the page and forgetting to repeat it.
  const metadata = buildStaticPageMetadata({
    path: '/design-system',
    title: 'Design system',
    description: 'Component and token fixtures.',
  });
  assert.deepEqual(metadata.robots, { index: false, follow: true });
});

test('every static room emits an absolute self-canonical', () => {
  // A relative canonical is only resolved by Next when `metadataBase` is set, and it is not; it
  // would emit verbatim and tell a crawler nothing. Sixteen rooms shipped with no canonical at
  // all before SP-19, so every filter and tracking permutation of them was a separate URL.
  for (const path of ['/about', '/books', '/stories', '/law', '/memorial', '/rooms']) {
    const metadata = buildStaticPageMetadata({ path, title: 'Room', description: 'A room.' });
    const canonical = metadata.alternates?.canonical;
    assert.equal(typeof canonical, 'string');
    assert.match(String(canonical), /^https?:\/\/.+/);
    assert.ok(String(canonical).endsWith(path), `${path} does not self-canonicalise`);
  }
});

test('every static room routes its head through the builder', () => {
  // The builder is what makes a canonical absolute and reads the registry's noindex. A room that
  // exports a bare `metadata` object skips both silently — that is how sixteen rooms came to ship
  // without canonicals — so the adoption is asserted rather than left to review.
  //
  // Excluded: Explore and /records build `alternates` directly (one must carry no title, the
  // other's canonical carries a narrowing), /history and /search are redirect routes whose
  // metadata never reaches a reader, and /admin is a staff-gated console (`robots: noindex` in
  // its own layout) with no public canonical to build.
  const appDir = join(import.meta.dirname, '../../app');
  const exempt = new Set(['history', 'search', 'records', 'admin']);

  const walk = (dir: string): void => {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      if (item.isDirectory()) {
        // Dynamic segments are skipped: a `[slug]` route builds its canonical per record in
        // `generateMetadata`, and `/corrections/status/[receiptCode]` wants no canonical at all —
        // it carries an `X-Robots-Tag: noindex` from next.config.mjs instead, because a receipt
        // code is one person's private handle rather than a page worth listing.
        if (item.name.startsWith('_') || item.name.startsWith('[')) continue;
        if (!exempt.has(item.name)) walk(join(dir, item.name));
        continue;
      }
      if (item.name !== 'page.tsx') continue;
      // The front page (`app/(night)/page.tsx`) builds `alternates` directly — it must carry no
      // `title`, which `buildStaticPageMetadata` always sets — so it is excluded the same way
      // `/archive` is.
      if (dir === join(appDir, '(night)')) continue;
      const source = readFileSync(join(dir, item.name), 'utf8');
      if (!/^export const metadata/m.test(source)) continue; // generateMetadata builds its own
      assert.match(
        source,
        /buildStaticPageMetadata\(/,
        `${join(dir, item.name)} exports metadata without the builder, so it has no canonical`,
      );
    }
  };

  walk(appDir);
});

test('robots.txt adds no Disallow for the routes that carry a noindex', () => {
  // Disallow and noindex are opposite instructions: a Disallowed URL is never fetched, so its
  // noindex is never read and the URL can still be indexed from an inbound link alone. SP-19
  // ships the noindex ALONE for exactly this reason, and this is the standing guard.
  //
  // Since 2026-09-29 the general crawler is also kept off unbounded filter-combination URLs on
  // /archive (and its 4a addresses, /records and /explore) (crawl cost, repo-4wb0e). Those query URLs also say noindex for
  // crawlers that ignore wildcards, but none of them is a registry noindex route, so the guard
  // still holds: no Disallow the general crawler sees may reach a noindexed route.
  const rules = [robots().rules].flat();
  const wildcard = rules.find((rule) => rule?.userAgent === '*');
  assert.equal(wildcard?.allow, '/');
  const wildcardDisallows = [wildcard?.disallow ?? []].flat();
  assert.deepEqual(wildcardDisallows, [
    ...CRAWL_DISALLOWED_QUERY_SHAPES,
    ...CRAWL_DISALLOWED_PRIVATE_PREFIXES,
  ]);
  for (const pattern of CRAWL_DISALLOWED_QUERY_SHAPES) {
    assert.match(
      pattern,
      // Record families are here for their seeded addresses only (`/place/*?*seed=`).
      /^\/(archive|records|explore|data|books|law|stories|lives|lives\/explorer)\?|^\/data\/\*\?$|^\/(place|entity|invention)\/\*\?\*seed=$/,
      `${pattern} must be a query shape, not a route`,
    );
    const bare = pattern.slice(0, pattern.indexOf('?'));
    assert.equal(isNoIndexPath(bare), false, `${bare} is a noindex route; do not Disallow it`);
  }
  for (const pattern of wildcardDisallows) {
    for (const noindexed of ['/design-system', '/corrections/status/abc123']) {
      assert.ok(!noindexed.startsWith(pattern.split('*')[0]!), `${pattern} reaches ${noindexed}`);
    }
  }
  // Bare pages stay crawlable: a prefix Disallow on `/archive` would not match `/archive`.
  for (const bare of ['/archive', '/archive?view=map', '/archive?kind=school', '/archive?page=3']) {
    const blocked = wildcardDisallows.some((pattern) => {
      const [head, tail] = pattern.split('*') as [string, string | undefined];
      return (
        bare.startsWith(head) && (tail === undefined || bare.slice(head.length).includes(tail))
      );
    });
    assert.equal(blocked, false, `${bare} crawlability changed`);
  }
  // ...and the unbounded shapes are closed: any combination, any search, any narrowed map.
  for (const trap of [
    '/archive?kind=school&state=GA',
    '/archive?q=x',
    '/archive?view=map&state=GA',
  ]) {
    const blocked = wildcardDisallows.some((pattern) => {
      const [head, tail] = pattern.split('*') as [string, string | undefined];
      return (
        trap.startsWith(head) && (tail === undefined || trap.slice(head.length).includes(tail))
      );
    });
    assert.equal(blocked, true, `${trap} should be disallowed`);
  }

  const named = rules.filter((rule) => rule?.userAgent !== '*');
  for (const rule of named) {
    assert.equal(rule?.disallow, '/', 'named agents are either fully disallowed or not listed');
  }
});

test('a room description survives the protected-pattern filter', () => {
  // `sanitizePreviewText` silently swaps in a generic fallback when a string trips a protected
  // pattern — /moderation/i and the address shapes are easy to trip in prose about corrections.
  // A room whose description is silently replaced ships a wrong social preview and nothing warns.
  const description =
    'Challenge or correct a published BlackStory record through moderated review.';
  const metadata = buildStaticPageMetadata({
    path: '/corrections',
    title: 'Corrections',
    description,
  });
  assert.equal(metadata.description, description);
});

test('buildEntityPageMetadata and buildStaticPageMetadata fall back to brand OG art and emit twitter cards', () => {
  const staticMeta = buildStaticPageMetadata({
    path: '/presidents',
    title: 'Presidents',
    description: 'Presidential actions.',
  });
  assert.ok(
    Array.isArray(staticMeta.openGraph?.images) && staticMeta.openGraph.images.length === 1,
  );
  assert.equal((staticMeta.twitter as { card?: string } | undefined)?.card, 'summary_large_image');

  const fairUseMeta = buildEntityPageMetadata({
    id: 'ent_fair_use',
    displayName: 'Fair Use Photo Record',
    imageUrl: 'https://example.org/protected.jpg',
    imageRightsStatus: 'fair_use',
  });
  const fairUseImg = (fairUseMeta.openGraph?.images as { url: string }[])[0]?.url;
  assert.ok(fairUseImg?.includes('/brand/'));

  const pdMeta = buildEntityPageMetadata({
    id: 'ent_pd',
    displayName: 'Public Domain Photo Record',
    imageUrl: 'https://upload.wikimedia.org/pd.jpg',
    imageRightsStatus: 'public_domain',
  });
  const pdImg = (pdMeta.openGraph?.images as { url: string }[])[0]?.url;
  assert.equal(pdImg, 'https://upload.wikimedia.org/pd.jpg');
});
