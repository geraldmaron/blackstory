import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadFixture } from '../testing/load-fixture.js';
import {
  MAX_SEARCH_RESULTS_PER_RESPONSE,
  searchRequestV1Schema,
  searchResponseV1Schema,
  searchResultV1Schema,
} from './search.js';

test('round-trips a valid search response', () => {
  const fixture = loadFixture<Record<string, unknown>>('search-response.v1.current.json');
  const parsed = searchResponseV1Schema.parse(fixture);
  assert.equal(parsed.results.length, 1);
  assert.deepEqual(parsed, fixture);
});

test('defaults sort to "relevance" on a request with no sort specified', () => {
  const parsed = searchRequestV1Schema.parse({ query: 'Dunbar' });
  assert.equal(parsed.sort, 'relevance');
});

test('rejects an unknown filter field (adversarial: unknown enum value)', () => {
  assert.throws(() =>
    searchRequestV1Schema.parse({
      query: 'x',
      filters: [{ field: 'notabilityScore', value: '5' }],
    }),
  );
});

test('rejects a results array beyond MAX_SEARCH_RESULTS_PER_RESPONSE (adversarial: unbounded array)', () => {
  const oneResult = {
    id: 'x',
    kind: 'place',
    displayName: 'X',
    matchedOn: 'displayName' as const,
    matchedText: 'X',
    explanation: 'e',
    eraBuckets: [],
    notabilityLabels: [],
  };
  const oversized = {
    results: Array.from({ length: MAX_SEARCH_RESULTS_PER_RESPONSE + 1 }, () => oneResult),
    facets: {
      kind: {},
      status: {},
      era: {},
      theme: {},
      state: {},
      recordMaturity: {},
      researchCoverage: {},
    },
    totalMatched: MAX_SEARCH_RESULTS_PER_RESPONSE + 1,
    hasMore: false,
  };
  assert.throws(() => searchResponseV1Schema.parse(oversized));
});

test('drops relatedCount/claimCount/relevanceScore/rankingSignal on parse (sensitive-field negative snapshot)', () => {
  const fixture = loadFixture<Record<string, unknown>>('search-result.v1.sensitive-leak.json');
  const parsed = searchResultV1Schema.parse(fixture);
  assert.equal(parsed.id, fixture.id);
  for (const forbiddenKey of ['relatedCount', 'claimCount', 'relevanceScore', 'rankingSignal']) {
    assert.ok(
      !(forbiddenKey in parsed),
      `${forbiddenKey} must not survive parsing (raw ranking-signal ban)`,
    );
  }
});

test('accepts a graded confidenceTier on a result and keeps the value intact', () => {
  const parsed = searchResultV1Schema.parse({
    id: 'ent_1',
    kind: 'place',
    displayName: 'Dunbar High School',
    matchedOn: 'displayName',
    matchedText: 'Dunbar High School',
    explanation: 'Matched on name.',
    eraBuckets: [],
    notabilityLabels: [],
    confidenceTier: 'high',
  });
  assert.equal(parsed.confidenceTier, 'high');
});

test('leaves confidenceTier absent — not "unrated" — when a payload predates the field', () => {
  const parsed = searchResultV1Schema.parse({
    id: 'ent_1',
    kind: 'place',
    displayName: 'Dunbar High School',
    matchedOn: 'displayName',
    matchedText: 'Dunbar High School',
    explanation: 'Matched on name.',
    eraBuckets: [],
    notabilityLabels: [],
  });
  assert.ok(!('confidenceTier' in parsed), 'an ungraded payload must not be graded on parse');
});

test('rejects a confidenceTier outside the shared four-value vocabulary', () => {
  assert.throws(() =>
    searchResultV1Schema.parse({
      id: 'ent_1',
      kind: 'place',
      displayName: 'Dunbar High School',
      matchedOn: 'displayName',
      matchedText: 'Dunbar High School',
      explanation: 'Matched on name.',
      eraBuckets: [],
      notabilityLabels: [],
      confidenceTier: 'A',
    }),
  );
});

test('a TIER is admitted while an evidence COUNT is still stripped (assessment vs ranking signal)', () => {
  const parsed = searchResultV1Schema.parse({
    id: 'ent_1',
    kind: 'place',
    displayName: 'Dunbar High School',
    matchedOn: 'displayName',
    matchedText: 'Dunbar High School',
    explanation: 'Matched on name.',
    eraBuckets: [],
    notabilityLabels: [],
    confidenceTier: 'medium',
    evidenceCount: 7,
    connectionCount: 3,
  });
  assert.equal(parsed.confidenceTier, 'medium');
  for (const forbiddenKey of ['evidenceCount', 'connectionCount']) {
    assert.ok(!(forbiddenKey in parsed), `${forbiddenKey} must not survive parsing`);
  }
});

test('accepts prose-length notabilityLabels entries up to 2000 chars across search, entity, and map schemas', async () => {
  const { entityV1Schema } = await import('./entity.js');
  const { mapFeaturePropertiesV1Schema } = await import('./map.js');
  const longLabel = 'N'.repeat(600);

  const searchResult = searchResultV1Schema.parse({
    id: 'disc_tulsa_race_massacre_q1824714',
    kind: 'event',
    displayName: 'Tulsa Race Massacre',
    matchedOn: 'displayName',
    matchedText: 'Tulsa Race Massacre',
    explanation: 'Matched on name.',
    eraBuckets: ['1920s'],
    notabilityLabels: [longLabel],
  });
  assert.equal(searchResult.notabilityLabels[0], longLabel);

  const entity = entityV1Schema.parse({
    id: 'disc_tulsa_race_massacre_q1824714',
    kind: 'event',
    displayName: 'Tulsa Race Massacre',
    summary: 'Summary.',
    topicTags: [],
    jurisdictionLabel: 'Oklahoma',
    locationPrecision: 'city',
    locationLabel: 'Tulsa',
    relevanceExplanation: 'Documented event.',
    historicalContext: '',
    recordMaturity: 'partial_enrichment',
    researchCoverage: 'partial',
    claims: [],
    timeline: [],
    revision: {
      releaseId: 'rel_1',
      generatedAt: '2026-09-19T00:00:00.000Z',
      recordUpdatedAt: '2026-09-19T00:00:00.000Z',
    },
    notabilityLabels: [longLabel],
  });
  assert.equal(entity.notabilityLabels?.[0], longLabel);

  const mapProps = mapFeaturePropertiesV1Schema.parse({
    entityId: 'disc_tulsa_race_massacre_q1824714',
    href: '/entity/disc_tulsa_race_massacre_q1824714',
    kind: 'event',
    displayName: 'Tulsa Race Massacre',
    oneLineStory: 'Summary.',
    precision: 'city',
    geoPrecisionTier: 'city',
    eraBuckets: ['1920s'],
    notabilityLabels: [longLabel],
    evidenceCount: 1,
    confidenceTier: 'medium',
    topicTags: [],
    shade: 'copper',
    glyph: 'event',
  });
  assert.equal(mapProps.notabilityLabels[0], longLabel);
});
