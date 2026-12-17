import assert from 'node:assert/strict';
import test from 'node:test';
import { buildConstellationResponse } from './constellation.js';

const nodesById = new Map([
  ['e1', { id: 'e1', displayName: 'Bertha Lutz', kind: 'person' }],
  ['e2', { id: 'e2', displayName: 'Museu Nacional', kind: 'institution' }],
  ['e3', { id: 'e3', displayName: 'Carmem Portinho', kind: 'person' }],
  ['e4', { id: 'e4', displayName: 'Unverified Lead', kind: 'person' }],
]);

const edges = [
  {
    id: 'rel-1',
    fromEntityId: 'e1',
    toEntityId: 'e2',
    relationshipType: 'employed_by',
    workflowStatus: 'accepted',
    qualifiers: [
      {
        qualifierType: 'temporal',
        property: 'tenure',
        startYear: 1919,
        endYear: 1964,
        datePrecision: 'year',
      },
    ],
  },
  {
    id: 'rel-2',
    fromEntityId: 'e2',
    toEntityId: 'e3',
    relationshipType: 'collaborated_with',
    workflowStatus: 'accepted',
  },
  {
    id: 'rel-unverified',
    fromEntityId: 'e1',
    toEntityId: 'e4',
    relationshipType: 'related_to',
    workflowStatus: 'pending',
  },
];

test('buildConstellationResponse returns bounded 1-2 hop attested edges only and rotates ETag on watermark bump', () => {
  const res1 = buildConstellationResponse({
    entityId: 'e1',
    releaseWatermark: 'rel-2026-12-11a',
    depth: 2,
    limit: 25,
    edges,
    nodesById,
  });
  assert.equal(res1.attestedOnly, true);
  assert.equal(res1.edges.length, 2);
  assert.equal(
    res1.edges.some((e) => e.id === 'rel-unverified'),
    false,
  );
  assert.equal(res1.edges[0]?.qualifiers[0]?.startYear, 1919);
  assert.equal(res1.nodes.length, 3);

  const res2 = buildConstellationResponse({
    entityId: 'e1',
    releaseWatermark: 'rel-2026-12-11b',
    depth: 2,
    limit: 25,
    edges,
    nodesById,
  });
  assert.notEqual(res1.etag, res2.etag);

  const capped = buildConstellationResponse({
    entityId: 'e1',
    releaseWatermark: 'rel-2026-12-11a',
    depth: 1,
    limit: 1,
    edges,
    nodesById,
  });
  assert.equal(capped.edges.length, 1);
  assert.equal(capped.edges[0]?.hop, 1);
});
