import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  escapeIlikePattern,
  normalizeAdminSearchQuery,
  searchAdminWorkspace,
} from './global-search';

test('normalizeAdminSearchQuery trims whitespace and bounds length', () => {
  assert.equal(normalizeAdminSearchQuery('  Harlem  '), 'Harlem');
  assert.equal(normalizeAdminSearchQuery(null), '');
  assert.equal(normalizeAdminSearchQuery('a'.repeat(200)).length, 120);
});

test('escapeIlikePattern escapes wildcards and backslashes', () => {
  assert.equal(escapeIlikePattern('100%_test\\path'), '100\\%\\_test\\\\path');
});

test('searchAdminWorkspace returns empty immediately for queries shorter than 2 chars', async () => {
  assert.deepEqual(await searchAdminWorkspace(''), []);
  assert.deepEqual(await searchAdminWorkspace('a'), []);
  assert.deepEqual(await searchAdminWorkspace('   '), []);
});
