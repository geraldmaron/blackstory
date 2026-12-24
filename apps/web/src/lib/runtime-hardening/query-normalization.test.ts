/**
 * Unit tests for query normalization and cache key helpers.
 *
 * Includes the two-way allowlist drift guard: `EXPLORE_PAGE_PARAM_ALLOWLIST` is generated from
 * the URL parser's key set, and these tests fail if the parser reads a key the allowlist lacks,
 * or if the serializer writes one.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  EXPLORE_VIEWPORT_POLICY_DROPPED_KEYS,
  parseExploreSearchParams,
  type RawExploreSearchParams,
} from '../map-experience/url-state';
import { buildEntityCacheKey, buildPublicPageCacheKey, buildSearchCacheKey } from './cache-keys';
import { storiesHref } from '../../app/stories/stories-index';
import { EXPLORE_PAGE_PARAM_ALLOWLIST, STORIES_PAGE_PARAM_ALLOWLIST } from './constants';
import {
  buildNormalizedUrl,
  getAllowedQueryParamsForPath,
  needsQueryNormalizationRedirect,
  normalizeQueryString,
  normalizeSearchParamsRecord,
} from './query-normalization';

const URL_STATE_SOURCE = new URL('../map-experience/url-state.ts', import.meta.url);

/** Every query key `parseExploreSearchParams` actually touches, recorded through a Proxy. */
function keysReadByExploreParser(): readonly string[] {
  const read = new Set<string>();
  const probe = new Proxy(
    {},
    {
      get(_target, key) {
        if (typeof key === 'string') read.add(key);
        return undefined;
      },
    },
  ) as RawExploreSearchParams;
  parseExploreSearchParams(probe);
  return [...read].sort();
}

/** Every literal key `buildExploreSearchParams` can write, read from the serializer's own body. */
function keysWrittenByExploreBuilder(): readonly string[] {
  const source = readFileSync(URL_STATE_SOURCE, 'utf8');
  const start = source.indexOf('export function buildExploreSearchParams');
  assert.ok(start > 0, 'buildExploreSearchParams not found in url-state.ts');
  const end = source.indexOf('\nexport ', start + 1);
  const body = source.slice(start, end === -1 ? undefined : end);
  const written = new Set<string>();
  for (const match of body.matchAll(/params\.set\(\s*'([^']+)'/g)) {
    written.add(match[1]!);
  }
  return [...written].sort();
}

test('normalizeQueryString keeps only allowlisted /search params', () => {
  const qs = normalizeQueryString('/search', {
    q: ' school ',
    kind: 'place',
    era: 'all',
    topic: 'education',
    utm_source: 'newsletter',
    fbclid: 'abc',
  });
  assert.equal(qs, 'era=all&kind=place&q=school&topic=education');
});

test('normalizeQueryString strips tracking params on entity routes', () => {
  assert.equal(
    normalizeQueryString('/entity/ent_15th_st_church_001', { utm_campaign: 'x', ref: 'y' }),
    '',
  );
});

test('random query params do not change entity cache keys', () => {
  const key = buildPublicPageCacheKey('/entity/ent_15th_st_church_001', { utm_source: 'x' });
  assert.equal(key, '/entity/ent_15th_st_church_001');
});

test('search cache keys ignore tracking params', () => {
  const withTracking = buildSearchCacheKey({ q: 'school', utm_medium: 'email' });
  const clean = buildSearchCacheKey({ q: 'school' });
  assert.equal(withTracking, clean);
  assert.equal(withTracking, '/search?q=school');
});

test('buildEntityCacheKey is stable', () => {
  assert.equal(buildEntityCacheKey('ent_dunbar_school_001'), '/entity/ent_dunbar_school_001');
});

test('needsQueryNormalizationRedirect detects tracking params', () => {
  const dirty = new URL('https://example.com/search?q=school&utm_source=x');
  const clean = new URL('https://example.com/search?q=school');
  assert.equal(needsQueryNormalizationRedirect(dirty), true);
  assert.equal(needsQueryNormalizationRedirect(clean), false);
});

test('buildNormalizedUrl issues canonical /search URLs', () => {
  const normalized = buildNormalizedUrl(
    new URL('https://example.com/search?utm_source=x&q=school&kind=place'),
  );
  assert.equal(normalized.pathname, '/search');
  assert.equal(normalized.search, '?kind=place&q=school');
});

test('needsQueryNormalizationRedirect is idempotent for canonical /search URLs', () => {
  const canonical = new URL('https://example.com/search?kind=place&q=school');
  assert.equal(needsQueryNormalizationRedirect(canonical), false);

  // Reorder-only URLs must not redirect (Vercel/Next can emit a self-Location 308 loop).
  const reordered = new URL('https://example.com/search?q=school&kind=place');
  assert.equal(needsQueryNormalizationRedirect(reordered), false);
  assert.equal(
    buildNormalizedUrl(reordered).pathname + buildNormalizedUrl(reordered).search,
    '/search?kind=place&q=school',
  );
});

test('needsQueryNormalizationRedirect ignores multi-param sort order', () => {
  const canonical = new URL('https://example.com/search?q=test&sort=relevance');
  assert.equal(needsQueryNormalizationRedirect(canonical), false);

  const reordered = new URL('https://example.com/search?sort=relevance&q=test');
  assert.equal(needsQueryNormalizationRedirect(reordered), false);
  assert.equal(buildNormalizedUrl(reordered).search, '?q=test&sort=relevance');
});

test('search form query order does not redirect (prod ERR_TOO_MANY_REDIRECTS regression)', () => {
  // HTML form field order is q → kind → status → era; alphabetical would be era/kind/q/status.
  const formSubmit = new URL('https://blackstory.app/search?q=Obama&kind=all&status=all&era=all');
  assert.equal(needsQueryNormalizationRedirect(formSubmit), false);
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://blackstory.app/search?q=Obama&kind=place')),
    false,
  );
});

test('needsQueryNormalizationRedirect strips trailing slash before comparing', () => {
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://example.com/search/?q=school')),
    true,
  );
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://example.com/search?q=school')),
    false,
  );
});

test('normalizeQueryString keeps page offset on /search', () => {
  const qs = normalizeQueryString('/search', { q: 'school', offset: '20' });
  assert.equal(qs, 'offset=20&q=school');
});

test('normalizeSearchParamsRecord returns trimmed filter bag', () => {
  assert.deepEqual(
    normalizeSearchParamsRecord('/search', { q: '  dc  ', kind: 'place', junk: '1' }),
    { q: 'dc', kind: 'place' },
  );
});

test('normalizeQueryString keeps allowlisted /explore map params', () => {
  const qs = normalizeQueryString('/explore', {
    era: '1970s',
    kind: 'school',
    selected: 'ent_dunbar_school_001',
    layerMode: 'presence',
    state: 'DC',
    group: '1',
    lines: '1',
    decade: '1970s',
    edge: 'rel_landmark_occurred_at_school',
    utm_source: 'x',
    junk: '1',
  });
  // The opt-in density layer survives; the retired `group` opt-out is dropped.
  assert.equal(
    qs,
    'era=1970s&kind=school&selected=ent_dunbar_school_001&state=DC&layerMode=presence&lines=1&decade=1970s&edge=rel_landmark_occurred_at_school',
  );
});

test('normalizeQueryString keeps the filter params the earlier hand-written allowlist missed', () => {
  // tone, status, radius and near are read by the parser and were being stripped at the edge.
  assert.equal(
    normalizeQueryString('/explore', {
      tone: 'resistance',
      status: 'historic',
      radius: '10mi',
      near: 'Palm Beach County, Florida',
    }),
    'tone=resistance&status=historic&radius=10mi&near=Palm+Beach+County%2C+Florida',
  );
});

test('viewport policy: lat/lng/zoom never survive normalization on the map surface', () => {
  assert.equal(
    normalizeQueryString('/explore', {
      lat: '38.9072',
      lng: '-77.0369',
      zoom: '11.5',
      state: 'dc',
    }),
    'state=DC',
  );
  assert.equal(
    normalizeQueryString('/', { lat: '38.9072', lng: '-77.0369', zoom: '11.5', state: 'dc' }),
    '',
  );
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://example.com/explore?lat=38.9&lng=-77&zoom=6')),
    true,
  );
  assert.equal(
    buildNormalizedUrl(new URL('https://example.com/explore?lat=38.9&lng=-77&zoom=6')).search,
    '',
  );
});

test('panel chrome is not shareable state: panels= and hidePanels= normalize away', () => {
  assert.equal(normalizeQueryString('/explore', { panels: 'filters,results,key' }), '');
  assert.equal(normalizeQueryString('/explore', { hidePanels: 'results' }), '');
  assert.equal(normalizeQueryString('/explore', { panels: 'filters', state: 'dc' }), 'state=DC');
});

test('`/` is the Door: Explore query 308s away so it cannot bust the HTML cache', () => {
  const bag = {
    era: '1970s',
    kind: 'school',
    tone: 'resistance',
    theme: 'education',
    status: 'historic',
    confidence: 'high',
    selected: 'ent_dunbar_school_001',
    state: 'dc',
    layerMode: 'off',
    group: 'true',
    lines: '1',
    decade: '1970s',
    edge: 'rel_landmark_occurred_at_school',
    radius: '10mi',
    near: 'Washington, DC',
    utm_source: 'x',
    junk: '1',
  };
  const exploreQs = normalizeQueryString('/explore', bag);
  assert.notEqual(exploreQs, '');
  assert.equal(normalizeQueryString('/', bag), '');

  assert.equal(normalizeQueryString('/explore', { state: 'va', group: 'true' }), 'state=VA');
  assert.equal(normalizeQueryString('/', { state: 'va', group: 'true' }), '');
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://example.com/explore?state=VA')),
    false,
  );
  assert.equal(needsQueryNormalizationRedirect(new URL('https://example.com/?state=VA')), true);
  assert.equal(buildNormalizedUrl(new URL('https://example.com/?state=VA')).pathname, '/');
  assert.equal(buildNormalizedUrl(new URL('https://example.com/?state=VA')).search, '');
});

test('drift: the map-surface allowlist covers every key the URL parser reads', () => {
  const readByParser = keysReadByExploreParser();
  const allowed = new Set<string>(EXPLORE_PAGE_PARAM_ALLOWLIST);
  const droppedByPolicy = new Set<string>(EXPLORE_VIEWPORT_POLICY_DROPPED_KEYS);

  assert.ok(readByParser.length > 0);

  // A key the parser reads but the allowlist lacks is stripped by the edge before the page runs.
  assert.deepEqual(
    readByParser.filter((key) => !allowed.has(key) && !droppedByPolicy.has(key)),
    [],
  );

  // ...and nothing is allowlisted that the parser cannot read, except `view`: the page reads it
  // to choose the map view, and the builder writes it; the map's own parser never needs it.
  assert.deepEqual([...allowed].filter((key) => !readByParser.includes(key)).sort(), ['view']);

  // The viewport-policy exclusion is a decision about keys the parser genuinely reads, not a
  // leftover (`docs/decisions-carryover.md`, "Persistent map canvas": viewport policy).
  for (const key of droppedByPolicy) {
    assert.ok(readByParser.includes(key), `${key} is dropped by policy but never parsed`);
  }
});

test('drift: buildExploreSearchParams writes no key the allowlist lacks', () => {
  const written = keysWrittenByExploreBuilder();
  const allowed = new Set<string>(EXPLORE_PAGE_PARAM_ALLOWLIST);
  const droppedByPolicy = new Set<string>(EXPLORE_VIEWPORT_POLICY_DROPPED_KEYS);

  assert.ok(written.length > 0);
  assert.deepEqual(
    written.filter((key) => !allowed.has(key) && !droppedByPolicy.has(key)),
    [],
  );
  assert.ok(!written.includes('panels'), 'panel chrome must not be serialized into a shared URL');
});

test("normalizeQueryString survives /explore?find=place, PlaceFinder's deep-link contract", () => {
  // The exact regression this bead's redirect (`/locate` -> `/explore?find=place`,
  // `next-config-redirects.mjs`) depends on: without `find` in `EXPLORE_URL_PARAM_KEYS`, the edge
  // 308s a second time to strip it before `PlaceFinder` ever sees the query string.
  assert.equal(normalizeQueryString('/explore', { find: 'place' }), 'find=place');
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://example.com/explore?find=place')),
    false,
  );
});

test('normalizeQueryString preserves /explore?state= revisit links', () => {
  assert.equal(normalizeQueryString('/explore', { state: 'dc' }), 'state=DC');
  assert.equal(normalizeQueryString('/', { state: 'dc' }), '');
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://example.com/explore?state=DC')),
    false,
  );
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://example.com/explore?state=DC&utm_source=x')),
    true,
  );
});

test('normalizeQueryString canonicalizes explore layerMode', () => {
  // No area shading is the default; the legacy density flag maps onto the opt-in layer.
  assert.equal(normalizeQueryString('/explore', { density: 'true' }), 'layerMode=presence');
  assert.equal(normalizeQueryString('/explore', { density: 'false' }), '');
  assert.equal(
    normalizeQueryString('/explore', { layerMode: 'blackShare', popGeo: 'state' }),
    'layerMode=blackShare&popGeo=state',
  );
});

test('/history carries no browse allowlist, because normalizing it would break the redirect', () => {
  // /history maps an incoming `decade` onto `era` and redirects to /records, so its params are
  // cargo for one hop rather than filters on a rendered page.
  //
  // Normalization must never touch them: stripping `decade` would land a five-year-old bookmark
  // on an unfiltered index quietly, which is worse than failing. The route is out of the
  // middleware matcher (asserted below) and this keeps the allowlist empty so that adding it back
  // cannot silently start rewriting a redirect's input.
  const qs = normalizeQueryString('/history', {
    decade: '1970s',
    kind: 'event',
    fbclid: 'abc',
  });
  assert.equal(qs, '');
});

test('normalizeQueryString strips atlas=1 on `/` so it cannot hide a second door', () => {
  assert.equal(normalizeQueryString('/', { atlas: '1' }), '');
  assert.equal(normalizeQueryString('/', { atlas: 'true', state: 'dc' }), '');
  assert.equal(needsQueryNormalizationRedirect(new URL('https://example.com/?atlas=1')), true);
});

test('normalizeQueryString does not keep a named stand on `/`', () => {
  assert.equal(
    normalizeQueryString('/', { at: 'fifteenth-street-presbyterian-church', atlas: '1' }),
    '',
  );
});

test('buildNormalizedUrl issues canonical Explore URLs on /explore', () => {
  const normalized = buildNormalizedUrl(
    new URL('https://example.com/explore?utm_source=x&state=va&group=true&lines=1'),
  );
  assert.equal(normalized.pathname, '/explore');
  assert.equal(normalized.search, '?state=VA&lines=1');
});

test('/law and /law keep the GET browse contract (q, kind, topic)', () => {
  assert.equal(
    normalizeQueryString('/law', { q: ' voting ', kind: 'statute', topic: 'voting_rights' }),
    'kind=statute&q=voting&topic=voting_rights',
  );
  assert.equal(
    normalizeQueryString('/law', {
      q: ' voting ',
      kind: 'statute',
      topic: 'voting_rights',
    }),
    'kind=statute&q=voting&topic=voting_rights',
  );
  // The filters reach the page as-is: a form submit must not 308 away its own params.
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://example.com/law?q=voting&kind=statute')),
    false,
  );
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://example.com/law?q=voting&kind=statute')),
    false,
  );
  assert.deepEqual(
    normalizeSearchParamsRecord('/law', { q: 'voting', kind: 'statute', utm_source: 'x' }),
    { q: 'voting', kind: 'statute' },
  );
  // Law detail pages take no params.
  assert.equal(normalizeQueryString('/law/civil-rights-act-1964', { q: 'voting' }), '');
});

test('/corrections keeps the CorrectionForm prefill (target, targetType)', () => {
  assert.equal(
    normalizeQueryString('/corrections', {
      target: 'ent_dunbar_school_001',
      targetType: 'entity',
      utm_campaign: 'x',
    }),
    'target=ent_dunbar_school_001&targetType=entity',
  );
  assert.equal(
    needsQueryNormalizationRedirect(
      new URL('https://example.com/corrections?target=ent_x&targetType=entity'),
    ),
    false,
  );
});

test('/errata keeps a real kind-of-change filter and drops anything else', () => {
  assert.equal(
    normalizeQueryString('/errata', { type: 'clarification', page: '2' }),
    'type=clarification',
  );
  assert.equal(normalizeQueryString('/errata', { type: 'bogus' }), '');
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://example.com/errata?type=correction')),
    false,
  );
});

test('/place keeps DiscoveryState arrival params (from=list + filters)', () => {
  assert.equal(
    normalizeQueryString('/place/paul-laurence-dunbar-high-school', {
      from: 'list',
      state: 'DC',
      evidence: 'B',
      utm_source: 'x',
      junk: '1',
    }),
    'evidence=B&from=list&state=DC',
  );
  assert.equal(
    needsQueryNormalizationRedirect(
      new URL(
        'https://example.com/place/paul-laurence-dunbar-high-school?from=list&state=DC&evidence=B',
      ),
    ),
    false,
  );
  assert.equal(
    getAllowedQueryParamsForPath('/place/paul-laurence-dunbar-high-school').includes('from'),
    true,
  );
});

test('atlas catalog query is stripped so cache-busting cannot fork the origin', () => {
  assert.equal(normalizeQueryString('/atlas/catalog', { x: '1', utm_source: 'bot' }), '');
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://example.com/atlas/catalog?x=1')),
    true,
  );
  assert.equal(
    buildNormalizedUrl(new URL('https://example.com/atlas/catalog?x=1')).pathname +
      buildNormalizedUrl(new URL('https://example.com/atlas/catalog?x=1')).search,
    '/atlas/catalog',
  );
});

test('the lights feed keeps one record id or a valid batch of ids and drops every other parameter', () => {
  assert.equal(normalizeQueryString('/atlas/lights', { x: '1', utm_source: 'bot' }), '');
  assert.equal(normalizeQueryString('/atlas/lights', { id: 'ent_a-1', x: '1' }), 'id=ent_a-1');
  assert.equal(normalizeQueryString('/atlas/lights', { id: 'a b/../c' }), '');
  assert.equal(
    normalizeQueryString('/atlas/lights', { ids: 'ent_a-1,ent_b-2,bad/id', x: '1' }),
    'ids=ent_a-1,ent_b-2',
  );
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://example.com/atlas/lights?x=1')),
    true,
  );
});

test('sitemap query is stripped so crawlers cannot fork the origin', () => {
  assert.equal(normalizeQueryString('/sitemap.xml', { x: '1' }), '');
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://example.com/sitemap.xml?x=1')),
    true,
  );
  assert.equal(buildNormalizedUrl(new URL('https://example.com/sitemap.xml?x=1')).search, '');
});

test('API paths are not normalized: an endpoint receives its own query', () => {
  // These are no longer in the proxy matcher, so nothing strips them. Asserted here as the
  // contract: an empty allowlist plus a matcher entry is what broke them.
  for (const path of ['/history/api', '/submit/api', '/explore/api', '/search/api']) {
    assert.deepEqual(getAllowedQueryParamsForPath(path), []);
  }
  // `proxy.ts` — Next 16 renamed the `middleware` file convention. Read by path rather than
  // imported because the assertion is about the matcher literal, which is the thing Next reads.
  const matcher = readFileSync(new URL('../../proxy.ts', import.meta.url), 'utf8');
  assert.ok(!/'\/history\/api'/.test(matcher), '/history/api must not be in the matcher');
  assert.ok(!/'\/submit\/api'/.test(matcher), '/submit/api must not be in the matcher');
  assert.ok(!/'\/[a-z-]+\/api'/.test(matcher), 'no API path belongs in the proxy matcher');
});

test('preserves _vercel_share on redirects so Vercel Authentication cannot loop', () => {
  const withShare = new URL(
    'https://blackstory-git-preview.vercel.app/search?q=obama&_vercel_share=share-token',
  );
  assert.equal(needsQueryNormalizationRedirect(withShare), false);
  assert.equal(buildNormalizedUrl(withShare).search, '?q=obama&_vercel_share=share-token');

  // Cache keys still ignore the share token.
  assert.equal(normalizeQueryString('/search', withShare.searchParams), 'q=obama');

  const dirty = new URL(
    'https://blackstory-git-preview.vercel.app/search?utm_source=x&q=obama&_vercel_share=share-token',
  );
  assert.equal(needsQueryNormalizationRedirect(dirty), true);
  const once = buildNormalizedUrl(dirty);
  assert.equal(once.search, '?q=obama&_vercel_share=share-token');
  assert.equal(needsQueryNormalizationRedirect(once), false);
});

test('preserves lone _vercel_share on / (Preview SSO return)', () => {
  const home = new URL('https://blackstory-git-preview.vercel.app/?_vercel_share=share-token');
  assert.equal(needsQueryNormalizationRedirect(home), false);
  assert.equal(buildNormalizedUrl(home).search, '?_vercel_share=share-token');
});

test('/records drops unknown keys and canonicalizes values (was an unbounded cache key)', () => {
  const junk = new URL('https://blackstory.app/records?zz=3009218991');
  assert.equal(needsQueryNormalizationRedirect(junk), true);
  assert.equal(buildNormalizedUrl(junk).search, '');

  const variant = new URL('https://blackstory.app/records?state=ga&kind=SCHOOL&utm_source=x');
  assert.equal(needsQueryNormalizationRedirect(variant), true);
  assert.equal(buildNormalizedUrl(variant).search, '?kind=school&state=GA');

  const canonical = new URL('https://blackstory.app/records?kind=school&state=GA');
  assert.equal(needsQueryNormalizationRedirect(canonical), false);
});

test('/records facet values that fail their shape drop at the edge', () => {
  const bad = new URL('https://blackstory.app/records?kind=x%20y&topic=zz-not-a-topic&page=0');
  assert.equal(buildNormalizedUrl(bad).search, '');
});

test('/explore free-value keys no longer mint cache keys', () => {
  const randomTheme = new URL('https://blackstory.app/explore?theme=x%20y%3Cscript%3E');
  assert.equal(needsQueryNormalizationRedirect(randomTheme), true);
  assert.equal(buildNormalizedUrl(randomTheme).search, '');

  const hugeNear = new URL(`https://blackstory.app/explore?near=${'a'.repeat(400)}`);
  assert.equal(buildNormalizedUrl(hugeNear).searchParams.get('near')?.length, 80);

  const badState = new URL('https://blackstory.app/explore?state=Georgia&decade=19x0s');
  assert.equal(buildNormalizedUrl(badState).search, '');

  const real = new URL(
    'https://blackstory.app/archive?view=map&state=GA&kind=school&topic=education',
  );
  assert.equal(needsQueryNormalizationRedirect(real), false);
  // The map's 4a spellings are read and rewritten to the one spelling both views share.
  const before = new URL('https://blackstory.app/archive?view=map&theme=education&floor=b');
  assert.equal(buildNormalizedUrl(before).search, '?view=map&topic=education&evidence=B');
});

test('/archive prints the list keys or the map keys by view, and one spelling of each', () => {
  const norm = (search: string) =>
    buildNormalizedUrl(new URL(`https://blackstory.app/archive${search}`)).search;
  assert.equal(norm(''), '');
  assert.equal(norm('?view=list&kind=PEOPLE'), '?kind=people');
  assert.equal(norm('?layout=chronology&era=1950s'), '?view=timeline&era=1950s');
  assert.equal(norm('?view=timeline&sat=1&lines=1'), '?view=timeline');
  assert.equal(norm('?lens=inventions&state=ga'), '?kind=inventions&state=GA');
  assert.equal(norm('?theme=education&floor=a'), '?topic=education&evidence=A');
  assert.equal(norm('?view=map&lat=1&lng=2&zoom=3&sat=1'), '?view=map&sat=1');
  assert.equal(norm('?view=map&seed=a&page=4&kind=people'), '?view=map&kind=people&seed=a&page=4');
  assert.equal(norm('?utm_source=x&zz=1'), '');
  // A reordering alone never redirects.
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://blackstory.app/archive?state=GA&kind=people')),
    false,
  );
});

test('the /stories edge allowlist names every param the stories index writes', () => {
  // The proxy 308s any param missing from the allowlist to the bare index, so a control whose
  // param is not named here is dead on arrival. This binds the href builder to the allowlist.
  const href = storiesHref({
    q: 'lincoln',
    format: 'entry',
    collection: 'presidents',
    tag: 'law',
    era: 'reconstruction',
    place: 'illinois',
    sort: 'newest',
    page: 2,
  });
  const written = [...new URL(href, 'https://blackstory.app').searchParams.keys()].sort();
  assert.deepEqual(written, [...STORIES_PAGE_PARAM_ALLOWLIST].sort());
});

for (const path of ['/entity/ent_test', '/place/test-place', '/invention/test-invention']) {
  test(`${path} collapses arbitrary collection values before rendering`, () => {
    for (const collection of ['arbitrary-a', 'arbitrary-b', 'x'.repeat(500)]) {
      const url = new URL(path, 'https://example.test');
      url.searchParams.set('collection', collection);
      assert.equal(needsQueryNormalizationRedirect(url), true);
      assert.equal(buildNormalizedUrl(url).search, '?collection=invalid');
    }
    const canonical = buildNormalizedUrl(
      new URL(`${path}?collection=arbitrary-a`, 'https://example.test'),
    );
    assert.equal(needsQueryNormalizationRedirect(canonical), false);
  });

  test(`${path} canonicalizes arrival values and Explore aliases without losing return context`, () => {
    const result = normalizeQueryString(path, {
      from: 'records',
      q: '  a   school  ',
      sort: 'NAME',
      state: 'dc',
      theme: 'education',
      floor: 'b',
      kind: 'SCHOOL',
      collection: ' STORY:THE-COUNT ',
      periodStart: '1940',
      periodEnd: '1920',
      includeUndated: '1',
      layout: 'chronology',
      selected: 'ent_dunbar_school_001',
    });
    const normalized = new URLSearchParams(result);
    assert.equal(normalized.get('from'), 'list');
    assert.equal(normalized.get('q'), 'a school');
    assert.equal(normalized.get('sort'), 'name');
    assert.equal(normalized.get('state'), 'DC');
    assert.equal(normalized.get('topic'), 'education');
    assert.equal(normalized.get('evidence'), 'B');
    assert.equal(normalized.get('kind'), 'school');
    assert.equal(normalized.get('collection'), 'story:the-count');
    assert.equal(normalized.get('periodStart'), '1920');
    assert.equal(normalized.get('periodEnd'), '1940');
    assert.equal(normalized.get('includeUndated'), '1');
    assert.equal(normalized.get('layout'), 'chronology');
    assert.equal(normalized.get('selected'), 'ent_dunbar_school_001');
    assert.equal(normalized.has('theme'), false);
    assert.equal(normalized.has('floor'), false);
    assert.equal(normalizeQueryString(path, normalized), result);
    assert.equal(
      needsQueryNormalizationRedirect(new URL(`${path}?${result}`, 'https://example.test')),
      false,
    );
    assert.equal(normalizeQueryString(path, { from: 'explore' }), 'from=map');
  });

  test(`${path} bounds free text and rejects malformed arrival values`, () => {
    assert.equal(normalizeQueryString(path, { q: 'x'.repeat(500) }), 'q=' + 'x'.repeat(120));
    assert.equal(
      normalizeQueryString(path, {
        from: 'elsewhere',
        sort: 'random',
        state: 'not-a-state',
        evidence: 'D',
        kind: 'bad!',
        era: '<bad>',
        topic: 'not-a-topic',
        selected: 'bad!',
        periodStart: 'bad',
        periodEnd: 'bad',
        includeUndated: '1',
        layout: 'bad',
      }),
      'includeUndated=1&periodEnd=invalid&periodStart=invalid',
    );
    assert.equal(
      normalizeQueryString(path, { collection: ['bad', 'story:the-count'] }),
      'collection=invalid',
    );
  });
}

test('the front page keeps no query: the trial switch is gone', () => {
  assert.equal(normalizeQueryString('/', { opening: '1' }), '');
  assert.equal(normalizeQueryString('/', { opening: '1', utm_source: 'x', state: 'dc' }), '');
});

test('/lives preserves non-default milestone questions and strips default or junk params', () => {
  assert.equal(normalizeQueryString('/lives', { milestone: 'place' }), 'milestone=place');
  assert.equal(normalizeQueryString('/lives', { milestone: 'school' }), 'milestone=school');
  assert.equal(normalizeQueryString('/lives', { milestone: 'education' }), 'milestone=education');
  assert.equal(normalizeQueryString('/lives', { milestone: 'work' }), 'milestone=work');
  assert.equal(normalizeQueryString('/lives', { milestone: 'count' }), 'milestone=count');
  assert.equal(normalizeQueryString('/lives', { milestone: 'home' }), '');
  assert.equal(normalizeQueryString('/lives', { milestone: 'bogus', utm_source: 'x' }), '');
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://example.test/lives?milestone=place')),
    false,
  );
  assert.equal(
    needsQueryNormalizationRedirect(new URL('https://example.test/lives?milestone=home')),
    true,
  );
});

test('/lives/explorer preserves area, race, decade, and figure view params', () => {
  assert.equal(
    normalizeQueryString('/lives/explorer', {
      area: 'deep-south',
      race: 'black',
      decade: '1960',
      view: 'd-01:portrait',
      utm_medium: 'email',
    }),
    'area=deep-south&decade=1960&race=black&view=d-01%3Aportrait',
  );
});
