import assert from 'node:assert/strict';
import { test } from 'node:test';
import { documentLinks } from './document-links';

const doc = {
  type: 'primaryDocument',
  refId: 'art_savannah_colloquy_1865',
  packetId: 'minutes',
} as const;
const heading = {
  type: 'heading',
  text: '1865 · The promise, and the reversal',
  level: 2,
} as const;
const current = {
  slug: 'the-count',
  title: 'The Count',
  format: 'chapter' as const,
  body: [heading, doc],
};
const other = { ...current, slug: 'the-gap-that-never-closed', title: 'The Gap That Never Closed' };

test('a shared document links to the other chapter only for the same packet and artifact', () => {
  const links = documentLinks(current, [current, other]);
  assert.equal(
    links.get(doc.refId)?.href,
    '/stories/the-gap-that-never-closed#document-art_savannah_colloquy_1865',
  );
  assert.equal(links.get(doc.refId)?.heading, heading.text);
  assert.equal(
    documentLinks(current, [
      current,
      { ...other, body: [heading, { ...doc, packetId: 'different' }] },
    ]).size,
    0,
  );
  assert.equal(documentLinks(current, [{ ...other, format: 'entry' }]).size, 0);
  assert.equal(documentLinks(current, [{ ...other, body: [heading] }]).size, 0);
});
