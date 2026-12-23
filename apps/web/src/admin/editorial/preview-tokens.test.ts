/**
 * Local no-DB guardrail tests for private story preview token input validation (fake data only).
 * Full behavioral valid/expired/revoked/unknown lookup tests live in
 * `editorial.integration.test.ts` and require an isolated `BLACKSTORY_TEST_DATABASE_URL` Postgres
 * instance with the Supabase migration chain applied.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readStoryPreviewByToken } from './preview-tokens';

test('readStoryPreviewByToken rejects empty, whitespace, and oversized fake tokens without DB I/O', async () => {
  assert.equal(await readStoryPreviewByToken(''), null);
  assert.equal(await readStoryPreviewByToken('   \t\n  '), null);
  assert.equal(await readStoryPreviewByToken('x'.repeat(201)), null);
});
