import test from 'node:test';
import assert from 'node:assert/strict';
import {
  storyDraftSchema,
  editorialContributorMutationSchema,
  editorialTagMutationSchema,
  editorialMediaAssetSchema,
} from './editorial.js';
import {
  publicStoryProjectionSchema,
  publicContributorProjectionSchema,
  publicTagProjectionSchema,
  collectStoryCitationIssues,
} from './public-stories.js';
const base = {
  id: 'draft',
  slug: 'working-draft',
  title: '',
  summary: '',
  eraLabel: '',
  placeLabel: '',
  publishedAt: '2026-10-14',
  kind: 'story',
  tags: [],
  relatedEntityIds: [],
  contributors: [],
  references: [{ id: 'source-1', label: '', url: 'unfinished' }],
};
test('unfinished typed fields survive draft persistence but fail publication', () => {
  const blocks = [
    { type: 'paragraph', text: '' },
    { type: 'heading', level: 2, text: '' },
    { type: 'list', style: 'bullet', items: [] },
    { type: 'pullquote', text: '', anchors: [] },
    { type: 'figure', packetId: '', caption: '', anchors: [] },
    { type: 'stat', packetId: '', kind: 'observation', refId: '' },
    { type: 'primaryDocument', packetId: '', refId: '' },
    { type: 'timeline', packetId: '' },
    { type: 'mapInset', entityId: '' },
    {
      type: 'dispute',
      label: '',
      sideA: { sourceLabel: '', claim: '' },
      sideB: { sourceLabel: '', claim: '' },
    },
    { type: 'image', image: { url: '', alt: '', credit: '', rightsStatus: 'public_domain' } },
  ];
  const draft = storyDraftSchema.parse({ ...base, body: blocks });
  assert.deepEqual(draft.body, blocks);
  assert.equal(draft.references[0]!.url, 'unfinished');
  assert.equal(
    publicStoryProjectionSchema.safeParse({ ...draft, releaseId: 'preview' }).success,
    false,
  );
  assert.equal(
    storyDraftSchema.safeParse({
      ...base,
      body: [{ type: 'html', html: '<script>alert(1)</script>' }],
    }).success,
    false,
  );
});
test('public contributor snapshots contain roles and no account identifiers', () => {
  const parsed = publicStoryProjectionSchema.parse({
    ...base,
    releaseId: 'test',
    title: 'A title',
    summary: 'A summary',
    eraLabel: 'A period',
    placeLabel: 'A place',
    body: [{ type: 'paragraph', text: 'A paragraph' }],
    references: [],
    contributors: [
      {
        id: 'gerald-dagher',
        name: 'Gerald Dagher',
        kind: 'person',
        roles: ['author'],
        userId: 'private',
      },
      { id: 'neo', name: 'Neo', kind: 'editorial', roles: ['author', 'editor'] },
    ],
  });
  assert.deepEqual(
    parsed.contributors.map((c) => c.name),
    ['Gerald Dagher', 'Neo'],
  );
  assert.equal('userId' in parsed.contributors[0]!, false);
});

test('contributor mutations reject coercible account-link flags and invalid biographies', () => {
  const profile = { id: 'gerald-dagher', name: 'Gerald Dagher', kind: 'person', biography: '' };
  assert.equal(
    editorialContributorMutationSchema.safeParse({ ...profile, linkToMe: 'false' }).success,
    false,
  );
  assert.equal(
    editorialContributorMutationSchema.safeParse({ ...profile, biography: 123 }).success,
    false,
  );
  assert.equal(
    editorialContributorMutationSchema.safeParse({ ...profile, linkToMe: true }).success,
    true,
  );
});

test('multi-layout stories, new blocks, extended contributor roles and inline citation checks validate cleanly', () => {
  const story = publicStoryProjectionSchema.parse({
    ...base,
    releaseId: 'rel_test',
    format: 'chapter',
    layout: 'visual_essay',
    layoutConfig: { coverPosture: 'split', showToc: false, accentMode: 'obsidian' },
    title: 'Visual Essay Fixture',
    summary: 'Controlled visual essay fixture.',
    eraLabel: '1920–1940',
    placeLabel: 'Harlem, New York',
    tags: ['Harlem Renaissance', 'Photography'],
    references: [{ id: 'loc-1', label: 'Library of Congress', url: 'https://www.loc.gov/' }],
    contributors: [
      { id: 'gerald-dagher', name: 'Gerald Dagher', kind: 'person', roles: ['author'] },
      { id: 'ada-okafor', name: 'Ada Okafor', kind: 'person', roles: ['author', 'fact_checker'] },
      { id: 'neo', name: 'Neo', kind: 'editorial', roles: ['researcher', 'visual_editor'] },
    ],
    body: [
      {
        type: 'callout',
        tone: 'context',
        title: 'Archival note',
        text: 'Preserved from the original folio. [ref:loc-1]',
        width: 'wide',
      },
      {
        type: 'mediaText',
        position: 'right',
        image: {
          url: 'https://example.org/photo.jpg',
          alt: 'Archival plate',
          credit: 'Library of Congress',
          rightsStatus: 'public_domain',
        },
        heading: 'Studio portrait',
        text: 'Taken in 1928. [ref:loc-1]',
        width: 'wide',
      },
      {
        type: 'gallery',
        columns: 2,
        items: [
          {
            image: {
              url: 'https://example.org/a.jpg',
              alt: 'Plate A',
              credit: 'Library of Congress',
              rightsStatus: 'public_domain',
            },
          },
          {
            image: {
              url: 'https://example.org/b.jpg',
              alt: 'Plate B',
              credit: 'Library of Congress',
              rightsStatus: 'public_domain',
            },
          },
        ],
        width: 'full',
      },
      {
        type: 'audio',
        url: 'https://example.org/interview.mp3',
        title: 'Oral history excerpt',
        speaker: 'Witness A',
        durationLabel: '03:14',
        credit: 'Oral History Archive',
        rightsStatus: 'licensed',
      },
    ],
  });
  assert.equal(story.layout, 'visual_essay');
  assert.equal(story.layoutConfig?.coverPosture, 'split');
  assert.deepEqual(collectStoryCitationIssues(story), []);

  // Callout citing an unknown ref is caught by citation integrity.
  const issues = collectStoryCitationIssues({
    ...story,
    body: [{ type: 'callout', tone: 'note', text: 'Uncited ref [ref:missing-ref]' }],
  });
  assert.equal(
    issues.some((i) => i.kind === 'unknown_reference' && i.refId === 'missing-ref'),
    true,
  );
});

test('rich contributor profiles, canonical tags and media asset contracts validate', () => {
  const contributor = editorialContributorMutationSchema.parse({
    id: 'gerald-dagher',
    name: 'Gerald Dagher',
    kind: 'person',
    displayTitle: 'Founder & Editor',
    shortBio: 'Building BlackStory.',
    biography: 'Full biography here.',
    location: 'Atlanta, GA',
    links: [{ label: 'Website', url: 'https://blackstory.org' }],
    isPublic: true,
    linkToMe: true,
  });
  assert.equal(contributor.displayTitle, 'Founder & Editor');

  const publicContributor = publicContributorProjectionSchema.parse({
    id: contributor.id,
    name: contributor.name,
    kind: contributor.kind,
    displayTitle: contributor.displayTitle,
    shortBio: contributor.shortBio,
    biography: contributor.biography,
    location: contributor.location,
    links: contributor.links,
    expertiseTags: [{ slug: 'civil-rights', label: 'Civil Rights' }],
    userId: 'must-be-stripped',
  });
  assert.equal('userId' in publicContributor, false);

  const tagMutation = editorialTagMutationSchema.parse({
    slug: 'great-migration',
    label: 'Great Migration',
    category: 'movement',
    aliases: ['The Great Migration'],
    featured: true,
  });
  assert.equal(tagMutation.featured, true);

  const publicTag = publicTagProjectionSchema.parse({
    id: '00000000-0000-4000-8000-000000000201',
    ...tagMutation,
  });
  assert.equal(publicTag.slug, 'great-migration');

  const asset = editorialMediaAssetSchema.parse({
    id: '00000000-0000-4000-8000-000000000101',
    title: 'Archival Photograph',
    altText: 'Street scene in 1924',
    contentType: 'image/jpeg',
    objectPath: 'library/abc/file',
    contentHash: 'a'.repeat(64),
    byteLength: 4096,
    credit: 'Library of Congress',
    rightsStatus: 'public_domain',
    createdAt: '2026-12-17T20:00:00.000Z',
  });
  assert.deepEqual(asset.tagIds, []);
});
