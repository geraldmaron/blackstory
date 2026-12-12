/**
 * Archive density for `/data`: how many released records fall in each decade and each state.
 *
 * Pure. The explorer only needs these two small tallies, so they are computed once per release
 * and cached as a summary (see `archive-density-source.ts`) instead of every server instance
 * downloading the full search index to count it again.
 */
import { US_STATES } from '@repo/domain/map/geography';
import type { ExplorerArchiveDecadeBucket } from './explorer-types';

export type ArchiveCatalogEntryLike = {
  readonly jurisdictionState?: string;
  readonly locationLabel?: string;
  readonly eraBuckets?: readonly string[];
};

export type ArchiveDensitySummary = {
  /** Every decade 1790..2020, zero-filled, ascending. */
  readonly byDecade: readonly ExplorerArchiveDecadeBucket[];
  /** Postal code to record count. States with no records are omitted. */
  readonly countsByState: Readonly<Record<string, number>>;
};

const FIRST_DECADE = 1790;
const LAST_DECADE = 2020;

const STATE_BY_CODE = new Map(US_STATES.map((s) => [s.postalCode.toUpperCase(), s]));
const STATE_BY_NAME = new Map(US_STATES.map((s) => [s.name.toLowerCase(), s]));

export function resolveArchiveStateCode(row: ArchiveCatalogEntryLike): string | undefined {
  const candidates = [row.jurisdictionState, row.locationLabel];
  for (const raw of candidates) {
    if (!raw) continue;
    const trimmed = raw.trim();
    const upper = trimmed.toUpperCase();
    if (STATE_BY_CODE.has(upper)) return upper;
    const byName = STATE_BY_NAME.get(trimmed.toLowerCase());
    if (byName) return byName.postalCode;
    const suffixMatch = trimmed.match(/,\s*([A-Z]{2})\b/);
    if (suffixMatch && STATE_BY_CODE.has(suffixMatch[1]!)) return suffixMatch[1]!;
    for (const [nameLower, state] of STATE_BY_NAME.entries()) {
      if (trimmed.toLowerCase().endsWith(nameLower)) return state.postalCode;
    }
  }
  return undefined;
}

export function buildArchiveDecades(
  rows: readonly ArchiveCatalogEntryLike[],
): ExplorerArchiveDecadeBucket[] {
  const counts = new Map<number, number>();
  for (let decade = FIRST_DECADE; decade <= LAST_DECADE; decade += 10) counts.set(decade, 0);
  for (const row of rows) {
    for (const bucket of row.eraBuckets ?? []) {
      const m = bucket.match(/^(\d{4})s?$/);
      if (!m) continue;
      const decade = Math.floor(Number(m[1]) / 10) * 10;
      if (decade >= FIRST_DECADE && decade <= LAST_DECADE) {
        counts.set(decade, (counts.get(decade) ?? 0) + 1);
      }
    }
  }
  return [...counts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([decade, count]) => ({ decade, count }));
}

export function summarizeArchiveDensity(
  rows: readonly ArchiveCatalogEntryLike[],
): ArchiveDensitySummary {
  const countsByState: Record<string, number> = {};
  for (const row of rows) {
    const code = resolveArchiveStateCode(row);
    if (code) countsByState[code] = (countsByState[code] ?? 0) + 1;
  }
  return { byDecade: buildArchiveDecades(rows), countsByState };
}
