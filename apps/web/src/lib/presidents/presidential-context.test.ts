import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PublicStoryProjectionDoc } from '@repo/schemas';
import type { HydratedStory, HydratedStoryBlock } from '../stories/hydrate';
import { buildPresidentialEraContext, classifyEnslavementStanding } from './presidential-context';

function stubPresident(overrides: {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly eraLabel: string;
  readonly summary: string;
  readonly position: number;
  readonly blocks?: readonly HydratedStoryBlock[];
}): HydratedStory {
  const doc = {
    id: overrides.id,
    slug: overrides.slug,
    format: 'entry',
    title: overrides.title,
    summary: overrides.summary,
    eraLabel: overrides.eraLabel,
    placeLabel: 'United States',
    publishedAt: '2026-08-07',
    status: 'published',
    tags: [],
    collection: {
      id: 'presidents',
      label: 'The presidents on the record',
      position: overrides.position,
      positionLabel: `${overrides.position}th president`,
    },
    relatedEntityIds: [],
    references: [],
    body: [],
  } as unknown as PublicStoryProjectionDoc;

  return {
    doc,
    blocks: overrides.blocks ?? [],
    references: [],
    refNumberById: new Map(),
  };
}

describe('presidential-context', () => {
  it('classifies explicit enslavers vs non-enslavers without false positives', () => {
    const gw = classifyEnslavementStanding(
      'Washington enslaved people for his entire adult life and signed the Fugitive Slave Act of 1793.',
      'Washington enslaved people from adolescence until his death.',
    );
    assert.equal(gw.standing, 'enslaved_people');

    const adams = classifyEnslavementStanding(
      'John Adams never owned enslaved people and opposed slavery in principle.',
      'Adams never enslaved people.',
    );
    assert.equal(adams.standing, 'did_not_enslave');
  });

  it('intersects presidential terms with a record span and flags pre-1789 origin', () => {
    const stories = [
      stubPresident({
        id: 'gw',
        slug: 'george-washington',
        title: 'George Washington',
        eraLabel: '1789–1797',
        summary: 'Washington enslaved people and signed the Fugitive Slave Act of 1793.',
        position: 1,
        blocks: [
          { type: 'heading', level: 2, text: 'The record' },
          {
            type: 'list',
            style: 'bullet',
            items: [
              'Washington signed the Fugitive Slave Act on February 12, 1793.[ref:stat-1793]',
              'On March 26, 1790 Washington signed the first naturalization act limiting citizenship.[ref:stat-1790]',
            ],
          },
          { type: 'heading', level: 2, text: 'Personal record' },
          {
            type: 'paragraph',
            text: 'Washington enslaved people from adolescence until his death.',
          },
        ],
      }),
      stubPresident({
        id: 'ja',
        slug: 'john-adams',
        title: 'John Adams',
        eraLabel: '1797–1801',
        summary: 'Adams never owned enslaved people.',
        position: 2,
        blocks: [
          { type: 'heading', level: 2, text: 'Personal record' },
          { type: 'paragraph', text: 'John Adams never owned enslaved people.' },
        ],
      }),
      stubPresident({
        id: 'al',
        slug: 'abraham-lincoln',
        title: 'Abraham Lincoln',
        eraLabel: '1861–1865',
        summary: 'Lincoln issued the Emancipation Proclamation in 1863.',
        position: 16,
      }),
    ];

    const result = buildPresidentialEraContext(stories, 1773, 1859);
    assert.equal(result.totalConcurrent, 2);
    assert.equal(result.enslavedCount, 1);
    assert.equal(result.didNotEnslaveCount, 1);
    assert.ok(result.predatesPresidencyNote?.includes('1773'));
    assert.deepEqual(
      result.entries.map((e) => e.slug),
      ['george-washington', 'john-adams'],
    );
    assert.equal(result.entries[0]?.keyActs[0]?.text.includes('[ref:'), false);
    assert.equal(result.entries[0]?.keyActs[1]?.vector, 'courts');
  });
});
