import assert from 'node:assert/strict';
import test from 'node:test';
import { CURATED_DATASETS, loadCuratedDataset } from './ingest-curated-national-rates.ts';

const byId = (fixture: string) => {
  const dataset = CURATED_DATASETS.find((entry) => entry.fixture.startsWith(fixture));
  assert.ok(dataset);
  return new Map(loadCuratedDataset(dataset).map((obs) => [obs.id, obs.estimate]));
};

test('every curated dataset names two places to read its cells, and its rows parse', () => {
  for (const dataset of CURATED_DATASETS) {
    assert.match(dataset.sourceUrl, /^https:\/\//);
    assert.match(dataset.secondSourceUrl, /^https:\/\//);
    assert.notEqual(dataset.sourceUrl, dataset.secondSourceUrl);
    const rows = loadCuratedDataset(dataset);
    assert.ok(rows.length > 0);
    assert.equal(new Set(rows.map((row) => row.id)).size, rows.length, 'one row a metric a year');
  }
});

test('anchor cells match the published tables', () => {
  // BJS Jail Inmates, 2024, Table 10.
  const jail = byId('bjs-jail');
  assert.equal(jail.size, 30);
  // 2014 differs between the 2023 and 2024 editions, so it is not carried.
  assert.equal(jail.get('obs:bjs-jail-rate-black-nation:nation:US:2014'), undefined);
  assert.equal(jail.get('obs:bjs-jail-rate-black-nation:nation:US:2015'), 591);
  assert.equal(jail.get('obs:bjs-jail-rate-black-nation:nation:US:2024'), 566);
  assert.equal(jail.get('obs:bjs-jail-rate-white-nation:nation:US:2024'), 149);
  assert.equal(jail.get('obs:bjs-jail-rate-hispanic-nation:nation:US:2024'), 141);
  // CFPB 2023 Mortgage Market Activity and Trends, Table 4A.
  const denial = byId('cfpb-hmda');
  assert.equal(denial.size, 12);
  assert.equal(denial.get('obs:cfpb-hmda-denial-rate-black-nation:nation:US:2023'), 17.1);
  assert.equal(denial.get('obs:cfpb-hmda-denial-rate-white-nh-nation:nation:US:2023'), 6.8);
  assert.equal(denial.get('obs:cfpb-hmda-denial-rate-black-nation:nation:US:2022'), 16.8);
  assert.equal(denial.get('obs:cfpb-hmda-denial-rate-white-nh-nation:nation:US:2022'), 6.7);
});
