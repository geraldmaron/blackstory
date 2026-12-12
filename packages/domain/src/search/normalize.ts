/**
 * Shared, deterministic search text normalization, word-prefix token matching, scoped identity
 * space-folding, and bounded Damerau-Levenshtein distance.
 *
 * Used by both `/search/api` (`ranking.ts`) and `/archive?q=` (`records-matching.ts`) plus local
 * catalog filters (`/books`, `/law`) so every search surface obeys the same matching rules.
 */

const DIACRITICS = /[\u0300-\u036f]/g;
const APOSTROPHES = /['’`]/g;
const NON_ALNUM = /[^a-z0-9]+/g;

/** Minimum compacted length before space-folded identity matching is allowed (e.g. "dubois"). */
export const MIN_COMPACT_IDENTITY_LENGTH = 5;

/**
 * Normalizes text for search: strips diacritics, lowercases, folds intra-word apostrophes
 * (`Bledsoe's` -> `bledsoes`), and turns remaining punctuation into single spaces
 * (`W. E. B. Du Bois` -> `w e b du bois`).
 */
export function normalizeSearchText(value: string): string {
  if (value.length === 0) return '';
  return value
    .normalize('NFKD')
    .replace(DIACRITICS, '')
    .toLowerCase()
    .replace(APOSTROPHES, '')
    .replace(NON_ALNUM, ' ')
    .trim();
}

/** Splits normalized text into non-empty alphanumeric tokens. */
export function tokenizeSearchText(value: string): readonly string[] {
  const normalized = normalizeSearchText(value);
  if (normalized.length === 0) return [];
  return normalized.split(' ');
}

/** Removes all spaces from already-normalized (or raw) text for scoped identity matching. */
export function compactSearchText(value: string): string {
  return normalizeSearchText(value).replace(/ /g, '');
}

/**
 * True when every token in `queryTokens` matches the start of a word in `normalizedTarget`
 * (which must already be normalized via `normalizeSearchText`).
 *
 * Word-prefix matching avoids false positives like `"war"` matching `"Howard"` or `"la"` matching
 * `"Black"` while still supporting natural prefix typing (`"harl"` -> `"Harlem"`) and multi-word
 * out-of-order queries (`"tulsa church"` -> `"First Baptist Church ... Tulsa, Oklahoma"`).
 */
export function matchesWordPrefixTokens(
  queryTokens: readonly string[],
  normalizedTarget: string,
): boolean {
  if (queryTokens.length === 0 || normalizedTarget.length === 0) return false;
  for (const token of queryTokens) {
    if (!normalizedTarget.startsWith(token) && !normalizedTarget.includes(` ${token}`)) {
      return false;
    }
  }
  return true;
}

/**
 * True when `query` matches `haystack` under the shared conjunctive word-prefix rules, or
 * (when `identityText` is provided and the compacted query is at least 5 characters) matches
 * space-folded identity text (`"dubois"` <-> `"W. E. B. Du Bois"`).
 */
export function matchesSearchHaystack(
  query: string,
  haystack: string,
  identityText?: string,
): boolean {
  const queryTokens = tokenizeSearchText(query);
  if (queryTokens.length === 0) return true;
  const normalizedHaystack = normalizeSearchText(haystack);
  if (matchesWordPrefixTokens(queryTokens, normalizedHaystack)) return true;
  if (identityText !== undefined) {
    const compactQuery = queryTokens.join('');
    if (
      compactQuery.length >= MIN_COMPACT_IDENTITY_LENGTH &&
      compactSearchText(identityText).includes(compactQuery)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Optimal String Alignment (Damerau-Levenshtein) edit distance with early bail-out at `max`.
 * Counts insertions, deletions, substitutions, and adjacent transpositions (`hralem` -> `harlem`)
 * as 1 edit each.
 */
export function damerauLevenshtein(a: string, b: string, max: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let prevPrev: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  let curr = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    let rowMin = i;
    const ai = a[i - 1];
    for (let j = 1; j <= b.length; j += 1) {
      const bj = b[j - 1];
      const cost = ai === bj ? 0 : 1;
      let value = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost);
      if (i > 1 && j > 1 && ai === b[j - 2] && a[i - 2] === bj) {
        value = Math.min(value, prevPrev[j - 2]! + 1);
      }
      curr[j] = value;
      if (value < rowMin) rowMin = value;
    }
    if (rowMin > max) return max + 1;
    prevPrev = prev;
    prev = curr;
    curr = new Array<number>(b.length + 1);
  }
  return prev[b.length]!;
}
