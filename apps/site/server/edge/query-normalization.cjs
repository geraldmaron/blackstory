/**
 * Query-string canonicalization at the edge. Port of apps/web/src/lib/runtime-hardening/
 * {query-normalization,edge-query-normalization,constants}.ts. It exists so a cache-busting `?x=` or a
 * tracking tag cannot fragment the CDN's HTML cache: any URL whose query is not already canonical gets
 * a 308 to the canonical one.
 *
 * `/explore` is deliberately NOT normalized yet. Its canonical form comes from the Explore URL-state
 * parser (apps/web/src/lib/map-experience/url-state.ts, 561 lines plus geography and population
 * vocabularies), which belongs with the map port (repo-5tjl0). Until then `/explore` passes through
 * unchanged; a partial port would redirect differently from the original and could loop against the
 * real route later. `query-normalization.test.cjs` asserts the gap so it cannot become silent.
 */
const {
  RECORDS_PAGE_PARAM_ALLOWLIST,
  parseRecordsQuery,
  recordsQueryString,
} = require('./records-query.cjs');

const SEARCH_PAGE_PARAM_ALLOWLIST = [
  'q',
  'collection',
  'periodStart',
  'periodEnd',
  'includeUndated',
  'layout',
  'kind',
  'state',
  'evidence',
  'precision',
  'releaseId',
  'status',
  'era',
  'sort',
  'pageSize',
  'cursor',
  'dateFrom',
  'dateTo',
  'topic',
  'offset',
];
const LAW_PAGE_PARAM_ALLOWLIST = ['q', 'kind', 'topic', 'status', 'line', 'sort', 'page'];
const STORIES_PAGE_PARAM_ALLOWLIST = [
  'q',
  'format',
  'collection',
  'tag',
  'era',
  'place',
  'sort',
  'page',
];
const CORRECTIONS_PAGE_PARAM_ALLOWLIST = ['target', 'targetType'];
const BOOKS_PAGE_PARAM_ALLOWLIST = ['q', 'state', 'author', 'sort', 'dir', 'view'];
const DATA_PAGE_LEGACY_PARAM_ALLOWLIST = ['s', 'area', 'race', 'decade'];
const DATA_FIGURE_PAGE_PARAM_ALLOWLIST = ['view'];
const PRESIDENTS_PAGE_PARAM_ALLOWLIST = ['view'];
const LIVES_EXPLORER_PARAM_ALLOWLIST = ['area', 'race', 'decade'];
const PLACE_PAGE_PARAM_ALLOWLIST = [
  'from',
  'sort',
  'seed',
  'q',
  'kind',
  'era',
  'state',
  'topic',
  'theme',
  'status',
  'evidence',
  'floor',
  'selected',
  'collection',
  'periodStart',
  'periodEnd',
  'includeUndated',
  'layout',
];

const TRACKING_QUERY_PREFIXES = ['utm_', 'mc_', 'pk_', 'vero_'];
const TRACKING_QUERY_KEYS = new Set([
  'fbclid',
  'gclid',
  'gclsrc',
  'dclid',
  'msclkid',
  'ref',
  '_ga',
  '_gl',
  'igshid',
]);

const EXPLORE_PATH = '/explore';
const RECORDS_PATH = '/records';

function isPlatformPassthroughQueryKey(key) {
  return key.toLowerCase().startsWith('_vercel_');
}

function isTrackingKey(key) {
  const lower = key.toLowerCase();
  if (TRACKING_QUERY_KEYS.has(lower)) return true;
  return TRACKING_QUERY_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

function firstString(value) {
  if (value === undefined) return undefined;
  return Array.isArray(value) ? value[0] : value;
}

function normalizePathname(pathname) {
  return pathname.endsWith('/') && pathname.length > 1 ? pathname.slice(0, -1) : pathname;
}

function isPublicRecordPath(pathname) {
  const path = normalizePathname(pathname);
  return ['/place/', '/invention/', '/entity/'].some((prefix) => path.startsWith(prefix));
}

/** The allowlist for a path. Empty for pages that take no query, which is most of them. */
function getAllowedQueryParamsForPath(pathname) {
  const path = normalizePathname(pathname);
  if (path === '/atlas/catalog') return ['v'];
  if (path === '/atlas/lights') return ['id'];
  if (path === '/stories/mosaic-credits') return ['page'];
  if (path === '/search') return SEARCH_PAGE_PARAM_ALLOWLIST;
  if (path === RECORDS_PATH) return RECORDS_PAGE_PARAM_ALLOWLIST;
  if (path === '/law') return LAW_PAGE_PARAM_ALLOWLIST;
  if (path === '/stories') return STORIES_PAGE_PARAM_ALLOWLIST;
  if (path === '/corrections') return CORRECTIONS_PAGE_PARAM_ALLOWLIST;
  if (path === '/books') return BOOKS_PAGE_PARAM_ALLOWLIST;
  if (path === '/data') return DATA_PAGE_LEGACY_PARAM_ALLOWLIST;
  if (path.startsWith('/data/')) return DATA_FIGURE_PAGE_PARAM_ALLOWLIST;
  if (path === '/lives/explorer') return LIVES_EXPLORER_PARAM_ALLOWLIST;
  if (path === '/presidents') return PRESIDENTS_PAGE_PARAM_ALLOWLIST;
  if (isPublicRecordPath(path)) return PLACE_PAGE_PARAM_ALLOWLIST;
  return [];
}

function readParamBag(input) {
  if (input instanceof URLSearchParams) {
    const bag = {};
    for (const key of new Set(input.keys())) {
      bag[key] = input.getAll(key).length > 1 ? input.getAll(key) : (input.get(key) ?? undefined);
    }
    return bag;
  }
  return input;
}

function allowlistedBag(pathname, bag) {
  const out = {};
  for (const key of new Set(getAllowedQueryParamsForPath(pathname))) {
    if (isTrackingKey(key)) continue;
    const raw = firstString(bag[key]);
    if (raw === undefined) continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    out[key] = trimmed;
  }
  return out;
}

/** The canonical query string (no `?`) for a path. Throws for `/explore`, which is not ported. */
function normalizeQueryString(pathname, input) {
  const path = normalizePathname(pathname);
  if (path === EXPLORE_PATH)
    throw new Error('/explore query normalization is not ported (repo-5tjl0)');
  const bag = allowlistedBag(path, readParamBag(input));
  if (path === '/atlas/catalog') {
    const version = firstString(bag.v);
    return version === '3' || version === '4' ? `v=${version}` : '';
  }
  if (path === '/atlas/lights') {
    // One record's id, in the catalog's own alphabet, or nothing.
    const id = firstString(bag.id);
    return id && /^[\w-]{1,200}$/.test(id) ? `id=${id}` : '';
  }
  if (path === RECORDS_PATH) return recordsQueryString(parseRecordsQuery(bag));
  if (isPublicRecordPath(path)) return normalizeRecordArrivalQuery(bag);
  if (path === '/data') {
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
  if (path === '/lives/explorer') {
    const lives = new URLSearchParams();
    const area = firstString(bag.area);
    if (area && /^[a-z0-9-]{1,40}$/i.test(area)) lives.set('area', area.toLowerCase());
    const race = firstString(bag.race);
    if (race && /^[a-z-]{1,20}$/i.test(race)) lives.set('race', race.toLowerCase());
    const decade = firstString(bag.decade);
    if (decade && /^\d{4}s?$/.test(decade)) lives.set('decade', decade);
    lives.sort();
    return lives.toString();
  }
  const normalized = new URLSearchParams();
  for (const key of Object.keys(bag).sort()) {
    const value = firstString(bag[key]);
    if (value === undefined) continue;
    if ((path === '/law' || path === '/stories/mosaic-credits') && key === 'page') {
      const page = Number(value);
      if (Number.isSafeInteger(page) && page > 1) normalized.set(key, String(Math.min(page, 1000)));
      continue;
    }
    normalized.set(key, value);
  }
  return normalized.toString();
}

/** Same bounded arrival codecs and alias precedence as the Next implementation. */
function normalizeRecordArrivalQuery(bag) {
  const query = parseRecordsQuery({
    ...bag,
    topic: bag.topic ?? bag.theme,
    evidence: bag.evidence ?? bag.floor,
  });
  const normalized = new URLSearchParams(recordsQueryString(query));
  const from = firstString(bag.from);
  if (from === 'map' || from === 'explore') normalized.set('from', 'map');
  if (from === 'list' || from === 'records') normalized.set('from', 'list');
  // Explore's selected-record codec; the cross-runtime parity matrix guards this port.
  const selected = firstString(bag.selected);
  if (selected && /^[A-Za-z0-9][A-Za-z0-9_.:|~-]{0,159}$/.test(selected))
    normalized.set('selected', selected);
  normalized.sort();
  return normalized.toString();
}

/** `_vercel_*` keys belong to the platform (preview protection, draft mode) and survive every redirect. */
function platformPassthroughQueryString(searchParams) {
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

function redirectQueryString(pathname, searchParams) {
  const appQs = normalizeQueryString(pathname, searchParams);
  const platformQs = platformPassthroughQueryString(searchParams);
  if (!appQs) return platformQs;
  if (!platformQs) return appQs;
  return `${appQs}&${platformQs}`;
}

/** Re-encode a decoded path for a Location header without double-encoding or leaking `?` and `#`. */
function encodePath(pathname) {
  return pathname
    .split('/')
    .map((segment) => encodeURI(segment).replace(/[?#]/g, encodeURIComponent))
    .join('/');
}

/** `/path?canonical` for metadata canonicals. */
function canonicalPathAndSearch(pathname, searchParams) {
  const path = normalizePathname(pathname);
  const qs = normalizeQueryString(path, searchParams);
  return qs ? `${path}?${qs}` : path;
}

/** @returns {{pathname:string, search:string}} the canonical path and `?query` (empty string when none). */
function buildNormalizedUrl(pathname, searchParams) {
  const path = normalizePathname(pathname);
  const qs = redirectQueryString(path, searchParams);
  return { pathname: path, search: qs ? `?${qs}` : '' };
}

/** Order- and encoding-insensitive comparison so `?b=2&a=1` and `?a=1&b=2` are the same query. */
function stableSearchFingerprint(search) {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  return [...params.entries()]
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .sort((a, b) => a.localeCompare(b))
    .join('&');
}

/**
 * @param {{pathname:string, search:string, searchParams:URLSearchParams}} url
 *   `pathname` as the client sent it (a trailing slash counts: it is redirected away).
 */
function needsQueryNormalizationRedirect({ pathname, search, searchParams }) {
  const normalized = buildNormalizedUrl(pathname, searchParams);
  if (pathname !== normalized.pathname) return true;
  return stableSearchFingerprint(search) !== stableSearchFingerprint(normalized.search);
}

/**
 * The 308 to the canonical URL, or null when the request is already canonical (or is `/explore`).
 * @param {{pathname:string, trailingSlash:boolean, search:string, searchParams:URLSearchParams}} facts
 */
function handleQueryNormalization(facts) {
  const sent =
    facts.trailingSlash && facts.pathname.length > 1 ? `${facts.pathname}/` : facts.pathname;
  if (normalizePathname(sent) === EXPLORE_PATH) return null;
  if (
    !needsQueryNormalizationRedirect({
      pathname: sent,
      search: facts.search,
      searchParams: facts.searchParams,
    })
  )
    return null;
  const target = buildNormalizedUrl(sent, facts.searchParams);
  return {
    status: 308,
    headers: {
      location: `/${encodePath(target.pathname).replace(/^\/+/, '')}${target.search}`,
      'cache-control': 'no-store',
    },
  };
}

module.exports = {
  SEARCH_PAGE_PARAM_ALLOWLIST,
  LAW_PAGE_PARAM_ALLOWLIST,
  STORIES_PAGE_PARAM_ALLOWLIST,
  CORRECTIONS_PAGE_PARAM_ALLOWLIST,
  PLACE_PAGE_PARAM_ALLOWLIST,
  TRACKING_QUERY_PREFIXES,
  TRACKING_QUERY_KEYS,
  isPlatformPassthroughQueryKey,
  isPublicRecordPath,
  getAllowedQueryParamsForPath,
  normalizeQueryString,
  canonicalPathAndSearch,
  buildNormalizedUrl,
  needsQueryNormalizationRedirect,
  handleQueryNormalization,
};
