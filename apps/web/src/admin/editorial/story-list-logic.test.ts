import test from 'node:test';
import assert from 'node:assert/strict';
import type { StoryListRow } from './store';
import { filterStoryListRows, resolveStoryDriftStatus } from './story-list-logic';

function makeRow(overrides: Partial<StoryListRow> = {}): StoryListRow {
  return {
    id: 'story-1',
    slug: 'sample-story',
    title: 'Sample Story',
    summary: 'Summary copy.',
    status: 'draft',
    format: 'chapter',
    layout: 'chapter',
    revision: 2,
    row_updated_at: '2026-12-17T12:00:00Z',
    scheduled_publish_at: null,
    tags: ['Redlining'],
    contributors: [{ id: 'gerald-dagher', name: 'Gerald Dagher', roles: ['author'] }],
    is_live: false,
    active_public_release_id: null,
    published_revision: null,
    has_unreleased_changes: false,
    ...overrides,
  };
}

test('resolveStoryDriftStatus classifies live, drifted, scheduled, draft, and archived rows', () => {
  assert.equal(resolveStoryDriftStatus(makeRow({ status: 'archived', is_live: true })), 'archived');
  assert.equal(
    resolveStoryDriftStatus(
      makeRow({ status: 'draft', is_live: true, has_unreleased_changes: true }),
    ),
    'unpublished_changes',
  );
  assert.equal(
    resolveStoryDriftStatus(makeRow({ status: 'published', is_live: true })),
    'live_in_sync',
  );
  assert.equal(
    resolveStoryDriftStatus(
      makeRow({ status: 'review', scheduled_publish_at: '2026-12-20T14:00:00Z' }),
    ),
    'scheduled',
  );
  assert.equal(resolveStoryDriftStatus(makeRow()), 'draft_only');
});

test('filterStoryListRows filters by query, status, layout, contributor, and tag', () => {
  const rows = [
    makeRow({
      id: '1',
      slug: 'a',
      layout: 'dossier',
      tags: ['Housing'],
      is_live: true,
      has_unreleased_changes: true,
    }),
    makeRow({
      id: '2',
      slug: 'b',
      title: 'Visual Folio',
      layout: 'visual_essay',
      tags: ['Photography'],
      contributors: [{ id: 'neo', name: 'Neo', roles: ['visual_editor'] }],
    }),
    makeRow({ id: '3', slug: 'c', status: 'archived', layout: 'entry' }),
  ];

  assert.deepEqual(
    filterStoryListRows(rows, {
      query: '',
      status: 'active',
      layout: 'all',
      contributorId: 'all',
      tag: 'all',
    }).map((r) => r.id),
    ['1', '2'],
  );

  assert.deepEqual(
    filterStoryListRows(rows, {
      query: '',
      status: 'unpublished_changes',
      layout: 'dossier',
      contributorId: 'gerald-dagher',
      tag: 'Housing',
    }).map((r) => r.id),
    ['1'],
  );

  assert.deepEqual(
    filterStoryListRows(rows, {
      query: 'neo',
      status: 'active',
      layout: 'visual_essay',
      contributorId: 'neo',
      tag: 'Photography',
    }).map((r) => r.id),
    ['2'],
  );
});
