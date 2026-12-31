/**
 * Query-string normalization for public routes.
 * Random tracking params must not alter cache keys or force regeneration.
 * Shareable map/history links are canonicalized so revisit/bookmark URLs stay stable.
 * Vercel Authentication `_vercel_share` (and other `_vercel_*` keys) are preserved on
 * redirects only — never in cache keys — to avoid Preview SSO redirect loops.
 *
 * Redirect decisions ignore query-param *order*. Sorting is for cache-key stability only.
 * Reorder-only 308s can emit a Location equal to the request on Vercel/Next middleware,
 * which loops (`ERR_TOO_MANY_REDIRECTS`) — notably the /search form order q/kind/status/era.
 */

import { isErrataChangeType } from '@repo/domain/trust';
import { buildExploreSearchParams, parseExploreSearchParams } from '../map-experience/url-state';
import {
  ARCHIVE_PATH,
  RECORDS_PAGE_PARAM_ALLOWLIST,
  archiveQueryString,
  parseRecordsQuery,
  recordsQueryString,
} from '../records/records-query';
import {
  BOOKS_PAGE_PARAM_ALLOWLIST,
  CORRECTIONS_PAGE_PARAM_ALLOWLIST,
  DATA_FIGURE_PAGE_PARAM_ALLOWLIST,
  DATA_PAGE_LEGACY_PARAM_ALLOWLIST,
  ERRATA_PAGE_PARAM_ALLOWLIST,
  STORIES_PAGE_PARAM_ALLOWLIST,
  EXPLORE_PAGE_PARAM_ALLOWLIST,
  LAW_PAGE_PARAM_ALLOWLIST,
  LIVES_EXPLORER_PARAM_ALLOWLIST,
  LIVES_PAGE_PARAM_ALLOWLIST,
  PLACE_PAGE_PARAM_ALLOWLIST,
  PRESIDENTS_PAGE_PARAM_ALLOWLIST,
  SEARCH_PAGE_PARAM_ALLOWLIST,
  TRACKING_QUERY_KEYS,
  TRACKING_QUERY_PREFIXES,
  isPlatformPassthroughQueryKey,
} from './constants';

export type QueryParamBag = Record<string, string | string[] | undefined>;

/**
 * The Explore instrument answers on `/explore`. `/` is the Door and has no map-query
 * vocabulary — leftover `state`/`era` keys 308 away so they cannot bust the Cloudflare
 * HTML cache on the front door.
 */
const EXPLORE_SURFACE_PATHS = new Set(['/explore']);

/**
 * `/records` renders a fresh page per distinct query, so it goes through its own parse→build:
 * unknown keys drop, facet values that fail their vocabulary or shape drop, and the survivors
 * come back in the one canonical order the page's self-referential canonical uses.
 */
const RECORDS_PATH = '/records';

/**
 * `/archive` reads the list's keys, the map's keys, and `lens`. Which set is printed back depends
 * on `view` (archive-url-contract.md, 10.1).
 */
const ARCHIVE_PAGE_PARAM_ALLOWLIST: readonly string[] = [
  ...new Set(['lens', ...RECORDS_PAGE_PARAM_ALLOWLIST, ...EXPLORE_PAGE_PARAM_ALLOWLIST]),
];

/** One spelling per state: the map's set under `view=map`, the list's set otherwise. */
function normalizeArchiveQuery(bag: QueryParamBag): string {
  if (firstString(bag.view)?.toLowerCase() === 'map') {
    return buildExploreSearchParams(parseExploreSearchParams(bag));
  }
  return archiveQueryString(
    parseRecordsQuery({
      ...bag,
      topic: bag.topic ?? bag.theme,
      evidence: bag.evidence ?? bag.floor,
      // The inventions lens is one filter on the shared model.
      kind: firstString(bag.lens)?.toLowerCase() === 'inventions' ? 'inventions' : bag.kind,
    }),
  );
}

function isTrackingKey(key: string): boolean {
  const lower = key.toLowerCase();
  if (TRACKING_QUERY_KEYS.has(lower)) return true;
  return TRACKING_QUERY_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

function firstString(value: string | string[] | undefined): string | undefined {
  if (value === undefined) return undefined;
  return Array.isArray(value) ? value[0] : value;
}

function normalizePathname(pathname: string): string {
  return pathname.endsWith('/') && pathname.length > 1 ? pathname.slice(0, -1) : pathname;
}

/** Public record families share one arrival-query and document-cache policy. */
export function isPublicRecordPath(pathname: string): boolean {
  const path = normalizePathname(pathname);
  return ['/place/', '/invention/', '/entity/'].some((prefix) => path.startsWith(prefix));
}

/** Routes that may carry user-facing filters; all other paths ignore query strings for caching.  */
export function getAllowedQueryParamsForPath(pathname: string): readonly string[] {
  const path = normalizePathname(pathname);
  if (path === '/atlas/catalog') return ['v'];
  if (path === '/atlas/lights') return ['id', 'ids'];
  if (path === '/atlas/photos' || path === '/door/photos') return ['ids'];
  if (path === '/stories/mosaic-credits') return ['page'];
  if (path === '/search') {
    return SEARCH_PAGE_PARAM_ALLOWLIST;
  }
  if (EXPLORE_SURFACE_PATHS.has(path)) {
    return EXPLORE_PAGE_PARAM_ALLOWLIST;
  }
  if (path === ARCHIVE_PATH || path === '/near') {
    return ARCHIVE_PAGE_PARAM_ALLOWLIST;
  }
  if (path === RECORDS_PATH) {
    return RECORDS_PAGE_PARAM_ALLOWLIST;
  }
  // No `/history` branch: the route is not in the middleware matcher and must not be. See the
  // note where HISTORY_PAGE_PARAM_ALLOWLIST used to live in `constants.ts`.
  if (path === '/law') {
    return LAW_PAGE_PARAM_ALLOWLIST;
  }
  if (path === '/stories') {
    return STORIES_PAGE_PARAM_ALLOWLIST;
  }
  if (path === '/corrections') {
    return CORRECTIONS_PAGE_PARAM_ALLOWLIST;
  }
  if (path === '/errata') {
    return ERRATA_PAGE_PARAM_ALLOWLIST;
  }
  if (path === '/books') {
    return BOOKS_PAGE_PARAM_ALLOWLIST;
  }
  if (path === '/data') {
    return DATA_PAGE_LEGACY_PARAM_ALLOWLIST;
  }
  if (path.startsWith('/data/')) {
    return DATA_FIGURE_PAGE_PARAM_ALLOWLIST;
  }
  if (path === '/lives') {
    return LIVES_PAGE_PARAM_ALLOWLIST;
  }
  if (path === '/lives/explorer') {
    return LIVES_EXPLORER_PARAM_ALLOWLIST;
  }
  if (path === '/presidents') {
    return PRESIDENTS_PAGE_PARAM_ALLOWLIST;
  }
  // `/invention/` is the same reading room as `/place/` and carries the same DiscoveryState,
  // so it must keep the same arrival keys or the edge strips return state before the page runs.
  if (isPublicRecordPath(path)) {
    return PLACE_PAGE_PARAM_ALLOWLIST;
  }
  return [];
}

function readParamBag(input: URLSearchParams | QueryParamBag): QueryParamBag {
  if (input instanceof URLSearchParams) {
    const bag: QueryParamBag = {};
    for (const key of new Set(input.keys())) {
      bag[key] = input.getAll(key).length > 1 ? input.getAll(key) : (input.get(key) ?? undefined);
    }
    return bag;
  }
  return input;
}

function allowlistedBag(pathname: string, bag: QueryParamBag): QueryParamBag {
  const allowed = new Set(getAllowedQueryParamsForPath(pathname));
  const out: QueryParamBag = {};
  for (const key of allowed) {
    if (isTrackingKey(key)) continue;
    const raw = firstString(bag[key]);
    if (raw === undefined) continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    out[key] = trimmed;
  }
  return out;
}

/**
 * Returns a stable query string containing only allowed, non-tracking params.
 * Explore (`/explore`) goes through parse→build so revisit URLs match what the
 * client writes (`layerMode=presence`, uppercase state). `/` keeps no query.
 * Empty string means no query component should appear in cache keys or redirects.
 */
export function normalizeQueryString(
  pathname: string,
  input: URLSearchParams | QueryParamBag,
): string {
  const path = normalizePathname(pathname);
  const bag = allowlistedBag(path, readParamBag(input));
  if (path === '/atlas/catalog') {
    const version = firstString(bag.v);
    return version === '3' || version === '4' ? `v=${version}` : '';
  }
  if (path === '/atlas/lights' || path === '/atlas/photos' || path === '/door/photos') {
    // One record's id (lights only) or a bounded, sorted, deduplicated batch of record ids so
    // permutations of the same ID set collapse to one CDN cache key.
    const id = path === '/atlas/lights' ? firstString(bag.id) : undefined;
    if (id !== undefined) {
      return /^[\w-]{1,200}$/.test(id) ? `id=${id}` : '';
    }
    const ids = firstString(bag.ids);
    if (ids === undefined) return '';
    const valid = [
      ...new Set(
        ids
          .split(',')
          .map((part) => part.trim())
          .filter((part) => /^[\w-]{1,200}$/.test(part)),
      ),
    ]
      .sort()
      .slice(0, 100);
    return valid.length > 0 ? `ids=${valid.join(',')}` : '';
  }

  if (path === ARCHIVE_PATH || path === '/near') return normalizeArchiveQuery(bag);
  if (EXPLORE_SURFACE_PATHS.has(path)) {
    // Reached only with the redirects switched off: the old path keeps no `view` of its own.
    const params = new URLSearchParams(buildExploreSearchParams(parseExploreSearchParams(bag)));
    params.delete('view');
    return params.toString();
  }
  if (path === RECORDS_PATH) {
    return recordsQueryString(parseRecordsQuery(bag));
  }
  if (isPublicRecordPath(path)) {
    return normalizeRecordArrivalQuery(bag);
  }
  if (path === '/data') {
    // Only preserve the legacy `?s=lives` redirect contract; strip `?view=...` and junk params so
    // `/data` collapses to one Cloudflare-cacheable URL instead of a combinatorial crawl trap.
    if (firstString(bag.s)?.toLowerCase() !== 'lives') return '';
    const legacy = new URLSearchParams();
    legacy.set('s', 'lives');
    const area = firstString(bag.area);
    if (area && /^[a-z0-9-]{1,40}$/i.test(area)) legacy.set('area', area.toLowerCase());
    const race = firstString(bag.race);
    if (race && /^[a-z-]{1,20}$/i.test(race)) legacy.set('race', race.toLowerCase());
    const decade = firstString(bag.decade);
    if (decade && /^\d{4}s?$/.test(decade)) legacy.set('decade', decade);
    legacy.sort();
    return legacy.toString();
  }
  if (path.startsWith('/data/')) {
    const view = firstString(bag.view)?.toLowerCase();
    return view === 'portrait' || view === 'numbers' ? `view=${view}` : '';
  }
  if (path === '/presidents') {
    const view = firstString(bag.view)?.toLowerCase();
    return view === 'plot' || view === 'matrix' || view === 'funding' ? `view=${view}` : '';
  }
  if (path === '/books') {
    const books = new URLSearchParams();
    const q = firstString(bag.q)?.slice(0, 120);
    if (q) books.set('q', q);
    const author = firstString(bag.author)?.slice(0, 120);
    if (author) books.set('author', author);
    const state = firstString(bag.state);
    if (state && (/^[A-Za-z]{2}$/.test(state) || state.toLowerCase() === 'all')) {
      books.set('state', state.toLowerCase() === 'all' ? 'all' : state.toUpperCase());
    }
    const sort = firstString(bag.sort)?.toLowerCase();
    if (sort && ['title', 'author', 'year', 'citations', 'states'].includes(sort)) {
      books.set('sort', sort);
    }
    const dir = firstString(bag.dir)?.toLowerCase();
    if (dir === 'asc' || dir === 'desc') books.set('dir', dir);
    const view = firstString(bag.view)?.toLowerCase();
    if (view === 'covers' || view === 'states') books.set('view', view);
    books.sort();
    return books.toString();
  }
  if (path === '/lives') {
    const milestone = firstString(bag.milestone)?.toLowerCase();
    // 'home' is the default milestone; canonicalize only non-default milestone questions.
    return milestone && ['place', 'school', 'education', 'work', 'count'].includes(milestone)
      ? `milestone=${milestone}`
      : '';
  }
  if (path === '/lives/explorer') {
    const lives = new URLSearchParams();
    const area = firstString(bag.area);
    if (area && /^[a-z0-9-]{1,40}$/i.test(area)) lives.set('area', area.toLowerCase());
    const race = firstString(bag.race);
    if (race && /^[a-z-]{1,20}$/i.test(race)) lives.set('race', race.toLowerCase());
    const decade = firstString(bag.decade);
    if (decade && /^\d{4}s?$/.test(decade)) lives.set('decade', decade);
    const view = firstString(bag.view)?.toLowerCase();
    if (view && /^[a-z0-9,:-]{1,80}$/.test(view)) lives.set('view', view);
    lives.sort();
    return lives.toString();
  }

  const normalized = new URLSearchParams();
  for (const key of Object.keys(bag).sort()) {
    const value = firstString(bag[key]);
    if (value === undefined) continue;
    // Only a real kind of change survives, so a stray `type` cannot fragment the cache.
    if (path === '/errata' && key === 'type') {
      if (isErrataChangeType(value)) normalized.set(key, value);
      continue;
    }
    if ((path === '/law' || path === '/stories/mosaic-credits') && key === 'page') {
      const page = Number(value);
      if (Number.isSafeInteger(page) && page > 1) normalized.set(key, String(Math.min(page, 1000)));
      continue;
    }
    normalized.set(key, value);
  }
  return normalized.toString();
}

/**
 * Record arrival uses the same bounded collection, period and filter codecs as Records.
 * Accept Explore's aliases, but emit one spelling so equivalent return context shares a URL.
 * Keep this module independent of discovery-state's server-side record/catalog imports.
 */
function normalizeRecordArrivalQuery(bag: QueryParamBag): string {
  const query = parseRecordsQuery({
    ...bag,
    topic: bag.topic ?? bag.theme,
    evidence: bag.evidence ?? bag.floor,
  });
  const normalized = new URLSearchParams(recordsQueryString(query));
  const from = firstString(bag.from);
  if (from === 'map' || from === 'explore') normalized.set('from', 'map');
  if (from === 'list' || from === 'records') normalized.set('from', 'list');
  const selected = parseExploreSearchParams({ selected: bag.selected }).selected;
  if (selected) normalized.set('selected', selected);
  normalized.sort();
  return normalized.toString();
}

/**
 * Collect Vercel (and similar) platform handshake params to re-attach after
 * allowlist normalization. Order is stable (sorted keys) so redirect checks stay idempotent.
 */
function platformPassthroughQueryString(searchParams: URLSearchParams): string {
  const keys = [...new Set(searchParams.keys())]
    .filter(isPlatformPassthroughQueryKey)
    .sort((a, b) => a.localeCompare(b));
  const out = new URLSearchParams();
  for (const key of keys) {
    for (const value of searchParams.getAll(key)) {
      const trimmed = value.trim();
      if (trimmed) out.append(key, trimmed);
    }
  }
  return out.toString();
}

/** Merge allowlisted app query with preserved platform handshake params.  */
function redirectQueryString(pathname: string, searchParams: URLSearchParams): string {
  const appQs = normalizeQueryString(pathname, searchParams);
  const platformQs = platformPassthroughQueryString(searchParams);
  if (!appQs) return platformQs;
  if (!platformQs) return appQs;
  return `${appQs}&${platformQs}`;
}

/** Stable pathname + query string for redirect/cache comparisons.  */
export function canonicalPathAndSearch(url: URL): string {
  const path = normalizePathname(url.pathname);
  const qs = normalizeQueryString(path, url.searchParams);
  return qs ? `${path}?${qs}` : path;
}

/**
 * Canonical URL for edge redirects: allowlisted app params + platform passthrough
 * (`_vercel_share`, …). Cache keys still use `normalizeQueryString` alone so share
 * tokens never enter CDN keys.
 */
export function buildNormalizedUrl(url: URL): URL {
  const normalized = new URL(url.toString());
  const path = normalizePathname(normalized.pathname);
  normalized.pathname = path;
  const qs = redirectQueryString(path, normalized.searchParams);
  normalized.search = qs ? `?${qs}` : '';
  return normalized;
}

/**
 * Order-insensitive query fingerprint for redirect comparisons.
 * Same keys/values in any order compare equal; used so we never 308 solely to re-sort.
 */
function stableSearchFingerprint(search: string): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  return [...params.entries()]
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .sort((a, b) => a.localeCompare(b))
    .join('&');
}

/**
 * True when the incoming URL needs a normalization redirect (strip tracking, drop
 * unknown keys, canonicalize values/path). Param reorder alone is not a reason to redirect.
 */
export function needsQueryNormalizationRedirect(url: URL): boolean {
  const normalized = buildNormalizedUrl(url);
  // Compare the request pathname as-is so trailing-slash cleanup still 308s.
  if (url.pathname !== normalized.pathname) {
    return true;
  }
  return stableSearchFingerprint(url.search) !== stableSearchFingerprint(normalized.search);
}

/** Normalize App Router searchParams records for server components.  */
export function normalizeSearchParamsRecord(
  pathname: string,
  params: QueryParamBag,
): Record<string, string> {
  const qs = normalizeQueryString(pathname, params);
  const out: Record<string, string> = {};
  if (!qs) return out;
  const parsed = new URLSearchParams(qs);
  for (const [key, value] of parsed.entries()) {
    out[key] = value;
  }
  return out;
}
