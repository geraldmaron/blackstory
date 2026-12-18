/**
 * Tests for discovery campaign runs desk view helpers.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  computeYieldBar,
  discoveryStatusTone,
  formatSurvivorCount,
  shouldShowSurvivorsColumn,
  summarizeDiscoveryRuns,
} from './discovery-runs-view';

test('shouldShowSurvivorsColumn is true when the row type includes survivors', () => {
  assert.equal(shouldShowSurvivorsColumn([]), true);
  assert.equal(shouldShowSurvivorsColumn([{}]), true);
  assert.equal(shouldShowSurvivorsColumn([{ survivors: 3 }]), true);
});

test('formatSurvivorCount renders dash for missing values', () => {
  assert.equal(formatSurvivorCount(undefined), '—');
  assert.equal(formatSurvivorCount(12), '12');
});

test('discoveryStatusTone maps campaign statuses semantically', () => {
  assert.equal(discoveryStatusTone('completed'), 'success');
  assert.equal(discoveryStatusTone('running'), 'accent');
  assert.equal(discoveryStatusTone('failed'), 'danger');
  assert.equal(discoveryStatusTone('partial'), 'warning');
  assert.equal(discoveryStatusTone(undefined), 'muted');
});

test('computeYieldBar calculates yield and progress bars from numeric totals', () => {
  const yieldBar = computeYieldBar({ survivors: 25, itemsProcessed: 100, itemsExpected: 100 });
  assert.equal(yieldBar?.percent, 25);
  assert.equal(yieldBar?.isProgress, false);

  const progressBar = computeYieldBar({ itemsProcessed: 40, itemsExpected: 80 });
  assert.equal(progressBar?.percent, 50);
  assert.equal(progressBar?.isProgress, true);

  assert.equal(computeYieldBar({}), null);
});

test('summarizeDiscoveryRuns aggregates loaded rows cleanly', () => {
  const summary = summarizeDiscoveryRuns([
    { status: 'completed', survivors: 10, itemsProcessed: 50 },
    { status: 'failed', survivors: 0, itemsProcessed: 5 },
    { status: 'completed', survivors: 4, itemsProcessed: 20 },
  ]);
  assert.deepEqual(summary, {
    totalRuns: 3,
    completedRuns: 2,
    failedRuns: 1,
    totalSurvivors: 14,
    totalProcessed: 75,
  });
});
