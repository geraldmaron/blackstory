import assert from 'node:assert/strict';
import { test } from 'node:test';
import { secondaryFor } from './CommandBarSearch';

test('a suggestion says what the record is and the state it stands in', () => {
  assert.equal(secondaryFor({ kind: 'place', jurisdictionState: 'Virginia' }), 'place · Virginia');
  assert.equal(secondaryFor({ kind: 'person' }), 'person');
  assert.equal(secondaryFor({ jurisdictionState: '' }), undefined);
});
