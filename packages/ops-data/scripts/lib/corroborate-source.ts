/**
 * Cross-reference step for the "gather" stage of the research pipeline: given
 * a subject with only one (often non-Tier-1) source, finds an independent
 * corroborating source about the SAME subject so a claim can build real
 * multi-source confidence (see lib/confidence.ts) instead of being stuck at
 * whatever one source happened to say.
 *
 * Mechanisms, tried in order:
 *  1. Citation-trail on the primary source page — outbound `<a href>` links and
 *     inline http(s) URLs, filtered to Tier-1 hosts and rejecting same-lineage
 *     links as the primary (historicsites.dcpreservation.org → nps.gov, etc.).
 *  2. Wikipedia bridge → Tier-1 trail — Wikipedia's own Search API finds a
 *     secondary article, then its outbound Tier-1 references become the
 *     corroboration (Wikipedia itself is never returned as evidence).
 *  3. SearXNG fallback — Tier-1-restricted web search aligned with isTier1Host
 *     (.gov / .mil / si.edu plus preferred NPS/LoC/planning.dc.gov hosts).
 *  4. Tier-2 citation-trail — curated reputable_secondary hosts when Tier-1
 *     fails (dcpreservation.org, hmdb.org, dclibrary.org, blackpast.org).
 *  5. Tier-2 SearXNG — same curated secondary hosts, different hostname only.
 *
 * Two kinds of network call, held to two different standards, and the split matters:
 *  - Every RESULT url goes through fetch-page.ts's safe-fetch (SSRF-safe, DNS-pinned), because it
 *    was scraped from an untrusted page or a search response.
 *  - The search endpoint itself is the operator's own private instance, which that same SSRF policy
 *    refuses by design, so it goes through the origin-pinned client in `@repo/security/url-safety`.
 *
 * Best-effort throughout: any step unreachable or empty just means no corroboration was found
 * there, never an error. Failures are LOGGED rather than swallowed silently, because a batch of
 * empty results and a batch whose search endpoint was refusing every query look identical
 * otherwise, and they mean entirely different things.
 */
import { buildSearxngSearchUrl, parseSearxngSearchResponse, US_STATES } from '@repo/domain';
import {
  createOperatorEndpointClient,
  OperatorEndpointError,
  type OperatorEndpointClient,
  type OperatorEndpointDenialReason,
} from '@repo/security/url-safety';
import { collectTier1TrailLinks, collectTier2TrailLinks } from './citation-trail.ts';
import { fetchPage, type FetchedPage } from './fetch-page.ts';
import { lookupSourceRegisterByUrl } from './source-register.ts';
import {
  hostLineageKey,
  isReputableSecondaryHost,
  isTier1Host,
  isWikipediaHost,
  rankTier1Links,
  REPUTABLE_SECONDARY_HOST_SUFFIXES,
} from './tier1-sources.ts';

const WIKIPEDIA_SEARCH_API = 'https://en.wikipedia.org/w/api.php';
const WIKIPEDIA_USER_AGENT = 'BlackStory research pipeline (contact: geraldmarondagher@gmail.com)';
const MAX_TRAIL_FETCHES = 5;

/** Preferred federal/archive hosts — ranked first in citation-trail and search picks. */
const PREFERRED_TIER1_SITES = [
  'nps.gov',
  'loc.gov',
  'planning.dc.gov',
  'archives.gov',
  'si.edu',
  'census.gov',
] as const;

type WikipediaSearchHit = { readonly title: string };

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'of',
  'in',
  'on',
  'at',
  'to',
  'for',
  'with',
  'by',
  'was',
  'were',
  'is',
  'are',
  'that',
  'this',
  'from',
  'as',
  'its',
  'it',
  'be',
  'been',
  'his',
  'her',
  'their',
  'also',
  'over',
  'into',
  'after',
  'before',
  'which',
  'who',
  'whom',
  'has',
  'have',
  'had',
  'not',
  'but',
  'than',
  'then',
  'when',
  'where',
  'while',
  'during',
  'about',
  'between',
  'through',
  'under',
  'above',
  'both',
  'more',
  'most',
  'some',
  'such',
  'only',
  'own',
  'same',
  'because',
]);

function extractSignificantTerms(text: string): ReadonlySet<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/gu, ' ')
      .split(/\s+/u)
      .filter((word) => word.length > 3 && !STOP_WORDS.has(word)),
  );
}

const SETTLEMENT_SIGNATURE_RE =
  /\b(is a city in|is a town in|is a village in|county seat of|is an unincorporated|is a populated place|is a census-designated place)\b/iu;

export function looksLikeSettlementArticle(text: string): boolean {
  return SETTLEMENT_SIGNATURE_RE.test(text);
}

export function sharesNameToken(subjectName: string, candidateTitle: string): boolean {
  const nameTerms = extractSignificantTerms(subjectName);
  if (nameTerms.size === 0) return true;
  const titleTerms = extractSignificantTerms(candidateTitle);
  return [...nameTerms].some((term) => titleTerms.has(term));
}

export function isPlausibleMatch(
  subjectName: string,
  context: string | undefined,
  candidateText: string,
  candidateTitle: string,
  kind?: string,
): boolean {
  if (kind === 'person') {
    if (!sharesNameToken(subjectName, candidateTitle)) return false;
    if (looksLikeSettlementArticle(candidateText)) return false;
  }
  if (!context) return true;
  const nameTerms = extractSignificantTerms(subjectName);
  const contextTerms = [...extractSignificantTerms(context)].filter((term) => !nameTerms.has(term));
  if (contextTerms.length === 0) return true;
  const candidateLower = candidateText.toLowerCase();
  const matched = contextTerms.filter((term) => candidateLower.includes(term));
  const required = contextTerms.length <= 3 ? 1 : Math.ceil(contextTerms.length * 0.2);
  return matched.length >= required;
}

async function fetchWikipediaCoordinates(
  title: string,
  dependencies: CorroborationSearchDependencies = {},
): Promise<{ lat: number; lng: number } | undefined> {
  try {
    const params = new URLSearchParams({
      action: 'query',
      prop: 'coordinates',
      titles: title,
      format: 'json',
    });
    const fetchImpl = dependencies.wikipediaFetch ?? fetch;
    const response = await fetchImpl(`${WIKIPEDIA_SEARCH_API}?${params.toString()}`, {
      headers: { 'User-Agent': WIKIPEDIA_USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return undefined;
    const raw = (await response.json()) as {
      query?: { pages?: Record<string, { coordinates?: readonly { lat: number; lon: number }[] }> };
    };
    const page = Object.values(raw.query?.pages ?? {})[0];
    const coords = page?.coordinates?.[0];
    return coords ? { lat: coords.lat, lng: coords.lon } : undefined;
  } catch {
    return undefined;
  }
}

/** State names as they appear inside a jurisdiction label ("Selma, Alabama"). */
const US_STATE_NAMES: readonly string[] = US_STATES.map((state) => state.name);

/**
 * Cities whose "City, ST" label is ambiguous as a raw Wikipedia query, mapped to the title of the
 * article actually wanted. Keyed by the lowercased city part of the label.
 */
const CITY_TITLE_OVERRIDES: Readonly<Record<string, string>> = {
  'new york': 'New York City',
};

function extractBareUsState(jurisdictionLabel: string): string | undefined {
  const stripped = jurisdictionLabel.replace(/,\s*(United States|U\.S\.?)$/iu, '').trim();
  return US_STATE_NAMES.find((state) => stripped === state);
}

function extractSearchDisambiguator(jurisdictionLabel: string): string {
  return US_STATE_NAMES.find((state) => jurisdictionLabel.includes(state)) ?? 'United States';
}

function normalizeJurisdictionQuery(jurisdictionLabel: string): string {
  const cityPart = jurisdictionLabel.split(',')[0]?.trim().toLowerCase();
  const override = cityPart ? CITY_TITLE_OVERRIDES[cityPart] : undefined;
  return override ?? jurisdictionLabel;
}

async function resolveViaSearchThenCoordinates(
  query: string,
  disambiguator?: string,
  dependencies: CorroborationSearchDependencies = {},
): Promise<{ lat: number; lng: number } | undefined> {
  const direct = await fetchWikipediaCoordinates(query, dependencies);
  if (direct) return direct;
  const searchQuery = disambiguator ? `${query} ${disambiguator}` : query;
  const hits = await searchWikipediaApi(searchQuery, dependencies);
  for (const hit of hits.slice(0, 2)) {
    const coords = await fetchWikipediaCoordinates(hit.title, dependencies);
    if (coords) return coords;
  }
  return undefined;
}

const GENERIC_LOCATION_LABELS = new Set([
  'headquarters',
  'corporate headquarters',
  'site',
  'location',
  'campus',
  'building',
  'office',
  'offices',
  'institution',
  'address',
  'facility',
]);

const LOCATION_STOP_WORDS = new Set(['of', 'the', 'and', 'at', 'in', 'a', 'an', 'for', 'later']);

/**
 * Real place names are Title Case in every significant word. A judge-written
 * descriptive sentence filling the same field reads like ordinary prose instead.
 */
function looksLikeDescriptiveProse(label: string): boolean {
  const words = label.trim().split(/\s+/);
  if (words.length < 3) return false;
  const significant = words.slice(1).filter((w) => !LOCATION_STOP_WORDS.has(w.toLowerCase()));
  if (significant.length === 0) return false;
  const capitalized = significant.filter((w) => /^[A-Z]/u.test(w));
  return capitalized.length / significant.length < 0.5;
}

export function isUsableLocationLabel(label: string): boolean {
  const normalized = label.trim().toLowerCase();
  if (normalized.length === 0 || GENERIC_LOCATION_LABELS.has(normalized)) return false;
  const words = normalized.split(/\s+/);
  const lastWord = words[words.length - 1];
  if (words.length <= 3 && lastWord && GENERIC_LOCATION_LABELS.has(lastWord)) return false;
  if (looksLikeDescriptiveProse(label)) return false;
  return true;
}

const DESCRIPTIVE_CLAUSE_MARKERS = [
  'site of',
  'home of',
  'birthplace of',
  'location of',
  'headquarters of',
  'founding of',
  'founding site',
  'where ',
  'now part of',
];

/** Drops a trailing descriptive clause after a comma, keeping a real "City, State"-style qualifier intact. */
export function stripDescriptiveLocationClause(label: string): string {
  const commaIndex = label.indexOf(',');
  if (commaIndex === -1) return label;
  const after = label
    .slice(commaIndex + 1)
    .trim()
    .toLowerCase();
  if (DESCRIPTIVE_CLAUSE_MARKERS.some((marker) => after.includes(marker))) {
    return label.slice(0, commaIndex).trim();
  }
  return label;
}

export async function resolveGovernmentCenterCoordinates(
  jurisdictionLabel: string,
  locationLabel: string,
  locationPrecision: string,
): Promise<{ lat: number; lng: number } | undefined> {
  const disambiguator = extractSearchDisambiguator(jurisdictionLabel);
  const usableLocationLabel = isUsableLocationLabel(locationLabel)
    ? stripDescriptiveLocationClause(locationLabel)
    : undefined;
  const SITE_PRECISIONS = new Set([
    'institution',
    'site',
    'address',
    'campus',
    'building',
    'stadium',
    'airport',
    'museum',
    'district',
  ]);
  if (
    usableLocationLabel &&
    usableLocationLabel !== jurisdictionLabel &&
    SITE_PRECISIONS.has(locationPrecision)
  ) {
    const bySite = await resolveViaSearchThenCoordinates(usableLocationLabel, disambiguator);
    if (bySite) return bySite;
    // The specific site was too obscure to have its own Wikipedia article/
    // coordinates (real incident: "Catholic Protectory Oval, Bronx", an 1880s
    // sporting ground) — fall back to the surrounding jurisdiction instead of
    // falling through to the generic final line below, which would just
    // retry this exact same failed query again.
    const byJurisdiction = await resolveViaSearchThenCoordinates(
      normalizeJurisdictionQuery(jurisdictionLabel),
      disambiguator,
    );
    if (byJurisdiction) return byJurisdiction;
  }

  if (locationPrecision === 'state') {
    const state = extractBareUsState(jurisdictionLabel);
    if (state) {
      const byCapitol = await resolveViaSearchThenCoordinates(`${state} State Capitol`);
      if (byCapitol) return byCapitol;
    }
  } else if (locationPrecision === 'country') {
    const byCapitol = await resolveViaSearchThenCoordinates('United States Capitol');
    if (byCapitol) return byCapitol;
  }

  return resolveViaSearchThenCoordinates(
    usableLocationLabel || normalizeJurisdictionQuery(jurisdictionLabel),
    disambiguator,
  );
}

export type CorroboratingSource = {
  readonly url: string;
  readonly title?: string;
  readonly text: string;
  readonly coordinates?: { readonly lat: number; readonly lng: number };
  readonly method:
    'wikipedia_api' | 'citation_trail' | 'search' | 'tier2_citation_trail' | 'tier2_search';
  /** Raw HTML, when available, so a caller can citation-trail-follow this source too. */
  readonly html?: string;
};

/** Tier-1 SearXNG query — broad .gov/.mil/si.edu coverage plus preferred archive hosts. */
export function buildTier1SearxngQuery(subjectName: string): string {
  const siteClauses = [
    ...PREFERRED_TIER1_SITES.map((site) => `site:${site}`),
    'site:.gov',
    'site:.mil',
    'site:si.edu',
  ];
  return `"${subjectName}" (${siteClauses.join(' OR ')})`;
}

/** Tier-2 SearXNG query — curated reputable_secondary hosts only. */
export function buildTier2SearxngQuery(subjectName: string): string {
  const siteClauses = REPUTABLE_SECONDARY_HOST_SUFFIXES.map((site) => `site:${site}`);
  return `"${subjectName}" (${siteClauses.join(' OR ')})`;
}

/** Wikipedia's own search API with retry/backoff — mirrors discover-candidates.ts's proven pattern. */
async function searchWikipediaApi(
  query: string,
  dependencies: CorroborationSearchDependencies = {},
  attempts = 3,
): Promise<readonly WikipediaSearchHit[]> {
  const params = new URLSearchParams({
    action: 'query',
    list: 'search',
    srsearch: query,
    srlimit: '3',
    format: 'json',
    origin: '*',
  });
  const fetchImpl = dependencies.wikipediaFetch ?? fetch;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetchImpl(`${WIKIPEDIA_SEARCH_API}?${params.toString()}`, {
        headers: { 'User-Agent': WIKIPEDIA_USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(15_000),
      });
      if (response.ok) {
        const raw = (await response.json()) as {
          query?: { search?: readonly WikipediaSearchHit[] };
        };
        return raw.query?.search ?? [];
      }
      if (response.status !== 429 && response.status < 500) return [];
    } catch {
      // fall through to retry
    }
    await new Promise((resolve) =>
      setTimeout(resolve, Math.min(8_000, 1_000 * 2 ** (attempt - 1))),
    );
  }
  return [];
}

async function findViaWikipediaApi(
  subjectName: string,
  context?: string,
  kind?: string,
  dependencies: CorroborationSearchDependencies = {},
): Promise<CorroboratingSource | undefined> {
  const hits = await searchWikipediaApi(subjectName, dependencies);
  for (const hit of hits) {
    const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /gu, '_'))}`;
    const page = await (dependencies.fetchPage ?? fetchPage)(url);
    if (!page) continue;
    if (!isPlausibleMatch(subjectName, context, page.text, hit.title, kind)) continue;
    const coordinates = await fetchWikipediaCoordinates(hit.title, dependencies);
    return {
      url,
      title: hit.title,
      text: page.text,
      method: 'wikipedia_api',
      html: page.html,
      ...(coordinates ? { coordinates } : {}),
    };
  }
  return undefined;
}

/**
 * SearXNG's own local capacity isn't the constraint — its upstream engines
 * (Brave, DuckDuckGo, Google CSE, Startpage, Wikipedia) each enforce their
 * OWN rate limits and will suspend within seconds of a concurrent burst,
 * however many mapPool workers are calling this concurrently. A single
 * healthy poll before a batch is not a reliable signal the engines can
 * sustain that batch — observed directly: one query returned 19 results,
 * then a 182-candidate run immediately re-suspended every engine. So every
 * SearXNG query in this process is serialized through one queue with a hard
 * minimum spacing, independent of caller concurrency.
 */
export const SEARXNG_MIN_SPACING_MS = 4_000;
let searxngQueue: Promise<void> = Promise.resolve();

/**
 * Serializes every SearXNG query in this process with a minimum gap, whatever the caller's
 * concurrency. `spacingMs` exists only so a test suite does not pay the real gap per case — the
 * same reason `withRetry` in `@repo/domain`'s http-port takes an injectable `sleep`. Production
 * leaves it unset; lowering it in a real run is the burst the comment above describes.
 */
function throttledSearxngCall<T>(
  run: () => Promise<T>,
  spacingMs: number = SEARXNG_MIN_SPACING_MS,
): Promise<T> {
  const result = searxngQueue.then(run);
  searxngQueue = result
    .then(() => undefined)
    .catch(() => undefined)
    // NOT unref'd: the next call in the queue awaits this promise, so a timer the event loop is
    // free to skip would deadlock every later query rather than merely delaying process exit.
    .then(() => new Promise<void>((resolve) => setTimeout(resolve, spacingMs)));
  return result;
}

/**
 * A reachable page is not corroboration unless it actually mentions the subject.
 * Guards against soft-404s (e.g. nps.gov returns 200 + a "page not found"
 * template for reorganized URLs) and stale citation-trail links.
 */
function pageMentionsSubject(subjectName: string, pageText: string): boolean {
  const nameTerms = extractSignificantTerms(subjectName);
  if (nameTerms.size === 0) return true;
  const textTerms = extractSignificantTerms(pageText);
  const matched = [...nameTerms].filter((term) => textTerms.has(term)).length;
  // One shared token ("civil", "college") is coincidence, not a mention.
  return matched >= Math.min(2, nameTerms.size);
}

async function fetchFirstReachableLink(
  links: readonly string[],
  method: CorroboratingSource['method'],
  subjectName: string,
): Promise<CorroboratingSource | undefined> {
  for (const link of links.slice(0, MAX_TRAIL_FETCHES)) {
    const page = await fetchPage(link);
    if (page && pageMentionsSubject(subjectName, page.text)) {
      return { url: link, text: page.text, method, html: page.html };
    }
  }
  return undefined;
}

/** Checks a fetched page's outbound and inline links for a reachable Tier-1 hit. */
async function findViaCitationTrail(
  subjectName: string,
  html: string,
  baseUrl: string,
  excludeUrls: readonly string[] = [],
  text?: string,
): Promise<CorroboratingSource | undefined> {
  const tier1Links = collectTier1TrailLinks(html, baseUrl, {
    excludeUrls,
    ...(text ? { text } : {}),
  });
  return fetchFirstReachableLink(tier1Links, 'citation_trail', subjectName);
}

/** Tier-2 citation-trail on the primary page — curated secondary hosts only. */
async function findViaTier2CitationTrail(
  subjectName: string,
  html: string,
  baseUrl: string,
  excludeUrls: readonly string[] = [],
  text?: string,
): Promise<CorroboratingSource | undefined> {
  const tier2Links = collectTier2TrailLinks(html, baseUrl, {
    excludeUrls,
    ...(text ? { text } : {}),
  });
  return fetchFirstReachableLink(tier2Links, 'tier2_citation_trail', subjectName);
}

/**
 * Uses Wikipedia as a secondary bridge only: find the article, follow its own
 * Tier-1 outbound references, never return Wikipedia itself as corroboration.
 */
async function findViaWikipediaTier1Trail(
  subjectName: string,
  excludeUrls: readonly string[],
  dependencies: CorroborationSearchDependencies = {},
): Promise<CorroboratingSource | undefined> {
  const viaWikipedia = await findViaWikipediaApi(subjectName, undefined, undefined, dependencies);
  if (!viaWikipedia?.html) return undefined;
  const tier1Links = collectTier1TrailLinks(viaWikipedia.html, viaWikipedia.url, {
    excludeUrls: [...excludeUrls, viaWikipedia.url],
    text: viaWikipedia.text,
  });
  const corroboration = await fetchFirstReachableLink(tier1Links, 'citation_trail', subjectName);
  if (!corroboration) return undefined;
  if (hostLineageKey(corroboration.url) === hostLineageKey(viaWikipedia.url)) return undefined;
  return corroboration;
}

type SearchHit = { readonly url: string; readonly title?: string };

function excludeHostSet(excludeUrls: readonly string[]): Set<string> {
  return new Set(
    excludeUrls.map(hostLineageKey).filter((host): host is string => host !== undefined),
  );
}

/** Picks the best-ranked independent Tier-1 search hit, preferring NPS/LoC/planning.dc.gov. */
export function pickIndependentTier1SearchHit(
  results: readonly SearchHit[],
  excludeUrls: readonly string[] = [],
): SearchHit | undefined {
  const excludeHosts = excludeHostSet(excludeUrls);
  const eligible = results.filter((result) => {
    if (!isTier1Host(result.url)) return false;
    const host = hostLineageKey(result.url);
    return host !== undefined && !excludeHosts.has(host);
  });
  const rankedUrls = rankTier1Links(eligible.map((result) => result.url));
  const bestUrl = rankedUrls[0];
  if (!bestUrl) return undefined;
  return eligible.find((result) => result.url === bestUrl) ?? { url: bestUrl };
}

/** Picks the first independent curated secondary hit; rejects Wikipedia and same-lineage hosts. */
export function pickIndependentTier2SearchHit(
  results: readonly SearchHit[],
  excludeUrls: readonly string[] = [],
): SearchHit | undefined {
  const excludeHosts = excludeHostSet(excludeUrls);
  return results.find((result) => {
    if (isWikipediaHost(result.url)) return false;
    if (
      !isReputableSecondaryHost(result.url) &&
      lookupSourceRegisterByUrl(result.url) === undefined
    )
      return false;
    const host = hostLineageKey(result.url);
    return host !== undefined && !excludeHosts.has(host);
  });
}

/**
 * Seams for this module's network steps — the SearXNG search, the fetch of a result page, and
 * the Wikipedia API calls — so both the search path and the Wikipedia-first path can be tested
 * without an instance and without reaching the internet. Production leaves all of these unset.
 */
export type CorroborationSearchDependencies = {
  /** Overrides the origin-pinned client built from the base URL. */
  readonly searchClient?: OperatorEndpointClient;
  /** Overrides the safe-fetch of a RESULT url. */
  readonly fetchPage?: (url: string) => Promise<FetchedPage | undefined>;
  /**
   * Shortens the inter-query gap. For tests only: the real 4s spacing is what keeps this process
   * from suspending the upstream engines, so a production caller must never set it.
   */
  readonly minSpacingMs?: number;
  /**
   * Overrides the Wikipedia API calls in fetchWikipediaCoordinates and searchWikipediaApi.
   * Defaults to the global `fetch`, same as every other Wikipedia collector in this repo — these
   * are fixed API URLs this code constructs itself, not URLs scraped from a page, so this seam
   * exists to make the Wikipedia-first lookup path in findViaWikipediaApi (and everything that
   * calls it) testable offline, the same way searchClient and fetchPage already are.
   */
  readonly wikipediaFetch?: typeof fetch;
};

/**
 * One client per base URL for the life of the process.
 *
 * The endpoint is the operator's own and private — loopback or Tailscale — which the SSRF policy
 * in `@repo/security` refuses by design, since every other caller of that policy hands it a URL
 * scraped from a page. This client is the narrow exception: one fixed origin, a JSON content-type,
 * a byte cap, a timeout, no redirect followed, and no retries.
 *
 * No retries matters more here than anywhere else in the codebase. The 4s spacing above exists
 * because a concurrent burst suspends every upstream engine this instance queries; a retry loop
 * inside the transport would fire those bursts from inside that spacing and undo it.
 *
 * Construction resolves DNS, so the promise is cached rather than the client. A rejection is cached
 * only when it cannot change: a base URL that is misconfigured — public, credential-bearing,
 * malformed — will fail identically on every query, and caching that avoids 182 identical failures
 * and 182 identical log lines in one batch. A resolution failure is the opposite; it is usually a
 * momentary resolver blip, and caching it would let one bad second zero out an entire overnight
 * run. That one is dropped from the cache so the next subject tries again.
 */
const searchClients = new Map<string, Promise<OperatorEndpointClient>>();

/** Reasons that describe the configuration itself, and so cannot change within a process. */
const PERMANENT_ENDPOINT_REASONS = new Set<OperatorEndpointDenialReason>([
  'base_url_unparseable',
  'base_url_scheme_not_http',
  'base_url_opaque_origin',
  'base_url_carries_credentials',
  'base_url_carries_query_or_fragment',
  'base_url_address_is_public',
]);

function searchClientFor(baseUrl: string): Promise<OperatorEndpointClient> {
  const cached = searchClients.get(baseUrl);
  if (cached !== undefined) return cached;
  const building = createOperatorEndpointClient({ baseUrl })
    .then((endpoint) => endpoint.client)
    .catch((error: unknown) => {
      const permanent =
        error instanceof OperatorEndpointError && PERMANENT_ENDPOINT_REASONS.has(error.reason);
      if (!permanent) searchClients.delete(baseUrl);
      throw error;
    });
  searchClients.set(baseUrl, building);
  return building;
}

export async function searchAndFetch(
  query: string,
  searxngBaseUrl: string,
  pick: (results: readonly SearchHit[]) => SearchHit | undefined,
  method: CorroboratingSource['method'],
  subjectName?: string,
  dependencies: CorroborationSearchDependencies = {},
): Promise<CorroboratingSource | undefined> {
  const hit = await throttledSearxngCall(async () => {
    const searchUrl = buildSearxngSearchUrl({ baseUrl: searxngBaseUrl, query });
    try {
      const client = dependencies.searchClient ?? (await searchClientFor(searxngBaseUrl));
      const response = await client({
        url: searchUrl,
        method: 'GET',
        allowedContentTypes: ['application/json', 'text/json'],
      });
      if (response.status < 200 || response.status >= 300) {
        // Named, because "no corroboration found" and "the search endpoint answered 502" look
        // identical in a batch summary and mean entirely different things.
        console.warn(`[corroborate-source] search endpoint returned ${response.status}: ${query}`);
        return undefined;
      }
      const batch = parseSearxngSearchResponse(JSON.parse(response.bodyText));
      return pick(batch.results);
    } catch (error) {
      // Every failure here still degrades to "no corroboration", which is the right behavior for
      // an optional enrichment step. What it must not do is degrade SILENTLY: a fail-closed
      // refusal — a public base URL, an HTML error page, a redirect — would otherwise zero out a
      // whole overnight batch and read as a corpus with nothing to find.
      console.warn(
        `[corroborate-source] search failed (${
          error instanceof Error ? error.message : String(error)
        }): ${query}`,
      );
      return undefined;
    }
  }, dependencies.minSpacingMs);
  if (!hit) return undefined;
  const page = await (dependencies.fetchPage ?? fetchPage)(hit.url);
  if (!page) return undefined;
  if (subjectName !== undefined && !pageMentionsSubject(subjectName, page.text)) return undefined;
  return {
    url: hit.url,
    ...(hit.title ? { title: hit.title } : {}),
    text: page.text,
    method,
  };
}

async function findViaTier1Search(
  subjectName: string,
  searxngBaseUrl: string,
  excludeUrls: readonly string[] = [],
  dependencies: CorroborationSearchDependencies = {},
): Promise<CorroboratingSource | undefined> {
  return searchAndFetch(
    buildTier1SearxngQuery(subjectName),
    searxngBaseUrl,
    (results) => pickIndependentTier1SearchHit(results, excludeUrls),
    'search',
    undefined,
    dependencies,
  );
}

async function findViaTier2Search(
  subjectName: string,
  searxngBaseUrl: string,
  excludeUrls: readonly string[] = [],
  dependencies: CorroborationSearchDependencies = {},
): Promise<CorroboratingSource | undefined> {
  return searchAndFetch(
    buildTier2SearxngQuery(subjectName),
    searxngBaseUrl,
    (results) => pickIndependentTier2SearchHit(results, excludeUrls),
    'tier2_search',
    undefined,
    dependencies,
  );
}

/**
 * Finds ANY source for a subject with no known page yet — e.g. a gap-fill
 * candidate discovered only as a name mentioned in another record's claim.
 * Used as the PRIMARY lookup for such subjects, distinct from
 * `findCorroboratingTier1Source` (which assumes a starting source already
 * exists and looks for a second, independent one). Tries Wikipedia's own API
 * first (reliable, not SearXNG-rate-limited); only falls back to a broad
 * SearXNG search if the subject has no Wikipedia article.
 */
export async function findAnySource(
  subjectName: string,
  options: {
    readonly searxngBaseUrl?: string;
    readonly context?: string;
    readonly kind?: string;
    readonly dependencies?: CorroborationSearchDependencies;
  } = {},
): Promise<CorroboratingSource | undefined> {
  const viaWikipedia = await findViaWikipediaApi(
    subjectName,
    options.context,
    options.kind,
    options.dependencies ?? {},
  );
  if (viaWikipedia) return viaWikipedia;
  const baseUrl = options.searxngBaseUrl ?? process.env.SEARXNG_BASE_URL;
  if (!baseUrl) return undefined;
  return searchAndFetch(
    `"${subjectName}"`,
    baseUrl,
    (results) => results[0],
    'search',
    undefined,
    options.dependencies ?? {},
  );
}

/**
 * Finds one independent corroborating source for `subjectName`, preferring
 * Tier-1 (citation trail → Wikipedia bridge → Tier-1 search) and falling back
 * to curated Tier-2 secondary hosts when Tier-1 is unavailable. Returns
 * undefined on any failure — optional evidence-strengthening, never a hard
 * dependency of the pipeline it's called from.
 */
export async function findCorroboratingTier1Source(
  subjectName: string,
  originalSource: { readonly html?: string; readonly url?: string; readonly text?: string },
  options: {
    readonly searxngBaseUrl?: string;
    readonly dependencies?: CorroborationSearchDependencies;
  } = {},
): Promise<CorroboratingSource | undefined> {
  const excludeUrls = originalSource.url ? [originalSource.url] : [];

  if (originalSource.html && originalSource.url) {
    const viaPrimaryTrail = await findViaCitationTrail(
      subjectName,
      originalSource.html,
      originalSource.url,
      excludeUrls,
      originalSource.text,
    );
    if (viaPrimaryTrail) return viaPrimaryTrail;
  }

  const viaWikipediaTrail = await findViaWikipediaTier1Trail(
    subjectName,
    excludeUrls,
    options.dependencies ?? {},
  );
  if (viaWikipediaTrail) return viaWikipediaTrail;

  const baseUrl = options.searxngBaseUrl ?? process.env.SEARXNG_BASE_URL;

  if (baseUrl) {
    const viaTier1Search = await findViaTier1Search(
      subjectName,
      baseUrl,
      excludeUrls,
      options.dependencies ?? {},
    );
    if (viaTier1Search) return viaTier1Search;
  }

  if (originalSource.html && originalSource.url) {
    const viaTier2Trail = await findViaTier2CitationTrail(
      subjectName,
      originalSource.html,
      originalSource.url,
      excludeUrls,
      originalSource.text,
    );
    if (viaTier2Trail) return viaTier2Trail;
  }

  if (!baseUrl) return undefined;
  return findViaTier2Search(subjectName, baseUrl, excludeUrls, options.dependencies ?? {});
}

export { collectTier1TrailLinks, collectTier2TrailLinks } from './citation-trail.ts';
export {
  hostLineageKey,
  isReputableSecondaryHost,
  isSameLineageHost,
  isTier1Host,
  isWikipediaHost,
  REPUTABLE_SECONDARY_HOST_SUFFIXES,
} from './tier1-sources.ts';
