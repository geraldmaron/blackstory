/**
 * Server-side reader for `/data` Phase 1 indicator chart bundles — Postgres snapshot,
 * live `reference.statistical_observations`, or domain fixture fallback.
 */
import {
  DATA_PAGE_INDICATOR_FIXTURE_BUNDLE,
  DATA_PAGE_METRIC_IDS,
  applyCanonicalDataPageCaptions,
  isDataPageIndicatorBundle,
  mergeDataPageIndicatorBundle,
  type DataPageIndicatorBundle,
  type DataPageObservationRow,
} from '@repo/domain/statistics/data-page-series';
import {
  createLiveCatalogMemoryCache,
  createSingleFlight,
} from '../public-data/live-catalog-cache';
import { fetchMaterializedSnapshot } from '../public-data/materialized-snapshots';
import { queryPostgres, resolvePostgresConnectionString } from '../public-data/postgres-client';
import {
  createReleaseScopedCache,
  type NextCacheLike,
  type ReleaseMeta,
} from '../public-data/release-scoped-cache';
import { getPublicActiveReleaseMeta } from '../public-data/source';

const DATA_PAGE_INDICATORS_TTL_MS = 30 * 60 * 1000;
const DATA_PAGE_INDICATORS_REVALIDATE_SECONDS = 1_800;

export type DataPageIndicatorBuild = {
  readonly bundle: DataPageIndicatorBundle;
  readonly builtAt?: string;
};

export type DataPageIndicatorDeps = {
  readonly hasConnection?: () => boolean;
  readonly fetchSnapshot?: (name: string) => Promise<unknown | undefined>;
  readonly queryObservations?: () => Promise<readonly DataPageObservationRow[]>;
  readonly getReleaseMeta?: () => Promise<ReleaseMeta | undefined>;
  readonly nextCache?: NextCacheLike;
  readonly now?: () => number;
};

const FALLBACK_RELEASE_META: ReleaseMeta = {
  releaseId: 'indicators-live',
  activatedAt: 'v1',
};

export function createDataPageIndicatorLoader(deps: DataPageIndicatorDeps = {}) {
  const indicatorBuildCache = createLiveCatalogMemoryCache<DataPageIndicatorBuild>({
    maxEntries: 2,
    defaultTtlMs: DATA_PAGE_INDICATORS_TTL_MS,
    ...(deps.now ? { now: deps.now } : {}),
  });
  const indicatorBuildSingleFlight = createSingleFlight();
  // When using production caching (no custom `now` test clock unless `nextCache` is injected),
  // layer Next's shared data cache (`unstable_cache`) beneath process memory so cold Fluid
  // instances never repeat the 2,000-row `reference.statistical_observations` scan.
  const useSharedCache = deps.now === undefined || deps.nextCache !== undefined;
  const sharedReleaseCache = useSharedCache
    ? createReleaseScopedCache<DataPageIndicatorBuild>({
        kind: 'data-page-indicator-build-v3',
        revalidateSeconds: DATA_PAGE_INDICATORS_REVALIDATE_SECONDS,
        ...(deps.nextCache
          ? { deps: { nextCache: deps.nextCache, memory: indicatorBuildCache } }
          : { deps: { memory: indicatorBuildCache } }),
      })
    : undefined;

  return {
    async load(): Promise<DataPageIndicatorBuild> {
      const hasConnection =
        deps.hasConnection ?? (() => Boolean(resolvePostgresConnectionString()));
      if (!hasConnection()) {
        return {
          bundle: DATA_PAGE_INDICATOR_FIXTURE_BUNDLE,
          builtAt: DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.generatedAt,
        };
      }

      if (sharedReleaseCache) {
        const readRelease = deps.getReleaseMeta ?? getPublicActiveReleaseMeta;
        const release = (await readRelease().catch(() => undefined)) ?? FALLBACK_RELEASE_META;
        const cached = await sharedReleaseCache.get(release, () =>
          loadDataPageIndicatorBuildFromPostgres(deps),
        );
        if (cached) return cached;
      }

      const nowMs = deps.now?.() ?? Date.now();
      const cached = indicatorBuildCache.get('live', nowMs);
      if (cached) return cached;

      return indicatorBuildSingleFlight('live', async () => {
        const rechecked = indicatorBuildCache.get('live', deps.now?.() ?? Date.now());
        if (rechecked) return rechecked;
        const built = await loadDataPageIndicatorBuildFromPostgres(deps);
        indicatorBuildCache.set('live', built, deps.now?.() ?? Date.now());
        return built;
      });
    },
    clearCache(): void {
      indicatorBuildCache.clear();
      sharedReleaseCache?.clearMemory();
    },
  };
}

const defaultLoader = createDataPageIndicatorLoader();

type ObservationQueryRow = {
  readonly metric_id: string;
  readonly jurisdiction_id: string;
  readonly reference_period: string;
  readonly estimate: number;
  readonly source: string;
  readonly source_url: string;
};

async function fetchDataPageObservations(): Promise<readonly DataPageObservationRow[]> {
  if (!resolvePostgresConnectionString()) {
    return [];
  }
  try {
    const rows = await queryPostgres<ObservationQueryRow>(
      `SELECT metric_id, jurisdiction_id, reference_period, estimate, source, source_url
       FROM reference.statistical_observations
       WHERE metric_id = ANY($1::text[])
       ORDER BY reference_period, jurisdiction_id`,
      [[...DATA_PAGE_METRIC_IDS]],
    );
    return rows.map((row) => ({
      metricId: row.metric_id,
      jurisdictionId: row.jurisdiction_id,
      referencePeriod: row.reference_period,
      estimate: Number(row.estimate),
      source: row.source,
      sourceUrl: row.source_url,
    }));
  } catch {
    return [];
  }
}

/**
 * The bundle, and the time its data was built when that is on record. A materialized snapshot and
 * the dated fixture carry a stored build time. Rows merged live from
 * `reference.statistical_observations` carry none: that bundle's `generatedAt` is only the moment
 * of the merge, so it is not a version of the data and is never printed as one.
 */
export async function getDataPageIndicatorBuild(
  deps?: DataPageIndicatorDeps,
): Promise<DataPageIndicatorBuild> {
  if (deps) {
    return createDataPageIndicatorLoader(deps).load();
  }
  return defaultLoader.load();
}

async function loadDataPageIndicatorBuildFromPostgres(
  deps: DataPageIndicatorDeps,
): Promise<DataPageIndicatorBuild> {
  const readSnapshot = deps.fetchSnapshot ?? fetchMaterializedSnapshot;
  try {
    const snapshot = await readSnapshot('dataPageIndicatorSeries');
    if (isDataPageIndicatorBundle(snapshot)) {
      const {
        maternalMortality,
        blackFarmOperators,
        highSchoolCompletion,
        bachelorsAttainment,
        blackMembersOfCongress,
      } = DATA_PAGE_INDICATOR_FIXTURE_BUNDLE;
      return {
        bundle: applyCanonicalDataPageCaptions({
          ...snapshot,
          // Fixture-only series (D-27..D-31) are not queried from Postgres, so always overlay
          // the code-reviewed fixture definitions AFTER snapshot spread to avoid stale masking.
          ...(maternalMortality ? { maternalMortality } : {}),
          ...(blackFarmOperators ? { blackFarmOperators } : {}),
          ...(highSchoolCompletion ? { highSchoolCompletion } : {}),
          ...(bachelorsAttainment ? { bachelorsAttainment } : {}),
          ...(blackMembersOfCongress ? { blackMembersOfCongress } : {}),
        }),
        builtAt: snapshot.generatedAt,
      };
    }
  } catch {
    // Fall through to live observation query or fixture bundle.
  }

  const observations = await (deps.queryObservations ?? fetchDataPageObservations)();
  if (observations.length > 0) {
    return {
      bundle: mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, observations),
    };
  }

  return {
    bundle: DATA_PAGE_INDICATOR_FIXTURE_BUNDLE,
    builtAt: DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.generatedAt,
  };
}

/** Test seam: clear the cross-request indicator cache between test cases. */
export function __resetDataPageIndicatorCacheForTests(): void {
  defaultLoader.clearCache();
}

export async function getDataPageIndicatorBundle(): Promise<DataPageIndicatorBundle> {
  return (await getDataPageIndicatorBuild()).bundle;
}

export type { DataPageIndicatorBundle };
