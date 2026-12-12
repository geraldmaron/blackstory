import assert from 'node:assert/strict';
import { test } from 'node:test';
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
