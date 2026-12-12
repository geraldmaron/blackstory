import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shortName } from './NightWhere';

test('the short bar keeps a place whole by its first part', () => {
  assert.equal(shortName('New Bern, North Carolina'), 'New Bern');
  assert.equal(shortName('United States'), 'U.S.');
  assert.equal(shortName('Virginia'), 'Virginia');
});
