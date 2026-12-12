/**
 * Server-side reader for `/data` Phase 1 indicator chart bundles — Postgres snapshot,
 * live `reference.statistical_observations`, or domain fixture fallback.
 */
import {
  DATA_PAGE_INDICATOR_FIXTURE_BUNDLE,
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

const DATA_PAGE_INDICATORS_TTL_MS = 30 * 60 * 1000;

export type DataPageIndicatorBuild = {
  readonly bundle: DataPageIndicatorBundle;
  readonly builtAt?: string;
};

export type DataPageIndicatorDeps = {
  readonly hasConnection?: () => boolean;
  readonly fetchSnapshot?: (name: string) => Promise<unknown | undefined>;
  readonly queryObservations?: () => Promise<readonly DataPageObservationRow[]>;
  readonly now?: () => number;
};

export function createDataPageIndicatorLoader(deps: DataPageIndicatorDeps = {}) {
  const indicatorBuildCache = createLiveCatalogMemoryCache<DataPageIndicatorBuild>({
    maxEntries: 2,
    defaultTtlMs: DATA_PAGE_INDICATORS_TTL_MS,
    ...(deps.now ? { now: deps.now } : {}),
  });
  const indicatorBuildSingleFlight = createSingleFlight();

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
    },
  };
}

const defaultLoader = createDataPageIndicatorLoader();

const DATA_PAGE_METRIC_IDS = [
  'scf-median-wealth-black-nation',
  'scf-median-wealth-white-nation',
  'bjs-imprisonment-rate-black-nation',
  'bjs-imprisonment-rate-white-nation',
  'bjs-imprisonment-rate-hispanic-nation',
  'bjs-admissions-share-black-nation',
  'bjs-jail-rate-black-nation',
  'bjs-jail-rate-white-nation',
  'bjs-jail-rate-hispanic-nation',
  'cfpb-hmda-denial-rate-black-nation',
  'cfpb-hmda-denial-rate-white-nh-nation',
  'nchs-life-expectancy-birth-black-nation',
  'nchs-life-expectancy-birth-white-nation',
  'nchs-infant-mortality-black-nation',
  'nchs-infant-mortality-white-nation',
  'bls-unemployment-rate-black-nation',
  'bls-unemployment-rate-white-nation',
  'census-p2-poverty-rate-black-nation',
  'census-p2-poverty-rate-white-nh-nation',
  'census-h5-median-hh-income-black-nation',
  'census-h5-median-hh-income-white-nh-nation',
  'cps-a1-turnout-black-nation',
  'cps-a1-turnout-white-nation',
  'cps-a1-turnout-white-incl-hispanic-nation',
  'usccr-black-registration-rate-state',
  'nhgis-homeownership-rate-black-county',
  'nhgis-homeownership-rate-white-county',
  'acs-homeownership-rate-black-county',
  'acs-homeownership-rate-white_nh-county',
  'hmda-denial-rate-black-county',
  'hmda-denial-rate-white-county',
  'ussc-average-sentence-months-crack-nation',
  'ussc-average-sentence-months-powder-nation',
  'hud-chas-cost-burden-black-county',
  'hud-chas-cost-burden-white-county',
  'dkks-wealth-ratio-white-black-nation',
  'census-decennial-homeownership-black-nation',
  'census-decennial-homeownership-white_nh-nation',
  'acs-homeownership-rate-black-nation',
  'acs-homeownership-rate-white_nh-nation',
] as const;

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
        bundle: {
          ...(maternalMortality ? { maternalMortality } : {}),
          ...(blackFarmOperators ? { blackFarmOperators } : {}),
          ...(highSchoolCompletion ? { highSchoolCompletion } : {}),
          ...(bachelorsAttainment ? { bachelorsAttainment } : {}),
          ...(blackMembersOfCongress ? { blackMembersOfCongress } : {}),
          ...snapshot,
        },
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
