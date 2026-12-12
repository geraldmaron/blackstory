/**
 * Deterministic, auditable text-relevance ranking.
 *
 * Ranking is a stable, explainable tier system never an opaque score. Match strength is a small
 * integer tier (exact name > name prefix > name substring > alias exact/prefix/substring >
 * topic/summary substring > bounded fuzzy). Connection strength (`relatedCount`) is a STRICTLY
 * SECONDARY sort key: it breaks ties within an equal text tier but can never override a stronger
 * text match ("ranked by relevance and connection strength, not fame alone"). Final ties break by
 * `id` ascending so re-running the build never reshuffles equal-rank results.
 */
import type { SearchableEntityRecord, SearchMatchField } from './types.js';
import {
  MIN_COMPACT_IDENTITY_LENGTH,
  compactSearchText,
  damerauLevenshtein,
  matchesWordPrefixTokens,
  normalizeSearchText,
  tokenizeSearchText,
} from './normalize.js';

/**
 * Match tiers (higher = stronger). Kept sparse so the ordering intent is legible; the exact
 * integers are internal ordering keys, never surfaced.
 */
const TIER_NAME_EXACT = 100;
const TIER_NAME_PREFIX = 90;
const TIER_NAME_SUBSTRING = 80;
/**
 * Every query token present in the name, in any order and not necessarily adjacent.
 *
 * Below a contiguous substring, because "calvin shirley" appearing verbatim is a stronger signal
 * than its two words appearing apart, and above the alias tiers so a direct name hit still leads.
 * Without this tier, typing a person's first and last name (the most natural way anyone searches
 * for a person) returned nothing for every record carrying a title or a middle initial:
 * "calvin shirley" is not a substring of "dr. calvin h. shirley".
 */
const TIER_NAME_TOKENS = 75;
const TIER_ALIAS_EXACT = 70;
const TIER_ALIAS_PREFIX = 60;
const TIER_ALIAS_SUBSTRING = 50;
const TIER_TOPIC = 40;
const TIER_SUMMARY = 30;
/** Every query token matched across name, aliases, place, topics, kind, and summary combined. */
const TIER_CROSS_FIELD = 25;
const TIER_FUZZY = 10;
/** Empty query = browse-all: every record is included, ordered purely by connection strength. */
const TIER_BROWSE = 0;

/** Minimum query length before fuzzy (Levenshtein) matching is attempted avoids pathological
 * false positives on short queries and stays clear of `minQueryLength: 2` floor. */
export const MIN_FUZZY_QUERY_LENGTH = 4;

/** Maximum edit distance treated as a fuzzy match. */
export const MAX_FUZZY_DISTANCE = 2;

export type RankedRecord = {
  readonly record: SearchableEntityRecord;
  readonly matchedOn: SearchMatchField;
  readonly matchedText: string;
};

type MatchInfo = {
  readonly tier: number;
  readonly matchedOn: SearchMatchField;
  readonly matchedText: string;
};

/** Trim, lowercase, and collapse internal whitespace. Idempotent. */
export function normalizeQuery(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Levenshtein edit distance with an early bail-out: if the length difference alone exceeds `max`,
 * returns `max + 1` without doing the full DP. Small, hand-rolled, no external dependency.
 */
export function levenshtein(a: string, b: string, max: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  let curr = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    let rowMin = i;
    const ai = a[i - 1];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = ai === b[j - 1] ? 0 : 1;
      // Indices are always in-bounds (arrays are sized b.length + 1), so these cells are defined.
      const value = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost);
      curr[j] = value;
      if (value < rowMin) rowMin = value;
    }
    // If the best cell in this row already exceeds `max`, no later row can recover.
    if (rowMin > max) return max + 1;
    [prev, curr] = [curr, prev];
  }
  return prev[b.length]!;
}

function isFuzzyMatch(query: string, target: string): boolean {
  const normQuery = normalizeSearchText(query);
  const normTarget = normalizeSearchText(target);
  if (normQuery.length < MIN_FUZZY_QUERY_LENGTH || normTarget.length === 0) return false;
  if (damerauLevenshtein(normQuery, normTarget, MAX_FUZZY_DISTANCE) <= MAX_FUZZY_DISTANCE) {
    return true;
  }
  // Also tolerate a typo of a single token within a multi-word target.
  return normTarget
    .split(' ')
    .some(
      (token) => damerauLevenshtein(normQuery, token, MAX_FUZZY_DISTANCE) <= MAX_FUZZY_DISTANCE,
    );
}

function bestAliasMatch(
  query: string,
  queryTokens: readonly string[],
  compactQuery: string,
  aliases: readonly string[],
): MatchInfo | undefined {
  let best: MatchInfo | undefined;
  for (const alias of aliases) {
    const normAlias = normalizeSearchText(alias);
    let candidate: MatchInfo | undefined;
    if (alias === query || (normAlias.length > 0 && normAlias === normalizeSearchText(query)))
      candidate = { tier: TIER_ALIAS_EXACT, matchedOn: 'alias', matchedText: alias };
    else if (alias.startsWith(query) || normAlias.startsWith(normalizeSearchText(query)))
      candidate = { tier: TIER_ALIAS_PREFIX, matchedOn: 'alias', matchedText: alias };
    else if (alias.includes(query))
      candidate = { tier: TIER_ALIAS_SUBSTRING, matchedOn: 'alias', matchedText: alias };
    else if (
      (queryTokens.length >= 2 && matchesWordPrefixTokens(queryTokens, normAlias)) ||
      (compactQuery.length >= MIN_COMPACT_IDENTITY_LENGTH &&
        compactSearchText(normAlias).includes(compactQuery))
    )
      candidate = { tier: TIER_ALIAS_SUBSTRING, matchedOn: 'alias', matchedText: alias };
    if (candidate && (!best || candidate.tier > best.tier)) best = candidate;
  }
  return best;
}

/**
 * Scores one record against an already-normalized (non-empty) query, returning the strongest match
 * or `undefined` when nothing matches. Deterministic: checks the strongest tiers first and returns
 * the first hit.
 */
function scoreRecord(query: string, record: SearchableEntityRecord): MatchInfo | undefined {
  const name = record.nameLower;
  const normQuery = normalizeSearchText(query);
  const queryTokens = tokenizeSearchText(query);
  const compactQuery = queryTokens.join('');
  const normName = normalizeSearchText(name);

  if (name === query || (normQuery.length > 0 && normName === normQuery))
    return { tier: TIER_NAME_EXACT, matchedOn: 'displayName', matchedText: record.displayName };
  if (name.startsWith(query) || (normQuery.length > 0 && normName.startsWith(normQuery)))
    return { tier: TIER_NAME_PREFIX, matchedOn: 'displayName', matchedText: record.displayName };
  if (name.includes(query) || (normQuery.length > 0 && normName.includes(normQuery)))
    return { tier: TIER_NAME_SUBSTRING, matchedOn: 'displayName', matchedText: record.displayName };
  if (
    (queryTokens.length >= 2 && matchesWordPrefixTokens(queryTokens, normName)) ||
    (compactQuery.length >= MIN_COMPACT_IDENTITY_LENGTH &&
      compactSearchText(normName).includes(compactQuery))
  ) {
    return { tier: TIER_NAME_TOKENS, matchedOn: 'displayName', matchedText: record.displayName };
  }

  const alias = bestAliasMatch(query, queryTokens, compactQuery, record.aliases);
  if (alias) return alias;

  const topic = record.topicTags.find((tag) => {
    const lower = tag.toLowerCase();
    return (
      lower.includes(query) ||
      (queryTokens.length > 0 && matchesWordPrefixTokens(queryTokens, normalizeSearchText(lower)))
    );
  });
  if (topic) return { tier: TIER_TOPIC, matchedOn: 'topicTags', matchedText: topic };

  if (record.summary) {
    const summaryLower = record.summary.toLowerCase();
    if (
      summaryLower.includes(query) ||
      (queryTokens.length >= 2 &&
        matchesWordPrefixTokens(queryTokens, normalizeSearchText(summaryLower)))
    ) {
      return { tier: TIER_SUMMARY, matchedOn: 'summary', matchedText: query };
    }
  }

  // Cross-field conjunctive word-prefix match across name, aliases, place (`jurisdictionState`),
  // kind, topics, and summary — handles queries like "tulsa church" or "detroit jazz".
  if (queryTokens.length > 0) {
    const combined = normalizeSearchText(
      [
        record.displayName,
        ...record.aliases,
        record.jurisdictionState ?? '',
        record.kind,
        ...record.topicTags,
        record.summary ?? '',
      ].join(' '),
    );
    if (matchesWordPrefixTokens(queryTokens, combined)) {
      return { tier: TIER_CROSS_FIELD, matchedOn: 'summary', matchedText: query };
    }
  }

  // Lowest-priority tier: bounded misspelling tolerance, only for sufficiently long queries.
  if (query.length >= MIN_FUZZY_QUERY_LENGTH) {
    if (isFuzzyMatch(query, name)) {
      return { tier: TIER_FUZZY, matchedOn: 'displayName', matchedText: record.displayName };
    }
    const fuzzyAlias = record.aliases.find((a) => isFuzzyMatch(query, a));
    if (fuzzyAlias) return { tier: TIER_FUZZY, matchedOn: 'alias', matchedText: fuzzyAlias };
  }

  return undefined;
}

/**
 * Ranks records against `query`. Pure and deterministic. Non-matching records are dropped (unless
 * the query is empty, which is treated as browse-all). Sort order: text tier descending, then
 * `relatedCount` descending (connection strength, secondary), then `id` ascending (stable
 * tie-break).
 */
export function rankRecords(
  query: string,
  records: readonly SearchableEntityRecord[],
): readonly RankedRecord[] {
  const normalized = normalizeQuery(query);
  const isBrowse = normalized === '';

  const matched: { readonly record: SearchableEntityRecord; readonly info: MatchInfo }[] = [];
  for (const record of records) {
    const info = isBrowse
      ? { tier: TIER_BROWSE, matchedOn: 'displayName' as const, matchedText: record.displayName }
      : scoreRecord(normalized, record);
    if (info) matched.push({ record, info });
  }

  matched.sort((a, b) => {
    if (a.info.tier !== b.info.tier) return b.info.tier - a.info.tier;
    if (a.record.relatedCount !== b.record.relatedCount)
      return b.record.relatedCount - a.record.relatedCount;
    return a.record.id.localeCompare(b.record.id);
  });

  return matched.map(({ record, info }) => ({
    record,
    matchedOn: info.matchedOn,
    matchedText: info.matchedText,
  }));
}
