/**
 * Guarantees over the redirect table as data, not as config source text.
 *
 * The load-bearing one is the chain test: a rule whose destination is itself the source of
 * another rule costs a reader two round trips and splits a crawler's link equity, and it is
 * invisible in review because each rule reads correctly on its own.
 *
 * Assertions use full URLs with params, because every real chain in this table was introduced by
 * a rule that looked right against a bare path.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { mapHistoryQueryToRecordsHref, decadeParamToEra } from './history-href';
import { legacyArchiveRedirect } from './archive-routing';
import { redirectsForNextConfig } from './next-config-redirects.mjs';
import { THEME_CHAPTER_SLUGS } from './theme-alias-table.mjs';
import { mapSearchQueryToRecordsHref } from '../search/search-href';
import { needsQueryNormalizationRedirect } from '../runtime-hardening/query-normalization';
import { EXHIBIT_MEDIA } from '../exhibit-media';
import { LEGACY_ALIASES, canonicalPathForLegacy } from '@repo/public-contracts/destinations';

const RULES = redirectsForNextConfig();

/** Strip Next's `:param` and `:path*` segments so a pattern can be compared to a literal path. */
function patternPrefix(source: string): string {
  const cut = source.indexOf('/:');
  return cut === -1 ? source : source.slice(0, cut);
}

/** The path part of a destination, without any query string or hash fragment. */
function destinationPath(destination: string): string {
  const [path] = destination.split(/[?#]/);
  return path ?? destination;
}

/** True when `path` is matched by `source`, treating `/:path*` as multi-segment and `/:param` as single-segment. */
function matches(source: string, path: string): boolean {
  if (source.endsWith('/:path*')) {
    const prefix = patternPrefix(source);
    return path === prefix || path.startsWith(`${prefix}/`);
  }
  if (source.includes('/:')) {
    const prefix = patternPrefix(source);
    if (!path.startsWith(`${prefix}/`)) return false;
    const rest = path.slice(prefix.length + 1);
    return rest.length > 0 && !rest.includes('/');
  }
  return source === path;
}

/** Walk the table the way Next does — first match wins — and follow until nothing matches. */
function resolve(path: string): { readonly final: string; readonly hops: number } {
  let current = path;
  let hops = 0;
  while (hops < 10) {
    const rule = RULES.find((entry) => matches(entry.source, current));
    if (!rule) break;
    hops += 1;
    current = destinationPath(rule.destination).replace(/\/:slug$/, `/${current.split('/').pop()}`);
  }
  return { final: current, hops };
}

test('no redirect destination is itself the source of another rule', () => {
  for (const rule of RULES) {
    const target = destinationPath(rule.destination);
    const chained = RULES.find((other) => other !== rule && matches(other.source, target));
    assert.equal(
      chained,
      undefined,
      `${rule.source} -> ${rule.destination} chains into ${chained?.source} -> ${chained?.destination}`,
    );
  }
});

test('every config redirect rule is permanent (308)', () => {
  for (const rule of RULES) {
    assert.equal(rule.permanent, true, `${rule.source} must be permanent (308)`);
  }
});

test('specific rules precede the catch-all for their family', () => {
  function indexOfSource(source: string): number {
    return RULES.findIndex((rule) => rule.source === source);
  }

  assert.ok(
    indexOfSource('/chapters/mosaic-credits') < indexOfSource('/chapters/:slug'),
    'the mosaic-credits rule must win over the /chapters slug rule',
  );
  assert.ok(
    indexOfSource('/topics/:slug') < indexOfSource('/topics/:path*'),
    'the /topics/:slug rule must win over the /topics catch-all',
  );
  assert.ok(
    indexOfSource('/lives/explorer') < indexOfSource('/lives/:region'),
    'the /lives/explorer rule must win over /lives/:region',
  );
  for (const themeId of Object.keys(THEME_CHAPTER_SLUGS)) {
    assert.ok(
      indexOfSource(`/themes/${themeId}`) < indexOfSource('/themes/:path*'),
      `the ${themeId} alias must win over the /themes catch-all`,
    );
    assert.ok(
      indexOfSource(`/themes/${themeId}/:path*`) < indexOfSource('/themes/:path*'),
      `the ${themeId} descendant alias must win over the /themes catch-all`,
    );
  }
});

test('theme aliases are generated from the chapter slug table, not retyped', () => {
  for (const [themeId, slug] of Object.entries(THEME_CHAPTER_SLUGS)) {
    const bare = RULES.find((rule) => rule.source === `/themes/${themeId}`);
    const nested = RULES.find((rule) => rule.source === `/themes/${themeId}/:path*`);
    assert.equal(bare?.destination, `/stories/${slug}`);
    assert.equal(nested?.destination, `/stories/${slug}`);
  }
});

test('every folded path reaches its surface in exactly one hop', () => {
  const oneHop = [
    ['/facts', '/archive'],
    ['/facts/anything', '/archive'],
    ['/facts/deeply/nested/path', '/archive'],
    ['/inventions', '/archive'],
    ['/library', '/archive'],
    ['/rooms', '/archive'],
    ['/articles', '/stories'],
    ['/articles/buying-a-home', '/stories/buying-a-home'],
    ['/chapters', '/stories'],
    ['/chapters/buying-a-home', '/stories/buying-a-home'],
    ['/chapters/mosaic-credits', '/stories/mosaic-credits'],
    ['/themes', '/stories'],
    ['/themes/redlining', '/stories/buying-a-home'],
    ['/themes/redlining/sources', '/stories/buying-a-home'],
    ['/themes/wealth_gap', '/stories/the-gap-that-never-closed'],
    ['/themes/unknown-theme', '/stories'],
    ['/topics', '/stories'],
    ['/topics/civil-rights', '/stories'],
    ['/topics/deep/nested', '/stories'],
    ['/exhibits', '/data'],
    ['/exhibits/great-migration', '/data'],
    ['/lives/explorer', '/lives'],
    ['/lives/deep-south', '/lives'],
    ['/myths', '/stories'],
    ['/myths/anything', '/stories'],
    ['/legal', '/law'],
    ['/map', '/'],
  ] as const;

  for (const [from, to] of oneHop) {
    const { final, hops } = resolve(from);
    assert.equal(final, to, `${from} should resolve to ${to}`);
    assert.equal(hops, 1, `${from} should take exactly one hop, took ${hops}`);
  }
});

test('/topics/:slug maps directly to /stories?tag=:slug without triggering query normalization', () => {
  const slugRule = RULES.find((entry) => entry.source === '/topics/:slug');
  assert.equal(slugRule?.destination, '/stories?tag=:slug');
  assert.equal(slugRule?.permanent, true);
  assert.equal(
    needsQueryNormalizationRedirect(new URL('/stories?tag=civil-rights', 'https://blackstory.app')),
    false,
  );
});

test('/exhibits redirects to /data#exhibits without capturing shipped static exhibit stills', () => {
  const bare = RULES.find((entry) => entry.source === '/exhibits');
  const slug = RULES.find((entry) => entry.source === '/exhibits/:slug');
  assert.equal(bare?.destination, '/data#exhibits');
  assert.equal(slug?.destination, '/data#exhibits');
  assert.equal(
    RULES.some((entry) => entry.source === '/exhibits/:path*'),
    false,
    '/exhibits/:path* would redirect static WebP stills under public/exhibits/',
  );
  for (const mediaPath of EXHIBIT_MEDIA) {
    assert.equal(
      RULES.some((rule) => matches(rule.source, mediaPath)),
      false,
      `${mediaPath} must serve static bytes instead of matching a redirect rule`,
    );
  }
});

test('/lives/explorer and /lives/:region permanently redirect to /lives#appendix in one hop', () => {
  const explorer = RULES.find((entry) => entry.source === '/lives/explorer');
  const region = RULES.find((entry) => entry.source === '/lives/:region');
  assert.equal(explorer?.destination, '/lives#appendix');
  assert.equal(region?.destination, '/lives#appendix');
  assert.equal(explorer?.permanent, true);
  assert.equal(region?.permanent, true);
  assert.equal(
    needsQueryNormalizationRedirect(new URL('/lives#appendix', 'https://blackstory.app')),
    false,
  );
});

test('/legal keeps its slug rather than dumping every statute on the index', () => {
  const rule = RULES.find((entry) => entry.source === '/legal/:path*');
  assert.equal(rule?.destination, '/law/:path*');
});

test('/locate has no config rule: the proxy sends it to the place finder in one hop', () => {
  // A config rule runs before the proxy, so one here would cost the reader a second hop
  // (archive-routing.test.ts holds `/locate` -> `/archive#map-find`).
  assert.equal(
    RULES.find((entry) => entry.source === '/locate'),
    undefined,
  );
  assert.equal(
    RULES.find((entry) => entry.source === '/inventions')?.destination,
    '/archive?kind=inventions',
  );
});

test('/map lands on the front page; /explore has no config rule, least of all a permanent one', () => {
  const map = RULES.find((entry) => entry.source === '/map');
  const explore = RULES.find((entry) => entry.source === '/explore');
  assert.ok(map, '/map must have a config rule');
  assert.equal(map?.destination, '/');
  assert.equal(map?.permanent, true);
  // Its temporary move to the Archive's full-screen map is the proxy's (archive-routing.test.ts).
  assert.equal(explore, undefined, '/explore must not 308 (Chrome RSC cache hazard)');
});

test('the /explore rule is the exact path, so /explore/api keeps answering', () => {
  // A `/explore/:path*` rule would swallow the map's own refine endpoint, whose entire
  // contract is its query string.
  for (const rule of RULES) {
    assert.ok(!rule.source.startsWith('/explore/'), `${rule.source} would capture /explore/api`);
  }
  assert.equal(
    RULES.some((rule) => matches(rule.source, '/explore/api')),
    false,
    '/explore/api must not match any redirect rule',
  );
});

test('the dev routes manifest never folds /explore into /', () => {
  const manifestPath = fileURLToPath(
    new URL('../../../../.next/dev/routes-manifest.json', import.meta.url),
  );
  if (!existsSync(manifestPath)) {
    return;
  }
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
    redirects?: readonly { source: string; destination: string }[];
  };
  const bad = manifest.redirects?.find(
    (rule) => rule.source === '/explore' && rule.destination === '/',
  );
  assert.equal(
    bad,
    undefined,
    'stale .next/dev/routes-manifest.json still redirects /explore → /; delete it and restart dev',
  );
});

test('/search reaches /records in one hop, with its params', () => {
  assert.equal(mapSearchQueryToRecordsHref({ q: 'tulsa' }), '/records?q=tulsa');
  assert.equal(
    mapSearchQueryToRecordsHref({ q: 'tulsa', kind: 'place', status: 'historic', era: '1920s' }),
    '/records?q=tulsa&kind=place&status=historic&era=1920s',
  );
  assert.equal(mapSearchQueryToRecordsHref({ topic: 'redlining' }), '/records?topic=redlining');
  // `all` is the no-constraint sentinel; carrying it through would render an active chip.
  assert.equal(mapSearchQueryToRecordsHref({ kind: 'all', status: 'all' }), '/records');
  // /search remaps history-only kind categories onto the five-family vocabulary.
  assert.equal(mapSearchQueryToRecordsHref({ kind: 'law' }), '/records?kind=sources');
  assert.equal(mapSearchQueryToRecordsHref({ kind: 'works' }), '/records?kind=sources');
  // /records pages with `?page=N`; an offset has no honest landing point on that contract.
  assert.equal(mapSearchQueryToRecordsHref({ q: 'a', offset: '20' }), '/records?q=a');
  assert.equal(mapSearchQueryToRecordsHref({ q: '  spaced  ' }), '/records?q=spaced');

  // The destination must not itself be a redirect source, or the "one hop" claim is false.
  const chained = RULES.find((rule) => matches(rule.source, '/records'));
  assert.equal(chained, undefined, '/records must not be a redirect source');
});

test('/history maps decade to era and reaches /records in one hop', () => {
  assert.equal(mapHistoryQueryToRecordsHref({ decade: '1930' }), '/records?era=1930s');
  assert.equal(mapHistoryQueryToRecordsHref({ decade: '1930s' }), '/records?era=1930s');
  assert.equal(
    mapHistoryQueryToRecordsHref({ decade: '1930', q: 'tulsa', kind: 'place' }),
    '/records?q=tulsa&kind=place&era=1930s',
  );
  assert.equal(mapHistoryQueryToRecordsHref({ kind: 'law' }), '/records?kind=sources');
  assert.equal(mapHistoryQueryToRecordsHref({ kind: 'works' }), '/records?kind=sources');
  assert.equal(mapHistoryQueryToRecordsHref({}), '/records');
  assert.equal(mapHistoryQueryToRecordsHref({ decade: 'all' }), '/records');
  // An explicit era is already in the destination vocabulary and outranks a derived one.
  assert.equal(
    mapHistoryQueryToRecordsHref({ decade: '1930', era: '1960s' }),
    '/records?era=1960s',
  );

  const chained = RULES.find((rule) => matches(rule.source, '/history'));
  assert.equal(chained, undefined, '/history must have no config rule — it transforms a value');
});

test('decadeParamToEra rejects anything that is not a decade boundary', () => {
  assert.equal(decadeParamToEra('1930'), '1930s');
  assert.equal(decadeParamToEra('1930s'), '1930s');
  assert.equal(decadeParamToEra('1937'), undefined);
  assert.equal(decadeParamToEra('19300'), undefined);
  assert.equal(decadeParamToEra('nineteen-thirties'), undefined);
  assert.equal(decadeParamToEra(''), undefined);
  assert.equal(decadeParamToEra(undefined), undefined);
});

/**
 * Browsers cache permanent redirects, including app-router requests with stable query values.
 * A redirect rule may therefore target only a path with no live page behind it.
 */
test('no rule redirects away from a route that still has a page', () => {
  const appDir = fileURLToPath(new URL('../../app/', import.meta.url));
  for (const rule of RULES) {
    // Only check literal route directories when the rule itself matches that bare path.
    // A child rule like `/lives/:region` redirects child segments without conflicting with `/lives/page.tsx`.
    const isWildcardOnly = rule.source.includes('/:');
    if (isWildcardOnly) {
      const literal = patternPrefix(rule.source);
      if (rule.source.endsWith('/:path*')) {
        // Check literal directory only if there is no live parent surface intentionally kept.
        const pageDir = literal === '/' ? appDir : `${appDir}${literal.slice(1)}/`;
        for (const page of ['page.tsx', 'page.ts', 'route.ts']) {
          assert.ok(
            !existsSync(`${pageDir}${page}`),
            `${rule.source} → ${rule.destination} redirects away from a live route (${literal}/${page})`,
          );
        }
      }
      continue;
    }
    const pageDir = rule.source === '/' ? appDir : `${appDir}${rule.source.slice(1)}/`;
    for (const page of ['page.tsx', 'page.ts', 'route.ts']) {
      assert.ok(
        !existsSync(`${pageDir}${page}`),
        `${rule.source} → ${rule.destination} redirects away from a live route (${rule.source}/${page}); a browser that follows a permanent redirect keeps it after the route returns`,
      );
    }
  }
});

const WEB_ARCHIVE_ADDRESS: Readonly<Record<string, string>> = {
  '/records': '/archive',
  '/explore': '/archive',
  '/collections': '/archive',
};

test('every legacy alias in the semantic catalog is honored by the redirect table or proxy', () => {
  // The catalog is the shared statement of what an old address means; the config redirect table
  // and `legacyArchiveRedirect` in `proxy.ts` are the web mechanisms that honor it in one 308 hop.
  for (const alias of LEGACY_ALIASES) {
    const { final, hops } = resolve(alias.from);
    if (hops === 0) {
      const proxyTarget = legacyArchiveRedirect(new URL(alias.from, 'https://blackstory.app'));
      if (proxyTarget !== null) {
        assert.equal(
          destinationPath(proxyTarget),
          alias.to,
          `${alias.from} proxy redirect should land on ${alias.to}`,
        );
        continue;
      }
      // `/how-it-works` and `/apparatus` inspect `?s=` to route into different rooms, so their
      // thin filesystem routes handle the permanent redirect.
      assert.ok(
        ['/how-it-works', '/apparatus'].includes(alias.from),
        `${alias.from} is a catalog alias with no config or proxy redirect rule`,
      );
      continue;
    }
    const to = WEB_ARCHIVE_ADDRESS[alias.to] ?? alias.to;
    assert.equal(final, to, `${alias.from} should resolve to ${to}`);
    assert.equal(hops, 1, `${alias.from} should take exactly one hop, took ${hops}`);
  }
});

test('no redirect destination is itself a legacy alias', () => {
  for (const rule of RULES) {
    const target = destinationPath(rule.destination).replace(/\/:[A-Za-z]+\*?$/, '');
    assert.equal(
      canonicalPathForLegacy(target),
      null,
      `${rule.source} lands on ${target}, which is itself a legacy address`,
    );
  }
});

test('the value-transform routes resolve to Archive in the semantic catalog', () => {
  assert.equal(canonicalPathForLegacy('/history'), '/archive');
  assert.equal(canonicalPathForLegacy('/search'), '/archive');
});

test('legacy search and history retain supported collection narrowing and bibliography order', () => {
  for (const href of [
    mapSearchQueryToRecordsHref({
      q: 'school',
      state: 'dc',
      evidence: 'b',
      sort: 'name',
      token: 'drop',
    }),
    mapHistoryQueryToRecordsHref({
      q: 'school',
      state: 'dc',
      evidence: 'b',
      sort: 'name',
      token: 'drop',
    }),
  ]) {
    const params = new URL(href, 'https://example.test').searchParams;
    assert.equal(params.get('q'), 'school');
    assert.equal(params.get('state'), 'DC');
    assert.equal(params.get('evidence'), 'B');
    assert.equal(params.get('sort'), 'name');
    assert.equal(params.has('token'), false);
  }
  assert.equal(
    mapSearchQueryToRecordsHref({ sort: 'invalid', evidence: 'invalid', state: 'invalid' }),
    '/records',
  );
});

test('legacy collection handoffs retain chronology and invalid range sentinels without widening', () => {
  const raw = {
    collection: 'story:the-count',
    periodStart: '1920',
    periodEnd: '1880',
    includeUndated: '1',
    layout: 'chronology',
    sort: 'name',
  };
  for (const href of [mapSearchQueryToRecordsHref(raw), mapHistoryQueryToRecordsHref(raw)]) {
    const params = new URL(href, 'https://example.test').searchParams;
    assert.equal(params.get('collection'), 'story:the-count');
    assert.equal(params.get('periodStart'), '1880');
    assert.equal(params.get('periodEnd'), '1920');
    assert.equal(params.get('includeUndated'), '1');
    assert.equal(params.get('layout'), 'chronology');
    assert.equal(params.get('sort'), 'name');
  }
  assert.match(
    mapSearchQueryToRecordsHref({ collection: 'bogus', periodStart: '1885' }),
    /collection=invalid/,
  );
  assert.match(mapHistoryQueryToRecordsHref({ periodStart: '1885' }), /periodStart=invalid/);
});
