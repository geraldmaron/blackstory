import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BASELINE_FACTS,
  FACT_DECK_FILTERS,
  FACT_DOMAIN_ROTATION,
  classifyHandbookFactDomain,
  matchesFactDeckFilter,
} from './curated-facts.js';

test('curated handbook facts cover all 10 domains with citations and zero em dashes', () => {
  const configuredDomains = FACT_DECK_FILTERS.filter((f) => f.id !== 'all').map((f) => f.id);
  assert.deepEqual(configuredDomains, [...FACT_DOMAIN_ROTATION]);

  const counts = new Map<string, number>();
  const ids = new Set<string>();

  for (const fact of BASELINE_FACTS) {
    assert.ok(fact.id, 'fact id required');
    assert.ok(!ids.has(fact.id), `duplicate fact id: ${fact.id}`);
    ids.add(fact.id);

    assert.ok(fact.domain, `fact domain required on ${fact.id}`);
    assert.ok(fact.source.length > 5, `source required on ${fact.id}`);
    assert.ok(fact.entityId && fact.entityId.length > 5, `entityId required on ${fact.id}`);
    assert.ok(matchesFactDeckFilter(fact, fact.domain), `filter must match domain on ${fact.id}`);
    assert.ok(matchesFactDeckFilter(fact, 'all'), `all filter must match ${fact.id}`);

    for (const field of [fact.kicker, fact.headline, fact.body, fact.source, fact.shareText]) {
      assert.equal(field.includes('—'), false, `em dash found in ${fact.id}`);
    }

    counts.set(fact.domain, (counts.get(fact.domain) ?? 0) + 1);
  }

  for (const domain of configuredDomains) {
    const count = counts.get(domain) ?? 0;
    assert.ok(count >= 8, `expected at least 8 curated facts for ${domain}, got ${count}`);
  }
});

test('classifyHandbookFactDomain classifies live archive metadata across domains', () => {
  assert.equal(classifyHandbookFactDomain({ kind: 'invention', headline: 'X' }), 'inventions');
  assert.equal(classifyHandbookFactDomain({ kind: 'publication', headline: 'X' }), 'press');
  assert.equal(classifyHandbookFactDomain({ kind: 'law', headline: 'X' }), 'law');
  assert.equal(
    classifyHandbookFactDomain({
      kind: 'person',
      headline: 'Althea Gibson',
      body: 'Wimbledon tennis champion',
    }),
    'sports',
  );
  assert.equal(
    classifyHandbookFactDomain({
      kind: 'person',
      headline: 'Bessie Coleman',
      body: 'First Black woman pilot',
    }),
    'military',
  );
});
