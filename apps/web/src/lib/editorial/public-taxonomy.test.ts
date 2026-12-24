import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PublicStoryListItemDoc, PublicTagProjectionDoc } from '@repo/schemas';
import {
  contributorRoleLabels,
  findPublicTagMatch,
  resolveContributorAvatarUrl,
  resolvePublicTagSlug,
  slugifyPublicTag,
  storiesForContributor,
} from './public-taxonomy';

function makeStory(overrides: Partial<PublicStoryListItemDoc>): PublicStoryListItemDoc {
  return {
    id: overrides.id ?? 'st-1',
    releaseId: 'rel-1',
    slug: overrides.slug ?? 'sample-story',
    format: overrides.format ?? 'chapter',
    title: overrides.title ?? 'Sample story',
    summary: overrides.summary ?? 'Sample summary for testing public taxonomy helpers.',
    publishedAt: overrides.publishedAt ?? '2026-06-01',
    eraLabel: overrides.eraLabel ?? 'Reconstruction',
    placeLabel: overrides.placeLabel ?? 'Atlanta, Georgia',
    tags: overrides.tags ?? [],
    contributors: overrides.contributors ?? [],
    ...overrides,
  };
}

describe('public-taxonomy helpers', () => {
  it('labels co-authors when more than one author is credited on a story', () => {
    assert.deepEqual(contributorRoleLabels({ roles: ['author'] }, 1), ['Author']);
    assert.deepEqual(contributorRoleLabels({ roles: ['author'] }, 2), ['Co-author']);
    assert.deepEqual(contributorRoleLabels({ roles: ['author', 'researcher'] }, 2), [
      'Co-author',
      'Researcher',
    ]);
    assert.deepEqual(contributorRoleLabels({ roles: ['fact_checker', 'visual_editor'] }, 1), [
      'Fact-checker',
      'Visual editor',
    ]);
  });

  it('matches co-authored stories and implicit Neo credits cleanly', () => {
    const stories: PublicStoryListItemDoc[] = [
      makeStory({
        id: 'st-1',
        slug: 'coauthored-chapter',
        publishedAt: '2026-08-01',
        contributors: [
          { id: 'gerald-dagher', name: 'Gerald Dagher', kind: 'person', roles: ['author'] },
          { id: 'maya-cole', name: 'Maya Cole', kind: 'person', roles: ['author', 'researcher'] },
        ],
      }),
      makeStory({
        id: 'st-2',
        slug: 'implicit-neo-story',
        publishedAt: '2026-07-01',
        contributors: [],
      }),
    ];

    const geraldCredits = storiesForContributor('gerald-dagher', stories);
    assert.equal(geraldCredits.length, 1);
    assert.equal(geraldCredits[0]?.isCoauthored, true);
    assert.deepEqual(geraldCredits[0]?.roleLabels, ['Co-author']);

    const neoCredits = storiesForContributor('neo', stories);
    assert.equal(neoCredits.length, 1);
    assert.equal(neoCredits[0]?.story.slug, 'implicit-neo-story');
  });

  it('matches canonical tags by slug, label, or alias', () => {
    const tags: PublicTagProjectionDoc[] = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        slug: 'school-segregation',
        label: 'School Segregation',
        description: '',
        category: 'subject',
        aliases: ['Jim Crow Schools', 'segregated_schools'],
        featured: true,
      },
    ];

    assert.equal(slugifyPublicTag('School_Segregation!'), 'school-segregation');
    assert.equal(findPublicTagMatch('Jim Crow Schools', tags)?.slug, 'school-segregation');
    assert.equal(resolvePublicTagSlug('segregated_schools', tags), 'school-segregation');
    assert.equal(resolvePublicTagSlug('Brand New Topic', tags), 'brand-new-topic');
  });

  it('resolves contributor avatars from CMS first, then verified local portrait, never fake initials', () => {
    assert.equal(
      resolveContributorAvatarUrl('gerald-dagher', undefined),
      '/brand/gerald-dagher-avatar.webp',
    );
    assert.equal(
      resolveContributorAvatarUrl('gerald-dagher', {
        url: 'https://cdn.example.com/custom.webp',
        alt: 'Gerald',
        credit: 'Studio',
        rightsStatus: 'licensed',
      }),
      'https://cdn.example.com/custom.webp',
    );
    assert.equal(resolveContributorAvatarUrl('guest-author', undefined), null);
  });
});
