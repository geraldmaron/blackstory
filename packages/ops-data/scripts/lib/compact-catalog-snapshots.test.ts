import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PublicSearchProjectionDoc } from '@repo/schemas';
import {
  buildArchiveSummarySnapshot,
  buildPlaceSlugIndexSnapshot,
} from './compact-catalog-snapshots.ts';

function doc(
  id: string,
  displayName: string,
  kind: PublicSearchProjectionDoc['kind'],
  extra: Partial<PublicSearchProjectionDoc> = {},
): PublicSearchProjectionDoc {
  return {
    id,
    releaseId: 'rel_test',
    displayName,
    nameLower: displayName.toLowerCase(),
    aliases: [],
    topics: [],
    kind,
    status: 'published',
    relatedCount: 0,
    claimCount: 1,
    ...extra,
  } as PublicSearchProjectionDoc;
}

test('buildPlaceSlugIndexSnapshot resolves current names over aliases and flags collisions', () => {
  const snapshot = buildPlaceSlugIndexSnapshot({
    releaseId: 'rel_test',
    generatedAt: '2026-12-12T00:00:00.000Z',
    searchDocs: [
      doc('ent_dunbar_school_001', 'Dunbar High School', 'school'),
      doc('ent_dunbar_other_002', 'Dunbar High School', 'school'),
      doc('ent_old_alias', 'New Name Hall', 'place', { aliases: ['Old Name Hall'] }),
      doc('ent_apollo_001', 'Apollo Theater', 'place'),
    ],
  });

  // Stand allowlist id wins the bare collision slug and marks the slug colliding.
  assert.equal(snapshot.slugToId['dunbar-high-school'], 'ent_dunbar_school_001');
  assert.deepEqual(snapshot.collidingSlugs, ['dunbar-high-school']);
  assert.equal(snapshot.slugToId['apollo-theater'], 'ent_apollo_001');
  assert.equal(snapshot.slugToId['old-name-hall'], 'ent_old_alias');
});

test('buildArchiveSummarySnapshot aggregates states and decades accurately', () => {
  const summary = buildArchiveSummarySnapshot({
    releaseId: 'rel_test',
    generatedAt: '2026-12-12T00:00:00.000Z',
    searchDocs: [
      doc('ent_1', 'One', 'place', {
        jurisdictionState: 'Illinois',
        eraBuckets: ['1920s', '1930s'],
      }),
      doc('ent_2', 'Two', 'place', { jurisdictionState: 'IL', eraBuckets: ['1920s'] }),
      doc('ent_3', 'Three', 'place', { jurisdictionState: 'GA', eraBuckets: ['1960s'] }),
    ],
  });

  assert.equal(summary.totalAll, 3);
  assert.equal(summary.byState.IL, 2);
  assert.equal(summary.byState.GA, 1);
  assert.equal(summary.byDecade['1920'], 2);
  assert.equal(summary.byDecade['1930'], 1);
  assert.equal(summary.byDecade['1960'], 1);
});
