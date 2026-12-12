import assert from 'node:assert/strict';
import test from 'node:test';
import { termSpans } from './term-spans';

test('termSpans reads one span per term from an era label', () => {
  assert.deepEqual(termSpans('1789–1797', 2026), [[1789, 1797]]);
  assert.deepEqual(termSpans('1885–1889, 1893-1897', 2026), [
    [1885, 1889],
    [1893, 1897],
  ]);
  assert.deepEqual(termSpans('2025–present', 2026), [[2025, 2026]]);
  assert.deepEqual(termSpans('1841', 2026), [[1841, 1841]]);
  assert.deepEqual(termSpans('Early republic', 2026), []);
});
