/**
 * Tests for the composed `find_nearest` endpoint every dependency is a fake or the
 * deterministic mock embedding provider, so this runs with no network access, no API key, and
 * no database service.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ClientAttestationDecision } from '@repo/security';
import {
  createDeterministicMockEmbeddingProvider,
  createInMemoryVectorIndexStore,
  truncateAndNormalize,
  EMBEDDING_DIMS,
} from '@repo/ops-data';
import {
  createFindNearestEndpoint,
  type FindNearestHttpRequest,
} from './vector-search-endpoint.ts';

const ALLOWED_ATTESTATION: ClientAttestationDecision = {
  allowed: true,
  verified: true,
  mode: 'enforce',
};

const FAILED_ATTESTATION: ClientAttestationDecision = {
  allowed: false,
  verified: false,
  mode: 'enforce',
  status: 401,
  reason: 'missing_header',
};

function baseRequest(overrides: Partial<FindNearestHttpRequest> = {}): FindNearestHttpRequest {
  return {
    method: 'GET',
    path: '/v1/search/nearest',
    query: { q: 'the school where the sit-ins started' },
    headers: {},
    subject: 'anonymous',
    clientIp: '203.0.113.1',
    ...overrides,
  };
}

test('find_nearest never hard-denies at the attestation-guard layer itself (fail-open, T1/T2)', async () => {
  // Failed attestation still reaches the same quota policy every other expensive-read endpoint
  // uses (unattested anonymous + expensive_read -> client_header_required, packages/security's
  // evaluateQuota) this is the existing enumeration defense, not a bespoke 401 branch in this
  // file. The old version of this file short-circuited to 401 before quota evaluation ever ran;
  // this test proves that branch is gone by confirming the *quota* denial reason surfaces
  // instead (429), not an attestation-layer 401.
  const endpoint = createFindNearestEndpoint({
    clientAttestationGuard: async () => FAILED_ATTESTATION,
    embeddingProvider: createDeterministicMockEmbeddingProvider(),
    vectorStore: createInMemoryVectorIndexStore(),
    loadKillSwitchSnapshot: () => ({}),
  });

  const response = await endpoint.handle(baseRequest());
  assert.equal(response.status, 429);
});

test('find_nearest denies with 403 when the search kill switch is engaged', async () => {
  const endpoint = createFindNearestEndpoint({
    clientAttestationGuard: async () => ALLOWED_ATTESTATION,
    embeddingProvider: createDeterministicMockEmbeddingProvider(),
    vectorStore: createInMemoryVectorIndexStore(),
    loadKillSwitchSnapshot: () => ({ search: { id: 'search', enabled: true } }),
  });

  const response = await endpoint.handle(baseRequest());
  assert.equal(response.status, 403);
});

test('find_nearest denies with 400 on an empty query', async () => {
  const endpoint = createFindNearestEndpoint({
    clientAttestationGuard: async () => ALLOWED_ATTESTATION,
    embeddingProvider: createDeterministicMockEmbeddingProvider(),
    vectorStore: createInMemoryVectorIndexStore(),
    loadKillSwitchSnapshot: () => ({}),
  });

  const response = await endpoint.handle(baseRequest({ query: {} }));
  assert.equal(response.status, 400);
});

test('find_nearest denies with 429 once the anonymous/search token bucket is exhausted', async () => {
  const endpoint = createFindNearestEndpoint({
    clientAttestationGuard: async () => ALLOWED_ATTESTATION,
    embeddingProvider: createDeterministicMockEmbeddingProvider(),
    vectorStore: createInMemoryVectorIndexStore(),
    loadKillSwitchSnapshot: () => ({}),
  });

  const statuses: number[] = [];
  // anonymous/search token bucket capacity is 20 (packages/security/src/rate-limits.ts); the
  // 21st sequential request from the same subject/IP must be denied.
  for (let i = 0; i < 21; i += 1) {
    const response = await endpoint.handle(baseRequest({ query: { q: `query number ${i}` } }));
    statuses.push(response.status);
  }
  assert.equal(statuses.at(-1), 429);
  assert.ok(statuses.slice(0, 20).every((status) => status !== 429));
});

test('find_nearest returns ranked matches and echoes canonical k/distanceThreshold on success', async () => {
  const provider = createDeterministicMockEmbeddingProvider();
  const store = createInMemoryVectorIndexStore();

  const queryText = 'the school where the sit-ins started';
  const [rawVector] = await provider.embed([queryText]);
  const vector = truncateAndNormalize(rawVector!, EMBEDDING_DIMS);

  await store.writeEmbedding({
    entityId: 'entity-greensboro-a-and-t',
    kind: 'school',
    state: 'NC',
    vector,
    dims: EMBEDDING_DIMS,
    model: provider.model,
    sourceTextHash: 'irrelevant-for-this-test',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });

  const endpoint = createFindNearestEndpoint({
    clientAttestationGuard: async () => ALLOWED_ATTESTATION,
    embeddingProvider: provider,
    vectorStore: store,
    loadKillSwitchSnapshot: () => ({}),
  });

  const response = await endpoint.handle(
    baseRequest({ query: { q: queryText, kind: 'school', distanceThreshold: '0.9' } }),
  );

  assert.equal(response.status, 200);
  if (response.status === 200) {
    assert.equal(response.body.k, 20);
    assert.equal(response.body.distanceThreshold, 0.9);
    assert.deepEqual(
      response.body.matches.map((match) => match.entityId),
      ['entity-greensboro-a-and-t'],
    );
    assert.ok(response.body.matches[0]!.distance >= 0.9);
  }
});
