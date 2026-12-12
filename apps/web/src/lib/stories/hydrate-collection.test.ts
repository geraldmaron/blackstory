import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PublicStoryProjectionDoc } from '@repo/schemas';
import type { PublicEntityView } from '../../data/public-seed';
import { hydrateStoryCollectionDocs } from './source';

function sampleStory(
  slug: string,
  entityIds: readonly string[],
  packetIds: readonly string[],
): PublicStoryProjectionDoc {
  return {
    id: `story_${slug}`,
    slug,
    title: `Story ${slug}`,
    subtitle: 'Subtitle',
    deck: 'Deck prose.',
    summary: 'Summary prose.',
    format: 'feature',
    publishedAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    authors: [{ id: 'author_1', name: 'BlackStory' }],
    references: [],
    body: [
      ...packetIds.map((packetId) => ({
        type: 'dataCallout' as const,
        packetId,
        heading: 'Data',
      })),
      ...entityIds.map((entityId) => ({
        type: 'mapInset' as const,
        entityId,
        caption: 'Map',
      })),
    ],
  } as unknown as PublicStoryProjectionDoc;
}

test('hydrateStoryCollectionDocs batches entity and packet reads into 1 call each instead of N+1', async () => {
  const docs = [
    sampleStory('one', ['ent_a', 'ent_b'], ['pkt_1']),
    sampleStory('two', ['ent_b', 'ent_c'], ['pkt_1', 'pkt_2']),
    sampleStory('three', ['ent_d'], []),
  ];

  const entityBatches: readonly (readonly string[])[] = [];
  const packetBatches: readonly (readonly string[])[] = [];

  const hydrated = await hydrateStoryCollectionDocs(docs, {
    loadPackets: async (ids) => {
      (packetBatches as (readonly string[])[]).push(ids);
      return ids.map((packetId) => ({ packetId }) as never);
    },
    loadEntities: async (ids) => {
      (entityBatches as (readonly string[])[]).push(ids);
      return ids.map((id) => ({ id, displayName: id }) as PublicEntityView);
    },
  });

  assert.equal(hydrated.length, 3);
  assert.equal(entityBatches.length, 1);
  assert.deepEqual([...entityBatches[0]!].sort(), ['ent_a', 'ent_b', 'ent_c', 'ent_d']);
  assert.equal(packetBatches.length, 1);
  assert.deepEqual([...packetBatches[0]!].sort(), ['pkt_1', 'pkt_2']);
});

test('hydrateStoryCollectionDocs skips entity and packet queries when hydrateLinkedData is false', async () => {
  const docs = [sampleStory('one', ['ent_a'], ['pkt_1'])];
  let entityCalls = 0;
  let packetCalls = 0;

  const hydrated = await hydrateStoryCollectionDocs(
    docs,
    {
      loadPackets: async () => {
        packetCalls += 1;
        return [];
      },
      loadEntities: async () => {
        entityCalls += 1;
        return [];
      },
    },
    { hydrateLinkedData: false },
  );

  assert.equal(hydrated.length, 1);
  assert.equal(entityCalls, 0);
  assert.equal(packetCalls, 0);
});
