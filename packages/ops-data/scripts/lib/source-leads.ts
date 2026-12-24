/**
 * Pure decisions for `find-source-leads.ts`: which link to open next, what to do when one fails,
 * and when a subject has enough. No network here, so the rules can be tested.
 */
import {
  selectUnusedSourceLibraryCollections,
  type SourceLibraryCollectionWithDomains,
} from '../../src/source-library.ts';
import {
  documentKey,
  isDocumentLikeUrl,
  relevanceScore,
  subjectTokens,
  type HopCandidate,
  type HopSubject,
} from './evidence-collectors/reference-hops.ts';
import { lookupSourceRegisterByUrl } from './source-register.ts';
import {
  hostLineageKey,
  isReputableSecondaryHost,
  isTier1Host,
  isWikipediaHost,
} from './tier1-sources.ts';

/**
 * History encyclopedias whose own WordPress search answers without a key (each checked
 * 2026-12-08). A query here searches edited articles, where a scraped general search engine
 * returned nothing for half its queries. `state` limits a state encyclopedia to its own subjects
 * when the row names a state.
 */
export const ENCYCLOPEDIA_SEARCHES: readonly { readonly host: string; readonly state?: string }[] =
  [
    { host: 'blackpast.org' },
    { host: 'snccdigital.org' },
    { host: 'www.zinnedproject.org' },
    { host: 'www.georgiaencyclopedia.org', state: 'Georgia' },
    { host: 'encyclopediaofalabama.org', state: 'Alabama' },
    { host: 'encyclopediavirginia.org', state: 'Virginia' },
    { host: 'tennesseeencyclopedia.net', state: 'Tennessee' },
    { host: 'mississippiencyclopedia.org', state: 'Mississippi' },
    { host: 'encyclopediaofarkansas.net', state: 'Arkansas' },
    { host: '64parishes.org', state: 'Louisiana' },
    { host: 'philadelphiaencyclopedia.org', state: 'Pennsylvania' },
  ];

export function encyclopediaHosts(
  state: string | undefined,
  usedUrls?: readonly string[] | undefined,
): readonly string[] {
  const used = new Set(
    (usedUrls ?? [])
      .map((url) => hostLineageKey(originalUrl(url))?.replace(/^www\./u, ''))
      .filter((host): host is string => host !== undefined),
  );
  return ENCYCLOPEDIA_SEARCHES.filter(
    (entry) =>
      (!state || entry.state === undefined || entry.state === state) &&
      !used.has(entry.host.replace(/^www\./u, '')),
  ).map((entry) => entry.host);
}

export type SourceLibraryLeadTarget = {
  readonly policyId: string;
  readonly collection: string;
  readonly host: string;
  readonly documentTypes: readonly string[];
  readonly searchMethods: readonly string[];
  readonly reasons: readonly string[];
};

/**
 * Derive prioritized, unused Source Library lead hosts for a row from its open evidence needs,
 * excluding collections whose host/organization is already used or already tried.
 */
export function sourceLibraryLeadTargets(
  collections: readonly SourceLibraryCollectionWithDomains[],
  input: {
    readonly assertionClasses: readonly string[];
    readonly usedUrls?: readonly string[] | undefined;
    readonly usedOrganizationIds?: readonly string[] | undefined;
    readonly usedDocumentTypes?: readonly string[] | undefined;
    readonly triedPolicyIds?: readonly string[] | undefined;
    readonly state?: string | undefined;
    readonly period?: string | undefined;
    readonly subjectTerms?: readonly string[] | undefined;
    readonly preferDifferentDocumentType?: boolean | undefined;
    readonly limit?: number | undefined;
  },
): {
  readonly targets: readonly SourceLibraryLeadTarget[];
  readonly preferredHosts: ReadonlySet<string>;
  readonly usedHosts: ReadonlySet<string>;
} {
  const selection = selectUnusedSourceLibraryCollections({
    collections,
    assertionClasses: input.assertionClasses,
    usedUrls: input.usedUrls,
    usedOrganizationIds: input.usedOrganizationIds,
    usedDocumentTypes: input.usedDocumentTypes,
    triedPolicyIds: input.triedPolicyIds,
    geography: input.state,
    period: input.period,
    subjectTerms: input.subjectTerms,
    preferDifferentDocumentType: input.preferDifferentDocumentType,
    limit: input.limit ?? 5,
  });
  const targets: SourceLibraryLeadTarget[] = [];
  const preferredHosts = new Set<string>();
  for (const rec of selection.recommendations) {
    const primaryHost = rec.entry.domains[0];
    if (!primaryHost) continue;
    const normalized = primaryHost.replace(/^www\./u, '').toLowerCase();
    preferredHosts.add(normalized);
    targets.push({
      policyId: rec.entry.policyId,
      collection: rec.entry.collection,
      host: primaryHost,
      documentTypes: rec.documentTypes,
      searchMethods: rec.entry.guidance.searchMethods,
      reasons: rec.reasons,
    });
  }
  const usedHosts = new Set(
    (input.usedUrls ?? [])
      .map((url) =>
        hostLineageKey(originalUrl(url))
          ?.replace(/^www\./u, '')
          .toLowerCase(),
      )
      .filter((host): host is string => host !== undefined),
  );
  return { targets, preferredHosts, usedHosts };
}

const ARCHIVED = /^https?:\/\/web\.archive\.org\/web\/\d+[a-z_]*\/(https?:\/\/.+)$/iu;

/** The page an archive link is a copy of. Host trust and independence belong to that page. */
export function originalUrl(url: string): string {
  return ARCHIVED.exec(url)?.[1] ?? url;
}

/** Archive copies an article already cites, keyed by the document each one preserves. */
export function archivedCopies(urls: readonly string[]): ReadonlyMap<string, string> {
  const copies = new Map<string, string>();
  for (const url of urls) {
    const original = ARCHIVED.exec(url)?.[1];
    const key = original === undefined ? null : documentKey(original);
    if (key !== null && !copies.has(key)) copies.set(key, url.replace(/^http:/iu, 'https:'));
  }
  return copies;
}

/** Seconds between requests where a site's robots.txt asks for more than our default. */
const CRAWL_DELAY_MS: Readonly<Record<string, number>> = {
  'www.nps.gov': 5_000,
  'www.archives.gov': 10_000,
  'www.kansashistory.gov': 30_000,
};

export function hostGapMs(host: string): number {
  return CRAWL_DELAY_MS[host] ?? 1_500;
}

export type FailureAction = 'archive' | 'retry' | 'skip_host' | 'give_up';

/**
 * A page that is gone has an archive copy. A busy server deserves one later try. A host that
 * refuses us is left alone for the rest of the run: an archive copy is not a way around a refusal.
 */
export function failureAction(reason: string): FailureAction {
  if (/^http_(?:404|410)$|^dns_resolution_failed$/u.test(reason)) return 'archive';
  if (/^http_(?:401|403|406|451)$/u.test(reason)) return 'skip_host';
  if (/^http_(?:429|5\d\d)$|^transport_failed$|^duration_exceeded$/u.test(reason)) return 'retry';
  return 'give_up';
}

export function isCitableHost(url: string): boolean {
  const original = originalUrl(url);
  return (
    isTier1Host(original) ||
    isReputableSecondaryHost(original) ||
    lookupSourceRegisterByUrl(original) !== undefined
  );
}

const NEVER_A_SOURCE =
  /(?:^|\.)(?:blackstory\.app|wikidata\.org|wikimedia\.org|mediawiki\.org|wikimediafoundation\.org|youtube\.com|facebook\.com|instagram\.com|twitter\.com|x\.com|amazon\.com|imdb\.com|worldcat\.org|viaf\.org|isni\.org|d-nb\.info|toolforge\.org|newspapers\.com|jstor\.org|doi\.org|books\.google\.com|id\.loc\.gov|wikiquote\.org|wikisource\.org|wikiwand\.com|dbpedia\.org|kiddle\.co|fandom\.com|alchetron\.com)$/iu;

const MAX_ONE_WORD_LEADS = 3;

export type RankLeadsOptions = {
  /** Normalized hostnames (without www.) of unused, fit Source Library collections to prioritize. */
  readonly preferredHosts?: ReadonlySet<string> | undefined;
  /** Normalized hostnames (without www.) already attached to this entity, deprioritized for independence. */
  readonly usedHosts?: ReadonlySet<string> | undefined;
};

/**
 * Best first: names the subject, then an accepted host, then one page per host before seconds.
 * When Source Library guidance is supplied, unused fit collection hosts rank ahead of generic hits
 * and already-used hosts rank behind fresh hosts.
 * `searched` leads are a web search's answer with no snippet, so the namesake cut has nothing to read:
 * they are all kept, the unnamed ones last and in the search's own order.
 */
export function rankLeads(
  candidates: readonly HopCandidate[],
  subject: HopSubject,
  searched = false,
  options?: RankLeadsOptions,
): readonly HopCandidate[] {
  const tokens = subjectTokens(subject);
  const seen = new Set<string>();
  const perHost = new Map<string, number>();
  let weakLeft = MAX_ONE_WORD_LEADS;
  return candidates
    .flatMap((candidate) => {
      const key = documentKey(originalUrl(candidate.url));
      const host = hostLineageKey(originalUrl(candidate.url));
      if (key === null || host === undefined || seen.has(key)) return [];
      if (NEVER_A_SOURCE.test(host) || isWikipediaHost(candidate.url)) return [];
      if (!isDocumentLikeUrl(originalUrl(candidate.url))) return [];
      seen.add(key);
      const named = relevanceScore({ ...candidate, context: '' }, tokens);
      const nearby = relevanceScore(candidate, tokens);
      // One shared word is a namesake, not a match: "Lewis" alone brought Carl, John and Reginald
      // Lewis in for Lewis Wood and spent the whole budget on them. A few still get a look, last, on
      // accepted hosts: Amelia Boynton's entry is where Samuel Boynton's history is told.
      const weak = nearby < Math.min(2, tokens.length);
      if (
        weak &&
        !searched &&
        (named === 0 || !isCitableHost(candidate.url) || (weakLeft -= 1) < 0)
      )
        return [];
      const bareHost = host.replace(/^www\./u, '').toLowerCase();
      const libraryBoost = options?.preferredHosts?.has(bareHost) ? 6 : 0;
      const usedPenalty = options?.usedHosts?.has(bareHost) ? -8 : 0;
      const score =
        named * 3 +
        nearby +
        (isCitableHost(candidate.url) ? 4 : 0) +
        libraryBoost +
        usedPenalty -
        (weak ? 20 : 0);
      return [{ candidate, host, score }];
    })
    .sort((a, b) => b.score - a.score)
    .map((entry) => {
      const nth = perHost.get(entry.host) ?? 0;
      perHost.set(entry.host, nth + 1);
      return { ...entry, score: entry.score - nth * 5 };
    })
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.candidate);
}

/** Two independent hosts, at least one of which the repo already accepts as a citation. */
export function hasEnough(urls: readonly string[]): boolean {
  const hosts = new Set(
    urls.map((url) => hostLineageKey(originalUrl(url))?.replace(/^www\./u, '')),
  );
  return hosts.size >= 2 && urls.some(isCitableHost);
}

/** The opening plus the part that names the subject, so a late mention is not cut off. */
export function judgeExcerpt(text: string, displayName: string): string {
  if (text.length <= 12_000) return text;
  const token = [...subjectTokens({ displayName })].sort((a, b) => b.length - a.length)[0];
  const at = token === undefined ? -1 : text.toLowerCase().indexOf(token, 3_000);
  if (at < 0) return text.slice(0, 12_000);
  return `${text.slice(0, 3_000)}\n[...]\n${text.slice(Math.max(3_000, at - 1_500), at + 7_500)}`;
}

/** What a page that is already tied to the subject says where it names it. */
export function knownDetail(text: string, displayName: string): string {
  const token = [...subjectTokens({ displayName })].sort((a, b) => b.length - a.length)[0];
  const at = token === undefined ? -1 : text.toLowerCase().indexOf(token);
  const opening = text.slice(0, 500);
  return at < 500 ? text.slice(0, 1_500) : `${opening} [...] ${text.slice(at - 600, at + 700)}`;
}

/** The name, the place, and the sentence that led to the row: what tells this subject apart. */
export function searchQuery(row: {
  readonly displayName: string;
  readonly city?: string | undefined;
  readonly state?: string | undefined;
  readonly note?: string | undefined;
}): string {
  const sentence = /"(.+)"/u.exec(row.note ?? '')?.[1] ?? row.note ?? '';
  const clue = sentence.split(/\s+/u).slice(0, 14).join(' ');
  return [row.displayName, row.city, row.state, clue || 'history'].filter(Boolean).join(' ');
}

/**
 * Searches run outside the finder, one `{id, results: [{url, title}]}` per line. Their pages pass the
 * same gates and judge as a service's answer; only the namesake cut is skipped (see `rankLeads`).
 */
export function suppliedLeads(jsonl: string): ReadonlyMap<string, readonly HopCandidate[]> {
  const byRow = new Map<string, readonly HopCandidate[]>();
  for (const line of jsonl.split('\n')) {
    if (line.trim() === '') continue;
    const { id, results } = JSON.parse(line) as {
      id: string;
      results: readonly { url: string; title?: string }[];
    };
    byRow.set(
      id,
      results.map(({ url, title = '' }) => ({ url, anchorText: title, context: '' })),
    );
  }
  return byRow;
}

/** Exa's MCP URL; a key, when given, goes in the query string as Exa documents. Never log the result. */
export function exaEndpoint(apiKey: string | undefined): string {
  const key = apiKey?.trim();
  return key
    ? `https://mcp.exa.ai/mcp?exaApiKey=${encodeURIComponent(key)}`
    : 'https://mcp.exa.ai/mcp';
}

/** Exa's MCP answer is one text block: `Title:` / `URL:` / `Highlights:` entries split by rules. */
export function parseExaResults(body: string): readonly HopCandidate[] {
  const data = body
    .split('\n')
    .find((line) => line.startsWith('data: '))
    ?.slice(6);
  const answer = JSON.parse(data ?? body) as {
    error?: { message?: string };
    result?: { isError?: boolean; content?: { text?: string }[] };
  };
  const text = answer.result?.content?.[0]?.text ?? '';
  if (answer.error || !answer.result || answer.result.isError) {
    throw new Error(answer.error?.message ?? (text || 'no result'));
  }
  return text.split(/\n---\n+(?=Title: )/u).flatMap((entry) => {
    const url = /^URL: (\S+)$/mu.exec(entry)?.[1];
    if (url === undefined) return [];
    return [{ url, anchorText: /^Title: (.*)$/mu.exec(entry)?.[1] ?? '', context: entry }];
  });
}

const words = (text: string): readonly string[] =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/**
 * The quoted facts that really are on the page, each once. A model asked whether a page "states two
 * facts" said yes to passing mentions (19 of 50 audited rows); one made to quote them cannot.
 */
export function quotedFacts(quotes: unknown, text: string): readonly string[] {
  if (!Array.isArray(quotes)) return [];
  const page = ` ${words(text).join(' ')} `;
  const found = new Map<string, string>();
  for (const quote of quotes) {
    if (typeof quote !== 'string') continue;
    const run = words(quote);
    const key = run.join(' ');
    if (run.length < 5 || !page.includes(` ${key} `)) continue;
    if ([...found.keys()].some((other) => other.includes(key) || key.includes(other))) continue;
    found.set(key, quote);
  }
  return [...found.values()];
}

const COPY_RUN_WORDS = 8;
export const COPY_SHARE = 0.15;

const wordRuns = (text: string): Set<string> => {
  const all = words(text);
  return new Set(
    all.slice(COPY_RUN_WORDS - 1).map((_, i) => all.slice(i, i + COPY_RUN_WORDS).join(' ')),
  );
};

/** The share of a text's eight-word runs that appear word for word in the source. */
export function copiedShare(text: string, source: string): number {
  const runs = wordRuns(text);
  const known = wordRuns(source);
  return runs.size === 0 ? 0 : [...runs].filter((run) => known.has(run)).length / runs.size;
}

/** True when much of the shorter text appears word for word in the other: one source, not two. */
export function isCopy(a: string, b: string): boolean {
  const [small, large] = words(a).length <= words(b).length ? [a, b] : [b, a];
  return copiedShare(small, large) >= COPY_SHARE;
}
