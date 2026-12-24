import assert from 'node:assert/strict';
import test from 'node:test';
import { TOPIC_REGISTRY } from '@repo/domain';
import { computeServedContentHash, findDriftedVerified } from '../record-verification-state.ts';
import { evidenceDigestFor } from './entity-enrichment-fetch.ts';
import { buildEnrichmentSelectorQuery } from './entity-enrichment-selector.ts';
import { independentPublishers } from './entity-content-audit.ts';
import { assessServedRecord } from './served-record-assessment.ts';

const cite = (citationHref: string) => ({ predicate: 'p', object: 'o', citationHref });
const projection = {
  historicalContext: 'c'.repeat(200),
  topicIds: [TOPIC_REGISTRY[0]!.id],
  eraBuckets: ['1900s'],
  related: [],
};
const good = {
  kind: 'place',
  summary: 's'.repeat(320),
  claims: [cite('https://www.nps.gov/a'), cite('https://example.edu/b')],
  projection,
};

test('two hosts of one agency are one publisher, and bridge hosts are none', () => {
  assert.equal(
    independentPublishers([cite('https://www.nps.gov/a'), cite('https://npgallery.nps.gov/b')]),
    1,
  );
  assert.equal(independentPublishers([cite('https://en.wikipedia.org/wiki/A')]), 0);
});

test('publishing alone does not earn adequate: each floor rule is checked', () => {
  assert.equal(assessServedRecord(good).depth, 'adequate');
  const thin = assessServedRecord({ ...good, summary: 's'.repeat(214) });
  assert.equal(thin.depth, 'hollow');
  assert.match(thin.depthReasons.join(), /summary 214/u);
  const law = assessServedRecord({ ...good, kind: 'law' });
  assert.match(law.depthReasons.join(), /impact statement/u);
  const listing = assessServedRecord({ ...good, claims: [], projection: {} });
  assert.equal(listing.depth, 'listing_only');
});

test('expiry is short unless a person is known to be deceased', () => {
  const person = (extra: object) =>
    assessServedRecord({ ...good, kind: 'person', projection: { ...projection, ...extra } });
  assert.equal(person({}).expiryDays, 180);
  assert.equal(person({ livingStatus: 'deceased' }).expiryDays, 730);
  assert.equal(assessServedRecord(good).expiryDays, 730);
});

test('the score stays in range and prose cannot buy back missing sources', () => {
  const full = {
    ...good,
    claims: [...good.claims, cite('https://third.example/c')],
    projection: { ...projection, related: [{}], primaryImage: {} },
  };
  assert.equal(assessServedRecord(full).score, 100);
  assert.ok(assessServedRecord({ ...full, claims: [cite('https://nps.gov/a')] }).score <= 59);
  assert.ok(assessServedRecord({ ...full, claims: [] }).score <= 25);
});

test('a verified record reopens when its served text or its evidence changes', async () => {
  const row = { display_name: 'A', lat: 1, lng: 2, ...good };
  const evidence = [{ content_hash: 'h1' }];
  const base = {
    ...row,
    entity_id: 'same',
    evidence,
    content_hash: computeServedContentHash(row),
    evidence_hash: evidenceDigestFor(evidence),
  };
  const rows = [
    base,
    { ...base, entity_id: 'edited', summary: 'changed' },
    { ...base, entity_id: 'new-evidence', evidence: [...evidence, { content_hash: 'h2' }] },
  ];
  const db = { query: () => Promise.resolve({ rows }) };
  assert.deepEqual(await findDriftedVerified(db as never), ['edited', 'new-evidence']);
});

test('selector: score bounds, reopened ids and freshly held records', () => {
  const scored = buildEnrichmentSelectorQuery({ minScore: 20, maxScore: 59 });
  assert.match(scored.sql, /depthScore\}'\)::numeric >= \$\d+/u);
  assert.match(scored.sql, /depthScore\}'\)::numeric <= \$\d+/u);
  assert.ok(scored.params.includes(20) && scored.params.includes(59));
  const reopened = buildEnrichmentSelectorQuery({ skipVerifiedGood: true, reopenEntityIds: ['x'] });
  assert.equal(reopened.sql.match(/re\.entity_id = ANY/gu)?.length, 3);
  const held = buildEnrichmentSelectorQuery({ onlyHeldForSecondaryReview: true });
  assert.match(held.sql, /OR evs\.entity_id IS NOT NULL/u);
});
