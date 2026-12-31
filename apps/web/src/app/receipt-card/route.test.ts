import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GET } from './route';

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

test('GET /receipt-card renders real 1200x630 PNGs for worst-case handbook check and fact entries', async () => {
  for (const id of [
    'rc-hbcu-funding-ledger',
    'rc-social-security-1935',
    'fact-toni-morrison-1993',
  ]) {
    const res = await GET(new Request(`http://localhost:3048/receipt-card?type=handbook&id=${id}`));
    assert.equal(res.status, 200, id);
    assert.equal(res.headers.get('content-type'), 'image/png', id);
    assert.equal(res.headers.get('cross-origin-resource-policy'), 'cross-origin', id);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff', id);
    assert.match(res.headers.get('cache-control') ?? '', /s-maxage=3600/, id);
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.ok(bytes.length > 10_000, `expected non-trivial PNG for ${id}, got ${bytes.length}`);
    assert.deepEqual(bytes.subarray(0, 8), PNG_MAGIC, `expected PNG signature for ${id}`);
  }
});

test('GET /receipt-card hard-excludes /memorial and memorial-linked IDs (case-insensitive) with 403 no-store', async () => {
  for (const qs of [
    'path=/memorial',
    'path=%252fmemorial',
    'type=memorial',
    'type=entity&id=ent_emmett_till_001',
    'type=entity&id=ENT_EMMETT_TILL_001',
    'type=entity&id=LYNCHING_ELIAS_CLAYTON_DULUTH_MINNESOTA',
  ]) {
    const res = await GET(new Request(`http://localhost:3048/receipt-card?${qs}`));
    assert.equal(res.status, 403, qs);
    assert.equal(res.headers.get('cache-control'), 'private, no-store', qs);
  }
});
