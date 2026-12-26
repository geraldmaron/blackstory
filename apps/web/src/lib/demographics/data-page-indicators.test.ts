import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DATA_PAGE_INDICATOR_FIXTURE_BUNDLE } from '@repo/domain/statistics/data-page-series';
import {
  __resetDataPageIndicatorCacheForTests,
  createDataPageIndicatorLoader,
  getDataPageIndicatorBuild,
} from './data-page-indicators';

test('getDataPageIndicatorBuild returns fixture immediately when no Postgres connection exists', async () => {
  __resetDataPageIndicatorCacheForTests();
  let snapshotCalled = false;
  let queryCalled = false;
  const result = await getDataPageIndicatorBuild({
    hasConnection: () => false,
    fetchSnapshot: async () => {
      snapshotCalled = true;
      return undefined;
    },
    queryObservations: async () => {
      queryCalled = true;
      return [];
    },
  });
  assert.equal(snapshotCalled, false);
  assert.equal(queryCalled, false);
  assert.ok(result.builtAt);
});

test('createDataPageIndicatorLoader coalesces concurrent requests and caches live observations for 30m', async () => {
  let nowMs = 1_700_000_000_000;
  let queryCalls = 0;
  const loader = createDataPageIndicatorLoader({
    hasConnection: () => true,
    now: () => nowMs,
    fetchSnapshot: async () => undefined,
    queryObservations: async () => {
      queryCalls += 1;
      return [
        {
          metricId: 'scf-median-wealth-black-nation',
          jurisdictionId: 'US',
          referencePeriod: '2022',
          estimate: 44900,
          source: 'Federal Reserve SCF',
          sourceUrl: 'https://www.federalreserve.gov/',
        },
      ];
    },
  });

  const [a, b] = await Promise.all([loader.load(), loader.load()]);
  assert.equal(queryCalls, 1);
  assert.equal(a.builtAt, undefined);
  assert.equal(b.bundle, a.bundle);

  nowMs += 10 * 60 * 1000; // +10 minutes (within 30m TTL)
  await loader.load();
  assert.equal(queryCalls, 1);

  nowMs += 25 * 60 * 1000; // +25 minutes (past 30m TTL)
  await loader.load();
  assert.equal(queryCalls, 2);
});

test('createDataPageIndicatorLoader shares cached indicator builds across instances via Next data cache', async () => {
  const sharedStore = new Map<string, unknown>();
  const sharedNextCache = <T>(fn: () => Promise<T>, keyParts: readonly string[]) => {
    const key = keyParts.join(':');
    return async (): Promise<T> => {
      if (sharedStore.has(key)) return sharedStore.get(key) as T;
      const value = await fn();
      sharedStore.set(key, value);
      return value;
    };
  };

  let queryCalls = 0;
  const makeLoader = () =>
    createDataPageIndicatorLoader({
      hasConnection: () => true,
      getReleaseMeta: async () => ({ releaseId: 'rel_1', activatedAt: '2026-12-12T00:00:00Z' }),
      nextCache: sharedNextCache,
      fetchSnapshot: async () => undefined,
      queryObservations: async () => {
        queryCalls += 1;
        return [
          {
            metricId: 'scf-median-wealth-black-nation',
            jurisdictionId: 'US',
            referencePeriod: '2022',
            estimate: 44900,
            source: 'Federal Reserve SCF',
            sourceUrl: 'https://www.federalreserve.gov/',
          },
        ];
      },
    });

  const first = await makeLoader().load();
  const second = await makeLoader().load();
  assert.equal(queryCalls, 1);
  assert.deepEqual(second, first);
});

test('createDataPageIndicatorLoader ignores stale v1 snapshots and preserves current fixture-only series on v2 snapshots', async () => {
  // Stale v1 snapshot without bundleSchemaVersion: 2 must be bypassed so live query runs.
  let queryCalls = 0;
  const staleLoader = createDataPageIndicatorLoader({
    hasConnection: () => true,
    now: () => 1_700_000_000_000,
    fetchSnapshot: async () => ({
      ...DATA_PAGE_INDICATOR_FIXTURE_BUNDLE,
      bundleSchemaVersion: undefined,
    }),
    queryObservations: async () => {
      queryCalls += 1;
      return [];
    },
  });
  const staleRes = await staleLoader.load();
  assert.equal(queryCalls, 1);
  assert.equal(staleRes.bundle.nationalHomeownershipLongArc?.points.at(-1)?.period, '2025');

  // A v2 snapshot must still yield the current fixture-only D-28 (41,807) even if snapshot had an older D-28.
  const v2Loader = createDataPageIndicatorLoader({
    hasConnection: () => true,
    now: () => 1_700_000_000_000,
    fetchSnapshot: async () => ({
      ...DATA_PAGE_INDICATOR_FIXTURE_BUNDLE,
      servedFrom: 'postgres',
      federalDrugSentences: {
        ...DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.federalDrugSentences,
        caption: 'Stale pre-bake snapshot caption without ounce-vs-half-kilogram framing.',
      },
      blackFarmOperators: {
        ...DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.blackFarmOperators!,
        points: [{ period: '2022', values: { black: 32700 } }],
      },
    }),
    queryObservations: async () => {
      throw new Error('should not query when v2 snapshot is valid');
    },
  });
  const v2Res = await v2Loader.load();
  assert.equal(v2Res.bundle.blackFarmOperators?.points.at(-1)?.values.black, 41807);
  assert.equal(
    v2Res.bundle.federalDrugSentences.caption,
    DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.federalDrugSentences.caption,
  );
});
