import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeArchiveDensity } from './archive-density';
import { resolveArchiveDensity, type ArchiveDensityReaders } from './archive-density-source';
import type { ArchiveDensitySummary } from './archive-density';

const ROWS = [
  { jurisdictionState: 'Illinois', eraBuckets: ['1920s', '1930s'] },
  { jurisdictionState: 'IL', eraBuckets: ['1920s'] },
  { locationLabel: 'Tulsa, OK', eraBuckets: ['1920s'] },
  { locationLabel: 'Somewhere unmapped', eraBuckets: ['1650s', 'not-a-decade'] },
];

test('summarizeArchiveDensity counts decades 1790..2020 and states by code, name or suffix', () => {
  const summary = summarizeArchiveDensity(ROWS);
  assert.equal(summary.byDecade.length, 24);
  assert.equal(summary.byDecade[0]!.decade, 1790);
  assert.equal(summary.byDecade.at(-1)!.decade, 2020);
  assert.equal(summary.byDecade.find((d) => d.decade === 1920)?.count, 3);
  assert.equal(summary.byDecade.find((d) => d.decade === 1930)?.count, 1);
  assert.deepEqual(summary.countsByState, { IL: 2, OK: 1 });
});

test('summarizeArchiveDensity stays small enough for the shared data cache', () => {
  const rows = Array.from({ length: 50_000 }, (_, i) => ({
    jurisdictionState: i % 2 ? 'Georgia' : 'NY',
    eraBuckets: [`${1790 + (i % 24) * 10}s`],
  }));
  const bytes = Buffer.byteLength(JSON.stringify(summarizeArchiveDensity(rows)));
  assert.ok(bytes < 4_096, `summary is ${bytes} bytes`);
});

function readers(overrides: Partial<ArchiveDensityReaders> & { catalogCalls?: { n: number } }) {
  const calls = overrides.catalogCalls ?? { n: 0 };
  const stored = new Map<string, ArchiveDensitySummary>();
  const base: ArchiveDensityReaders = {
    release: async () => ({ releaseId: 'rel_1', activatedAt: '2026-12-01T00:00:00Z' }),
    catalog: async () => {
      calls.n += 1;
      return { data: ROWS };
    },
    cache: {
      async get(release, load) {
        const key = `${release.releaseId}|${release.activatedAt}`;
        const hit = stored.get(key);
        if (hit) return hit;
        const loaded = await load();
        if (loaded) stored.set(key, loaded);
        return loaded;
      },
    },
  };
  return { ...base, ...overrides };
}

test('resolveArchiveDensity reads the catalog once per release, then serves the cached summary', async () => {
  const catalogCalls = { n: 0 };
  const r = readers({ catalogCalls });
  const first = await resolveArchiveDensity(r);
  const second = await resolveArchiveDensity(r);
  assert.equal(catalogCalls.n, 1);
  assert.deepEqual(second, first);
  assert.deepEqual(first.countsByState, { IL: 2, OK: 1 });
});

test('resolveArchiveDensity re-reads the catalog when the release changes', async () => {
  const catalogCalls = { n: 0 };
  let releaseId = 'rel_1';
  const r = readers({
    catalogCalls,
    release: async () => ({ releaseId, activatedAt: '2026-12-01T00:00:00Z' }),
  });
  await resolveArchiveDensity(r);
  releaseId = 'rel_2';
  await resolveArchiveDensity(r);
  assert.equal(catalogCalls.n, 2);
});

test('resolveArchiveDensity without a release pointer summarizes directly and skips the cache', async () => {
  let cacheUsed = false;
  const r = readers({
    release: async () => undefined,
    cache: {
      async get() {
        cacheUsed = true;
        return undefined;
      },
    },
  });
  const summary = await resolveArchiveDensity(r);
  assert.equal(cacheUsed, false);
  assert.deepEqual(summary.countsByState, { IL: 2, OK: 1 });
});
