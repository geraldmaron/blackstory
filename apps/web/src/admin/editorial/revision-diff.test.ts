import test from 'node:test';
import assert from 'node:assert/strict';
import type { StoryDraft } from '@repo/schemas';
import { diffStoryRevisions, summarizeBlockForDiff } from './revision-diff';

function makeDraft(overrides: Partial<StoryDraft> = {}): StoryDraft {
  return {
    id: 'story-1',
    slug: 'test-story',
    title: 'Original Title',
    summary: 'Original summary.',
    format: 'chapter',
    layout: 'chapter',
    publishedAt: '2026-12-01',
    eraLabel: '1920–1940',
    placeLabel: 'Chicago, IL',
    tags: ['Redlining'],
    contributors: [{ id: 'neo', name: 'Neo', kind: 'editorial', roles: ['author'] }],
    references: [{ id: 'ref-1', label: 'Primary Source', url: 'https://example.org/1' }],
    relatedEntityIds: [],
    body: [
      { type: 'heading', level: 2, text: '1925' },
      { type: 'paragraph', text: 'The neighborhood boundary shifted east [ref:ref-1].' },
      { type: 'divider' },
    ],
    ...overrides,
  };
}

test('diffStoryRevisions detects metadata changes and block additions/modifications/removals', () => {
  const before = makeDraft();
  const after = makeDraft({
    title: 'Updated Title',
    layout: 'dossier',
    tags: ['Redlining', 'FHA'],
    body: [
      { type: 'heading', level: 2, text: '1925' },
      {
        type: 'paragraph',
        text: 'The neighborhood boundary shifted north after 1925 [ref:ref-1].',
      },
      { type: 'callout', tone: 'context', text: 'Original boundary map filed in 1926.' },
    ],
  });

  const diff = diffStoryRevisions(before, after);
  assert.deepEqual(
    diff.fieldChanges.map((f) => f.field),
    ['title', 'layout', 'tags'],
  );
  assert.equal(diff.summary.unchangedBlocks, 1);
  assert.equal(diff.summary.modifiedBlocks, 1);
  assert.equal(diff.summary.removedBlocks, 1);
  assert.equal(diff.summary.addedBlocks, 1);
});

test('summarizeBlockForDiff describes new Phase 4 editorial blocks clearly', () => {
  assert.match(
    summarizeBlockForDiff({
      type: 'callout',
      tone: 'methodology',
      title: 'Scope',
      text: 'Census tract counts.',
    }),
    /Scope: Census tract counts\. \[methodology\]/,
  );
  assert.match(
    summarizeBlockForDiff({
      type: 'audio',
      url: 'https://example.org/a.mp3',
      title: 'Oral history',
      speaker: 'Witness A',
      credit: 'Archive',
      rightsStatus: 'licensed',
    }),
    /\[Audio\] Oral history \(Witness A\)/,
  );
});
