/**
 * Builders for compact release-bound snapshots (`placeSlugIndex`, `archiveSummary`) stored in
 * `published.materialized_snapshots`. Keeping these under ~250 KB allows Next.js `unstable_cache`
 * to share them across every Vercel Fluid instance instead of forcing `/place/[slug]`, `/entity/[id]`,
 * `/about`, and `/data` to download multi-megabyte release JSON artifacts on cold starts.
 */
import { US_STATES } from '@repo/domain/map/geography';
import type { PublicSearchProjectionDoc } from '@repo/schemas';

export const PLACE_SLUG_INDEX_SNAPSHOT_NAME = 'placeSlugIndex';
export const ARCHIVE_SUMMARY_SNAPSHOT_NAME = 'archiveSummary';

export type PlaceSlugIndexSnapshot = {
  readonly releaseId: string;
  readonly generatedAt: string;
  readonly slugToId: Readonly<Record<string, string>>;
  readonly collidingSlugs: readonly string[];
};

export type ArchiveSummarySnapshot = {
  readonly releaseId: string;
  readonly generatedAt: string;
  readonly totalAll: number;
  readonly byState: Readonly<Record<string, number>>;
  readonly byDecade: Readonly<Record<string, number>>;
};

const PLACE_KIND_RANK: Readonly<Record<string, number>> = {
  place: 0,
  school: 1,
  institution: 2,
  organization: 3,
  event: 4,
  site: 5,
  person: 8,
  law: 9,
  case: 9,
};

const PLACE_PAGE_STAND_IDS = new Set([
  'ent_aarlcc_fort_lauderdale_001',
  'nrhp-black-heritage-91000107',
  'nrhp-black-heritage-100001861',
  'ent_dunbar_school_001',
  'ent_15th_st_church_001',
  'ent_greenwood_district_001',
]);

function isInternalRecordLabel(value: string | undefined): boolean {
  if (value === undefined) return true;
  const trimmed = value.trim();
  if (trimmed.length === 0) return true;
  if (/^(ent|disc|art|pkg|rec|src)_/i.test(trimmed)) return true;
  return (
    !/\s/.test(trimmed) &&
    /^[A-Za-z0-9_-]{6,32}$/.test(trimmed) &&
    /\d/.test(trimmed) &&
    /[A-Za-z]/.test(trimmed)
  );
}

function publicPlaceSlug(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug.length > 0 ? slug : 'place';
}

function comparePlaceCandidates(
  a: { readonly id: string; readonly kind: string },
  b: { readonly id: string; readonly kind: string },
): number {
  const stand = Number(PLACE_PAGE_STAND_IDS.has(b.id)) - Number(PLACE_PAGE_STAND_IDS.has(a.id));
  if (stand !== 0) return stand;
  const rankA = PLACE_KIND_RANK[a.kind] ?? 6;
  const rankB = PLACE_KIND_RANK[b.kind] ?? 6;
  if (rankA !== rankB) return rankA - rankB;
  return a.id.localeCompare(b.id);
}

/**
 * Mirrors `resolvePlaceSlugFromSearchIndex` and `placeSlugCollisionCounts` in
 * `apps/web/src/lib/place/place-slug.ts`: current display names take precedence over aliases,
 * and ties break deterministically by kind rank then entity id.
 */
export function buildPlaceSlugIndexSnapshot(params: {
  readonly releaseId: string;
  readonly generatedAt: string;
  readonly searchDocs: readonly PublicSearchProjectionDoc[];
}): PlaceSlugIndexSnapshot {
  const namedBySlug = new Map<string, { readonly id: string; readonly kind: string }[]>();
  const aliasBySlug = new Map<string, { readonly id: string; readonly kind: string }[]>();
  const nameCounts = new Map<string, number>();

  for (const doc of params.searchDocs) {
    if (!isInternalRecordLabel(doc.displayName)) {
      const base = publicPlaceSlug(doc.displayName);
      if (base) {
        nameCounts.set(base, (nameCounts.get(base) ?? 0) + 1);
        const list = namedBySlug.get(base) ?? [];
        list.push({ id: doc.id, kind: doc.kind });
        namedBySlug.set(base, list);
      }
    }
    for (const alias of doc.aliases ?? []) {
      const base = publicPlaceSlug(alias);
      if (!base) continue;
      const list = aliasBySlug.get(base) ?? [];
      list.push({ id: doc.id, kind: doc.kind });
      aliasBySlug.set(base, list);
    }
  }

  const slugToId: Record<string, string> = {};
  for (const [slug, candidates] of aliasBySlug.entries()) {
    if (namedBySlug.has(slug)) continue;
    const sorted = [...candidates].sort(comparePlaceCandidates);
    if (sorted[0]) slugToId[slug] = sorted[0].id;
  }
  for (const [slug, candidates] of namedBySlug.entries()) {
    const sorted = [...candidates].sort(comparePlaceCandidates);
    if (sorted[0]) slugToId[slug] = sorted[0].id;
  }

  const collidingSlugs = [...nameCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([slug]) => slug)
    .sort();

  return {
    releaseId: params.releaseId,
    generatedAt: params.generatedAt,
    slugToId,
    collidingSlugs,
  };
}

const STATE_BY_CODE = new Map(US_STATES.map((s) => [s.postalCode.toUpperCase(), s.postalCode]));
const STATE_BY_NAME = new Map(US_STATES.map((s) => [s.name.toLowerCase(), s.postalCode]));

function resolveStateCode(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const upper = trimmed.toUpperCase();
  const byCode = STATE_BY_CODE.get(upper);
  if (byCode) return byCode;
  const byName = STATE_BY_NAME.get(trimmed.toLowerCase());
  if (byName) return byName;
  const suffixMatch = trimmed.match(/,\s*([A-Z]{2})\b/);
  if (suffixMatch && STATE_BY_CODE.has(suffixMatch[1]!)) return suffixMatch[1]!;
  for (const [nameLower, postal] of STATE_BY_NAME.entries()) {
    if (trimmed.toLowerCase().endsWith(nameLower)) return postal;
  }
  return undefined;
}

/**
 * Mirrors state and decade counts consumed by `/about` and `/data` (`load-data-explorer-model.ts`).
 */
export function buildArchiveSummarySnapshot(params: {
  readonly releaseId: string;
  readonly generatedAt: string;
  readonly searchDocs: readonly PublicSearchProjectionDoc[];
}): ArchiveSummarySnapshot {
  const stateCounts = new Map<string, number>();
  const decadeCounts = new Map<number, number>();
  for (let decade = 1790; decade <= 2020; decade += 10) decadeCounts.set(decade, 0);

  for (const doc of params.searchDocs) {
    const state = resolveStateCode(doc.jurisdictionState);
    if (state) stateCounts.set(state, (stateCounts.get(state) ?? 0) + 1);
    for (const bucket of doc.eraBuckets ?? []) {
      const match = bucket.match(/^(\d{4})s?$/);
      if (!match) continue;
      const decade = Math.floor(Number(match[1]) / 10) * 10;
      if (decade >= 1790 && decade <= 2020) {
        decadeCounts.set(decade, (decadeCounts.get(decade) ?? 0) + 1);
      }
    }
  }

  const byState: Record<string, number> = {};
  for (const [code, count] of [...stateCounts.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    byState[code] = count;
  }
  const byDecade: Record<string, number> = {};
  for (const [decade, count] of [...decadeCounts.entries()].sort((a, b) => a[0] - b[0])) {
    byDecade[String(decade)] = count;
  }

  return {
    releaseId: params.releaseId,
    generatedAt: params.generatedAt,
    totalAll: params.searchDocs.length,
    byState,
    byDecade,
  };
}
