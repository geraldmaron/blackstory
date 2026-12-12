import assert from 'node:assert/strict';
import { test } from 'node:test';
import type pg from 'pg';
import {
  buildDataPageIndicatorsSnapshot,
  DATA_PAGE_INDICATOR_SNAPSHOT_NAME,
  writeDataPageIndicatorsSnapshot,
} from './build-data-page-indicators-snapshot.ts';

test('buildDataPageIndicatorsSnapshot merges observations with stable contentHash', async () => {
  const fakePool = {
    async query() {
      return {
        rows: [
          {
            metric_id: 'scf-median-wealth-black-nation',
            jurisdiction_id: 'US',
            reference_period: '2022',
            estimate: '44900',
            source: 'Federal Reserve SCF',
            source_url: 'https://www.federalreserve.gov/',
          },
        ],
      };
    },
  } as unknown as pg.Pool;

  const first = await buildDataPageIndicatorsSnapshot(fakePool, () => '2026-12-12T00:00:00.000Z');
  const second = await buildDataPageIndicatorsSnapshot(fakePool, () => '2026-12-13T00:00:00.000Z');
  assert.equal(first.rowCount, 1);
  assert.equal(first.snapshot.servedFrom, 'postgres');
  assert.equal(first.snapshot.contentHash, second.snapshot.contentHash);
});

test('writeDataPageIndicatorsSnapshot skips write when contentHash matches', async () => {
  const queries: string[] = [];
  const fakePool = {
    async query(sql: string) {
      queries.push(sql);
      if (sql.includes('SELECT payload')) {
        return { rows: [{ payload: { contentHash: 'same-hash' } }] };
      }
      return { rows: [] };
    },
  } as unknown as pg.Pool;

  const outcome = await writeDataPageIndicatorsSnapshot(fakePool, {
    contentHash: 'same-hash',
  } as Parameters<typeof writeDataPageIndicatorsSnapshot>[1]);
  assert.equal(outcome, 'unchanged');
  assert.equal(queries.length, 1);
  assert.equal(DATA_PAGE_INDICATOR_SNAPSHOT_NAME, 'dataPageIndicatorSeries');
});
