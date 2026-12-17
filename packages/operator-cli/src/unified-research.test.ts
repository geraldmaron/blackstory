import assert from 'node:assert/strict';
import test from 'node:test';
import { blackHistoryProfile, type ResearchProfile } from '@repo/research-kernel';
import { geocodeAddressForProfile } from './geocoder.js';
import {
  buildBlindReviewerPackets,
  runDeterministicClaimGate,
  runTieredEntailmentFilter,
} from './validation-funnel.js';
import { buildPrivateChainLeads, expandEntityNetwork } from './entity-network-expansion.js';

const brazilProfile: ResearchProfile = {
  ...blackHistoryProfile,
  id: 'women-science-brazil',
  version: '1.0.0',
  name: 'Women in Science in Brazil (19th-20th c.)',
  languages: ['pt', 'en'],
  geocoder: { adapter: 'nominatim', countryCodes: ['BR'] },
  standingCaptureHosts: {
    allowDomains: ['scielo.br', 'fiocruz.br', 'museunacional.ufrj.br', 'abc.org.br'],
    denyDomains: ['wikipedia.org', 'wikidata.org'],
    retentionDays: 365,
  },
  reviewer: {
    actorId: 'codex-review:gpt-6.1-sol',
    modelFamily: 'openai',
    provider: 'codex',
    model: 'gpt-6.1-sol',
  },
};

test('geocodeAddressForProfile routes non-US profiles to Nominatim with honest P-03 precision', async () => {
  let requestedUrl = '';
  const hit = await geocodeAddressForProfile(
    'Museu Nacional, Quinta da Boa Vista, Rio de Janeiro',
    brazilProfile,
    {
      fetchImpl: async (input) => {
        requestedUrl = String(input);
        return new Response(
          JSON.stringify([
            {
              lat: '-22.9057',
              lon: '-43.2265',
              display_name: 'Museu Nacional, Rio de Janeiro, Brasil',
              addresstype: 'museum',
              address: { country_code: 'br' },
            },
          ]),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      },
    },
  );
  assert.ok(requestedUrl.includes('countrycodes=br'));
  assert.equal(hit?.adapter, 'nominatim');
  assert.equal(hit?.precision, 'institution');
  assert.equal(hit?.countryCode, 'BR');
});

test('deterministic gate blocks syndicated duplicates and unlisted hosts before LLM spend', () => {
  const result = runDeterministicClaimGate(
    [
      {
        id: 'c1',
        entityId: 'ent-br-1',
        statement: 'Bertha Lutz joined the Museu Nacional in 1919.',
        citationUrl: 'https://www.scielo.br/j/hcsm/a/123',
        quote: 'Bertha Lutz ingressou no Museu Nacional em 1919.',
        capturedText: 'Em sua trajetória, Bertha Lutz ingressou no Museu Nacional em 1919.',
        lineageClusterId: 'lin-scielo',
      },
      {
        id: 'c2-syndicated',
        entityId: 'ent-br-1',
        statement: 'Bertha Lutz joined the Museu Nacional in 1919.',
        citationUrl: 'https://www.fiocruz.br/mirror/123',
        quote: 'Bertha Lutz ingressou no Museu Nacional em 1919.',
        capturedText: 'Bertha Lutz ingressou no Museu Nacional em 1919.',
        lineageClusterId: 'lin-scielo',
      },
      {
        id: 'c3-unlisted',
        entityId: 'ent-br-1',
        statement: 'Unlisted blog claim.',
        citationUrl: 'https://random-blog.example/post',
        quote: 'Unlisted blog claim.',
        capturedText: 'Unlisted blog claim.',
        lineageClusterId: 'lin-blog',
      },
    ],
    brazilProfile,
  );
  assert.equal(result.passed.length, 1);
  assert.equal(result.rejected.length, 2);
  assert.equal(result.rejected[0]?.reason, 'duplicate_lineage_syndication');
  assert.equal(result.rejected[1]?.reason, 'host_not_allowed_by_profile');
});

test('tiered entailment filter quarantines malformed free-tier output and fails over cleanly', async () => {
  const candidates = [
    {
      id: 'c1',
      entityId: 'ent-br-1',
      statement: 'Bertha Lutz worked at Museu Nacional.',
      citationUrl: 'https://www.scielo.br/j/hcsm/a/123',
      quote: 'Bertha Lutz ingressou no Museu Nacional em 1919.',
      capturedText: 'Bertha Lutz ingressou no Museu Nacional em 1919.',
      lineageClusterId: 'lin-scielo',
    },
  ];
  const res = await runTieredEntailmentFilter(
    candidates,
    {
      id: 'free-tier',
      modelFamily: 'qwen',
      checkEntailment: async () => 'NOT_JSON_GARBAGE',
    },
    {
      id: 'deepseek-v3.2',
      modelFamily: 'deepseek',
      checkEntailment: async () =>
        JSON.stringify({ entailed: true, rationale: 'Quote directly states appointment.' }),
    },
  );
  assert.equal(res.quarantined.length, 1);
  assert.equal(res.quarantined[0]?.providerId, 'free-tier');
  assert.equal(res.survivors.length, 1);
  assert.equal(res.providerCounts['deepseek-v3.2'], 1);

  assert.throws(
    () => buildBlindReviewerPackets(res.survivors, 'openai', brazilProfile),
    /distinct model family/,
  );
  const packets = buildBlindReviewerPackets(res.survivors, 'deepseek', brazilProfile);
  assert.equal(packets.length, 1);
  assert.equal('rationale' in packets[0]!, false);
});

test('multilingual Wikidata expansion resolves Portuguese labels and emits private stubs + hypotheses', async () => {
  const mockWikidata: Record<string, unknown> = {
    Q100: {
      entities: {
        Q100: {
          labels: { pt: { value: 'Bertha Lutz' } },
          claims: {
            P108: [{ mainsnak: { datavalue: { value: { id: 'Q200' } } } }],
          },
        },
      },
    },
    Q200: {
      entities: {
        Q200: {
          labels: { pt: { value: 'Museu Nacional do Rio de Janeiro' } },
          claims: {},
        },
      },
    },
  };
  const candidates = await expandEntityNetwork(
    { qid: 'Q100', kind: 'person', displayName: 'Bertha Lutz' },
    { depth: 1, maxCandidates: 10, profile: brazilProfile },
    async (url) => {
      if (url.includes('sparql')) return { results: { bindings: [] } };
      const match = /Special:EntityData\/(Q\d+)\.json/.exec(url);
      return mockWikidata[match?.[1] ?? ''] ?? {};
    },
  );
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0]?.label, 'Museu Nacional do Rio de Janeiro');

  const leads = buildPrivateChainLeads(candidates, new Map([['Q100', 'ent-br-1']]), brazilProfile);
  assert.equal(leads.stubs.length, 1);
  assert.equal(leads.stubs[0]?.displayName, 'Museu Nacional do Rio de Janeiro');
  assert.equal(leads.hypotheses.length, 1);
  assert.equal(leads.hypotheses[0]?.fromNodeKind, 'entity');
  assert.equal(leads.hypotheses[0]?.toNodeKind, 'stub');
});
