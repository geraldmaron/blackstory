import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  mergeStagedSnapshots,
  overlayMissingSeedSnapshots,
  seedLegalCatalog,
} from './public-source';

const [first, second] = seedLegalCatalog().snapshots;

test('a staged snapshot replaces the release one with the same id and adds new ones', () => {
  const staged = { ...first!, title: 'Staged title' };
  const added = { ...second!, id: 'staged-new', slug: 'staged-new' };
  const merged = mergeStagedSnapshots([first, second], [staged, added]);
  assert.equal(merged.find((doc) => doc.id === first!.id)?.title, 'Staged title');
  assert.equal(merged.filter((doc) => doc.id === first!.id).length, 1);
  assert.ok(merged.some((doc) => doc.id === 'staged-new'));
  assert.ok(merged.some((doc) => doc.id === second!.id));
});

test('a malformed staged document is ignored and the release stays whole', () => {
  const merged = mergeStagedSnapshots([first], [{ id: 5 }, null, 'x']);
  assert.deepEqual(merged, [first]);
});

test('overlayMissingSeedSnapshots keeps released payloads first and appends newly curated seed laws', () => {
  const released = [{ ...first!, title: 'Frozen release title' }];
  const overlaid = overlayMissingSeedSnapshots(released, [first!, second!]);
  assert.equal(overlaid.length, 2);
  assert.equal(overlaid[0]?.title, 'Frozen release title');
  assert.equal(overlaid[1]?.id, second!.id);
});
