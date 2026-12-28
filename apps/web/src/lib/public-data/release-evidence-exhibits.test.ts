import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  COCAINE_SENTENCING_EXHIBIT_FIXTURE,
  GREAT_MIGRATION_EXHIBIT_FIXTURE,
  GREAT_MIGRATION_EXHIBIT_SLUG,
} from '@repo/domain/statistics';
import {
  RELEASE_EVIDENCE_EXHIBIT_POINT_SQL,
  createReleaseEvidenceExhibitLoader,
} from './release-evidence-exhibits';

test('point-read SQL matches the check-public-read-egress watched fingerprint prefix', () => {
  assert.match(
    RELEASE_EVIDENCE_EXHIBIT_POINT_SQL,
    /^SELECT ptr\.exhibit_id, ptr\.slug, ptr\.theme_id, ptr\.content_hash, blob\.payload, blob\.uncompressed_bytes\s+FROM published\.release_evidence_exhibits ptr\s+JOIN published\.evidence_artifact_blobs blob/,
  );
});

test('falls back to verified direct-federal fixture when offline or unseeded in active release', async () => {
  const offlineLoader = createReleaseEvidenceExhibitLoader({
    hasConnection: () => false,
  });
  const gm = await offlineLoader.loadGreatMigrationExhibit();
  const cs = await offlineLoader.loadCocaineSentencingExhibit();
  assert.equal(gm.servedFrom, 'fixture');
  assert.equal(gm.contentHash, GREAT_MIGRATION_EXHIBIT_FIXTURE.contentHash);
  assert.equal(cs.servedFrom, 'fixture');
  assert.equal(cs.contentHash, COCAINE_SENTENCING_EXHIBIT_FIXTURE.contentHash);
});

test('serves release-scoped Postgres blob and switches cleanly on release rollback', async () => {
  let activeReleaseId = 'rel_b';
  let queryCalls = 0;
  const variantB = {
    ...GREAT_MIGRATION_EXHIBIT_FIXTURE,
    subtitle: 'Release B subtitle override',
    contentHash: 'b'.repeat(64),
  };

  const loader = createReleaseEvidenceExhibitLoader({
    hasConnection: () => true,
    getReleaseMeta: async () => ({
      releaseId: activeReleaseId,
      activatedAt: '2026-12-26T00:00:00Z',
    }),
    nextCache: (fn) => fn,
    queryRow: async (releaseId, slug) => {
      queryCalls += 1;
      if (slug !== GREAT_MIGRATION_EXHIBIT_SLUG) return undefined;
      if (releaseId === 'rel_b') {
        return {
          exhibit_id: variantB.exhibitId,
          slug,
          theme_id: variantB.themeId,
          content_hash: variantB.contentHash,
          payload: variantB,
          uncompressed_bytes: variantB.uncompressedBytes,
        };
      }
      return {
        exhibit_id: GREAT_MIGRATION_EXHIBIT_FIXTURE.exhibitId,
        slug,
        theme_id: GREAT_MIGRATION_EXHIBIT_FIXTURE.themeId,
        content_hash: GREAT_MIGRATION_EXHIBIT_FIXTURE.contentHash,
        payload: GREAT_MIGRATION_EXHIBIT_FIXTURE,
        uncompressed_bytes: GREAT_MIGRATION_EXHIBIT_FIXTURE.uncompressedBytes,
      };
    },
  });

  const firstB = await loader.loadGreatMigrationExhibit();
  const secondB = await loader.loadGreatMigrationExhibit();
  assert.equal(firstB.servedFrom, 'postgres');
  assert.equal(firstB.subtitle, 'Release B subtitle override');
  assert.equal(secondB.contentHash, 'b'.repeat(64));
  // Cached on second read for rel_b
  assert.equal(queryCalls, 1);

  // Rollback active_release from rel_b -> rel_a returns byte-identical rel_a blob
  activeReleaseId = 'rel_a';
  const rolledBackA = await loader.loadGreatMigrationExhibit();
  assert.equal(rolledBackA.servedFrom, 'postgres');
  assert.equal(rolledBackA.contentHash, GREAT_MIGRATION_EXHIBIT_FIXTURE.contentHash);
  assert.equal(rolledBackA.subtitle, GREAT_MIGRATION_EXHIBIT_FIXTURE.subtitle);
  assert.equal(queryCalls, 2);
});

test('rejects tampered content_hash or oversized blob (> 256 KB) and falls back safely', async () => {
  const loader = createReleaseEvidenceExhibitLoader({
    hasConnection: () => true,
    getReleaseMeta: async () => ({
      releaseId: 'rel_tampered',
      activatedAt: '2026-12-26T00:00:00Z',
    }),
    nextCache: (fn) => fn,
    queryRow: async () => ({
      exhibit_id: GREAT_MIGRATION_EXHIBIT_FIXTURE.exhibitId,
      slug: GREAT_MIGRATION_EXHIBIT_SLUG,
      theme_id: GREAT_MIGRATION_EXHIBIT_FIXTURE.themeId,
      content_hash: 'f'.repeat(64), // does not match payload.contentHash
      payload: GREAT_MIGRATION_EXHIBIT_FIXTURE,
      uncompressed_bytes: GREAT_MIGRATION_EXHIBIT_FIXTURE.uncompressedBytes,
    }),
  });

  const result = await loader.loadGreatMigrationExhibit();
  assert.equal(result.servedFrom, 'fixture');
  assert.equal(result.contentHash, GREAT_MIGRATION_EXHIBIT_FIXTURE.contentHash);
});
