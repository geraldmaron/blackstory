import assert from 'node:assert/strict';
import { test } from 'node:test';
import { archiveRestKinds, joinList } from './archive-opening';

test('archiveRestKinds orders the rest by count with documents last', () => {
  assert.deepEqual(
    archiveRestKinds([
      { id: 'places', count: 90 },
      { id: 'sources', count: 40 },
      { id: 'events', count: 20 },
      { id: 'people', count: 30 },
      { id: 'organizations', count: 0 },
    ]),
    ['people', 'events', 'the documents themselves'],
  );
});

test('archiveRestKinds is null unless places are the largest kind', () => {
  assert.equal(
    archiveRestKinds([
      { id: 'places', count: 5 },
      { id: 'people', count: 9 },
    ]),
    null,
  );
  assert.equal(archiveRestKinds([{ id: 'people', count: 9 }]), null);
});

test('joinList', () => {
  assert.equal(joinList(['a']), 'a');
  assert.equal(joinList(['a', 'b', 'c']), 'a, b and c');
});
