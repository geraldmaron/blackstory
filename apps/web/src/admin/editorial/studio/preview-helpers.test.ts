import test from 'node:test';
import assert from 'node:assert/strict';
import type { StoryDraft } from '@repo/schemas';
import { publicStoryProjectionSchema } from '@repo/schemas/public-stories';
import { sanitizeDraftForPreview } from './preview-helpers';

test('sanitizeDraftForPreview keeps complete drafts intact and falls back gracefully on incomplete drafts', () => {
  const incomplete: StoryDraft = {
    id: 'story-1',
    slug: 'Draft With Spaces',
    title: '',
    summary: '',
    format: 'chapter',
    layout: 'dossier',
    layoutConfig: { heroStyle: 'split', showReadingTime: true, accentMode: 'paper' },
    publishedAt: 'bad-date',
    eraLabel: '',
    placeLabel: '',
    tags: ['Redlining'],
    relatedEntityIds: [],
    contributors: [],
    references: [{ id: 'bad', label: '', url: 'not-a-url' }],
    body: [
      { type: 'callout', tone: 'context', title: 'Scope', text: 'Complete note.' },
      { type: 'image', image: { url: '', alt: '', credit: '', rightsStatus: 'public_domain' } },
    ],
  };

  const res = sanitizeDraftForPreview(incomplete, publicStoryProjectionSchema);
  assert.equal(res.partial, true);
  assert.equal(res.doc.slug, 'preview-draft');
  assert.equal(res.doc.title, 'Untitled story');
  assert.equal(res.doc.layout, 'dossier');
  assert.equal(res.doc.body.length, 1);
  assert.equal(res.doc.body[0]?.type, 'callout');
  assert.equal(res.doc.references.length, 0);
});
