import assert from 'node:assert/strict';
import test from 'node:test';
import { isHostAllowedByProfile, loadResearchProfile } from '@repo/research-kernel';
import { standingDecisions } from '../../ops-data/scripts/research-batch.ts';
import {
  buildEntityDossier,
  extractYearFromText,
  findRelationshipCandidates,
  resolveTemporalWindowsForYear,
  type HarnessRawSubject,
} from './harness/index.js';
import { geocodeAddressForProfile } from './geocoder.js';
import {
  buildBlindReviewerPackets,
  runDeterministicClaimGate,
  runTieredEntailmentFilter,
} from './validation-funnel.js';
import { buildPrivateChainLeads, expandEntityNetwork } from './entity-network-expansion.js';

const BRAZIL_SUBJECTS: readonly HarnessRawSubject[] = [
  {
    id: 'br:bertha-lutz',
    connectorKind: 'scielo_br',
    title: 'Bertha Lutz',
    description:
      'Bertha Lutz ingressou no Museu Nacional do Rio de Janeiro em 1919 e fundou a FBPF em 1922.',
    coordinates: { latitude: -22.9057, longitude: -43.2265 },
    locationName: 'Rio de Janeiro',
    cites: [
      'https://www.scielo.br/j/hcsm/a/bertha-lutz',
      'https://museunacional.ufrj.br/acervo/bertha-lutz',
    ],
    rawRecord: { aliases: ['Bertha Maria Júlia Lutz'] },
  },
  {
    id: 'br:nise-da-silveira',
    connectorKind: 'fiocruz_br',
    title: 'Nise da Silveira',
    description:
      'Nise da Silveira formou-se na Faculdade de Medicina da Bahia em 1926 e atuou no Rio de Janeiro.',
    coordinates: { latitude: -22.9035, longitude: -43.2096 },
    locationName: 'Rio de Janeiro',
    cites: [
      'https://www.fiocruz.br/historia/nise-da-silveira',
      'https://www.scielo.br/j/hcsm/a/nise',
    ],
    rawRecord: { aliases: ['Nise Magalhães da Silveira'] },
  },
  {
    id: 'br:johanna-dobereiner',
    connectorKind: 'abc_org_br',
    title: 'Johanna Döbereiner',
    description: 'Johanna Döbereiner pesquisou fixação biológica de nitrogênio na Embrapa em 1951.',
    coordinates: { latitude: -22.756, longitude: -43.685 },
    locationName: 'Seropédica',
    cites: [
      'https://www.abc.org.br/membro/johanna-dobereiner',
      'https://www.scielo.br/j/pab/a/dobereiner',
    ],
    rawRecord: { aliases: ['Johanna Liesbeth Kubelka'] },
  },
  {
    id: 'br:graziela-barroso',
    connectorKind: 'scielo_br',
    title: 'Graziela Maciel Barroso',
    description:
      'Graziela Maciel Barroso atuou no Jardim Botânico do Rio de Janeiro a partir de 1942.',
    coordinates: { latitude: -22.9672, longitude: -43.225 },
    locationName: 'Rio de Janeiro',
    cites: [
      'https://www.scielo.br/j/rod/a/graziela-barroso',
      'https://www.abc.org.br/membro/graziela',
    ],
    rawRecord: {},
  },
  {
    id: 'br:sonja-ashauer',
    connectorKind: 'usp_br',
    title: 'Sonja Ashauer',
    description:
      'Sonja Ashauer graduou-se em física pela USP em 1942 e doutorou-se em Cambridge em 1948.',
    coordinates: { latitude: -23.5614, longitude: -46.7308 },
    locationName: 'São Paulo',
    cites: [
      'https://www.usp.br/memoria/sonja-ashauer',
      'https://www.scielo.br/j/rbef/a/sonja-ashauer',
    ],
    rawRecord: {},
  },
  {
    id: 'br:rita-lobato',
    connectorKind: 'bn_gov_br',
    title: 'Rita Lobato Velho Lopes',
    description:
      'Rita Lobato Velho Lopes concluiu medicina na Faculdade de Medicina da Bahia em 1887.',
    coordinates: { latitude: -12.973, longitude: -38.5108 },
    locationName: 'Salvador',
    cites: [
      'https://www.bn.gov.br/acervo/rita-lobato',
      'https://www.scielo.br/j/hcsm/a/rita-lobato',
    ],
    rawRecord: { aliases: ['Rita Lobato Freitas'] },
  },
  {
    id: 'br:carmem-portinho',
    connectorKind: 'scielo_br',
    title: 'Carmem Portinho',
    description:
      'Carmem Portinho colaborou com Bertha Lutz na FBPF em 1922 e formou-se engenheira no Rio de Janeiro em 1925.',
    coordinates: { latitude: -22.9068, longitude: -43.1729 },
    locationName: 'Rio de Janeiro',
    cites: [
      'https://www.scielo.br/j/hcsm/a/carmem-portinho',
      'https://www.bn.gov.br/acervo/carmem-portinho',
    ],
    rawRecord: {},
  },
  {
    id: 'br:maria-yedda-linhares',
    connectorKind: 'scielo_br',
    title: 'Maria Yedda Linhares',
    description:
      'Maria Yedda Linhares lecionou história na UFRJ no Rio de Janeiro a partir de 1942.',
    coordinates: { latitude: -22.905, longitude: -43.178 },
    locationName: 'Rio de Janeiro',
    cites: [
      'https://www.scielo.br/j/topoi/a/maria-yedda',
      'https://www.abc.org.br/membro/maria-yedda',
    ],
    rawRecord: {},
  },
  {
    id: 'br:museu-nacional',
    connectorKind: 'museunacional_ufrj_br',
    title: 'Museu Nacional do Rio de Janeiro',
    description:
      'Fundado em 1818 no Rio de Janeiro, o Museu Nacional do Rio de Janeiro abrigou Bertha Lutz em 1919.',
    coordinates: { latitude: -22.9057, longitude: -43.2265 },
    locationName: 'Rio de Janeiro',
    cites: [
      'https://museunacional.ufrj.br/historia',
      'https://www.scielo.br/j/hcsm/a/museu-nacional',
    ],
    rawRecord: {},
  },
  {
    id: 'br:fiocruz',
    connectorKind: 'fiocruz_br',
    title: 'Instituto Oswaldo Cruz',
    description:
      'Fundado em 1900 em Manguinhos, Rio de Janeiro, o Instituto Oswaldo Cruz formou pesquisadores brasileiros.',
    coordinates: { latitude: -22.8752, longitude: -43.2435 },
    locationName: 'Rio de Janeiro',
    cites: ['https://www.fiocruz.br/historia/ioc', 'https://www.scielo.br/j/hcsm/a/ioc-1900'],
    rawRecord: {},
  },
];

test('second-domain smoke test (10 Brazilian women scientists & institutions) passes all 6 gates with zero code changes', async () => {
  // Gate 1: Profile loads declaratively with Portuguese + Brazilian eras
  const profile = loadResearchProfile('women-science-brazil');
  assert.equal(profile.id, 'women-science-brazil');
  assert.deepEqual(profile.languages, ['pt', 'en']);
  assert.equal(BRAZIL_SUBJECTS.length, 10);

  const ritaYear = extractYearFromText(BRAZIL_SUBJECTS[5]!.description);
  assert.equal(ritaYear, 1887);
  assert.deepEqual(resolveTemporalWindowsForYear(ritaYear!, profile.eras), ['imperio_do_brasil']);

  // Gate 2: Non-US archival/academic hosts approved via profile policy (zero tier1-sources edits)
  const allUrls = BRAZIL_SUBJECTS.flatMap((s) => s.cites);
  const decisions = standingDecisions(
    [...allUrls, 'https://pt.wikipedia.org/wiki/Bertha_Lutz'],
    new Date('2026-12-11T00:00:00Z'),
    profile,
  );
  assert.equal(decisions.length, new Set(allUrls).size);
  assert.equal(isHostAllowedByProfile('https://www.scielo.br/j/hcsm/a/bertha-lutz', profile), true);
  assert.equal(isHostAllowedByProfile('https://pt.wikipedia.org/wiki/Bertha_Lutz', profile), false);

  // Gate 3: Non-US geocoding via Nominatim adapter with honest P-03 precision
  const geocoded = await geocodeAddressForProfile(
    'Museu Nacional, Rio de Janeiro, Brasil',
    profile,
    {
      fetchImpl: async () =>
        new Response(
          JSON.stringify([
            {
              lat: '-22.9057',
              lon: '-43.2265',
              display_name: 'Museu Nacional, Rio de Janeiro, RJ, Brasil',
              addresstype: 'museum',
              address: { country_code: 'br' },
            },
          ]),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    },
  );
  assert.equal(geocoded?.adapter, 'nominatim');
  assert.equal(geocoded?.countryCode, 'BR');
  assert.equal(geocoded?.precision, 'institution');

  // Gate 4: Multi-source dossiers (>=2 independent lineages) + tiered funnel + cross-vendor review
  const gateResult = runDeterministicClaimGate(
    [
      {
        id: 'cl-1',
        entityId: 'br:bertha-lutz',
        statement: 'Bertha Lutz ingressou no Museu Nacional em 1919.',
        citationUrl: 'https://www.scielo.br/j/hcsm/a/bertha-lutz',
        quote: 'Bertha Lutz ingressou no Museu Nacional do Rio de Janeiro em 1919',
        capturedText: BRAZIL_SUBJECTS[0]!.description,
        lineageClusterId: 'lin-scielo-1',
        highImpact: true,
      },
      {
        id: 'cl-2',
        entityId: 'br:bertha-lutz',
        statement: 'Museu Nacional abrigou Bertha Lutz em 1919.',
        citationUrl: 'https://museunacional.ufrj.br/historia',
        quote: 'o Museu Nacional do Rio de Janeiro abrigou Bertha Lutz em 1919',
        capturedText: BRAZIL_SUBJECTS[8]!.description,
        lineageClusterId: 'lin-museu-2',
      },
    ],
    profile,
  );
  assert.equal(gateResult.passed.length, 2);
  assert.equal(gateResult.distinctLineageCount, 2);

  const funnel = await runTieredEntailmentFilter(gateResult.passed, {
    id: 'free-batch-primary',
    modelFamily: 'google',
    checkEntailment: async () => JSON.stringify({ entailed: true, rationale: 'Verbatim match.' }),
  });
  assert.equal(funnel.survivors.length, 2);

  const reviewPackets = buildBlindReviewerPackets(funnel.survivors, 'google', profile);
  assert.equal(reviewPackets.length, 2);

  const dossier = buildEntityDossier(
    'br:bertha-lutz',
    funnel.survivors.map((c) => ({
      claimId: c.id,
      predicate: 'employed_by',
      statement: c.statement,
      citationUrl: c.citationUrl,
      quote: c.quote,
      lineageClusterId: c.lineageClusterId,
      ...(c.highImpact !== undefined ? { highImpact: c.highImpact } : {}),
    })),
    { minDistinctLineages: 2, highImpactMinLineages: 2 },
  );
  assert.equal(dossier.readyForProse, true);

  // Gate 5: Chain candidates, Portuguese Wikidata stubs, and private relationship hypotheses
  const overlaps = findRelationshipCandidates(BRAZIL_SUBJECTS, {
    maxDistanceMeters: 10_000,
    eras: profile.eras,
  });
  assert.ok(overlaps.length >= 3, `expected >=3 relationship leads, got ${overlaps.length}`);
  assert.ok(overlaps.some((o) => o.signals.includes('cross_reference')));

  const wikidataMock: Record<string, unknown> = {
    Q10: {
      entities: {
        Q10: {
          labels: { pt: { value: 'Bertha Lutz' } },
          claims: {
            P108: [{ mainsnak: { datavalue: { value: { id: 'Q20' } } } }],
            P69: [{ mainsnak: { datavalue: { value: { id: 'Q30' } } } }],
          },
        },
      },
    },
    Q20: { entities: { Q20: { labels: { pt: { value: 'Museu Nacional do Rio de Janeiro' } } } } },
    Q30: { entities: { Q30: { labels: { pt: { value: 'Universidade de Paris (Sorbonne)' } } } } },
  };
  const wikidataLeads = await expandEntityNetwork(
    { qid: 'Q10', kind: 'person', displayName: 'Bertha Lutz' },
    { depth: 1, maxCandidates: 10, profile },
    async (url) => {
      if (url.includes('sparql')) return { results: { bindings: [] } };
      const match = /Special:EntityData\/(Q\d+)\.json/.exec(url);
      return wikidataMock[match?.[1] ?? ''] ?? {};
    },
  );
  const chainLeads = buildPrivateChainLeads(
    wikidataLeads,
    new Map([['Q10', 'br:bertha-lutz']]),
    profile,
  );
  assert.equal(chainLeads.stubs.length, 2);
  assert.equal(chainLeads.hypotheses.length, 2);

  // Gate 6: Zero BlackStory bleed in profile outputs
  const serialized = JSON.stringify({ profile, decisions, dossier, chainLeads });
  assert.equal(/BlackStory|jim_crow|civil_rights_modern|us-census/iu.test(serialized), false);
});
