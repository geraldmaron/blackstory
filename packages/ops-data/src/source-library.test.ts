import assert from 'node:assert/strict';
import test from 'node:test';
import {
  sourceLibraryQueryFromParams,
  querySourceLibrary,
  selectUnusedSourceLibraryCollections,
  type SourceLibraryCollectionWithDomains,
} from './source-library.js';
import { validateContract } from '@repo/research-kernel';

function makeCollection(
  overrides: Partial<SourceLibraryCollectionWithDomains> & {
    readonly policyId: string;
    readonly collection: string;
    readonly domains: readonly string[];
  },
): SourceLibraryCollectionWithDomains {
  return {
    policyVersion: '1',
    organizationId: `org_${overrides.policyId}`,
    publisher: overrides.collection,
    matchReasons: [],
    guidance: {
      schemaVersion: '1.0.0',
      subjects: ['Black political history', 'Reconstruction'],
      geography: ['United States'],
      periods: ['All periods'],
      documentTypes: ['historical_compilation'],
      searchMethods: ['Search by name and Congress.'],
      suitableEvidenceNeeds: ['record_fact', 'biographical_fact', 'chronology'],
      limitations: ['Verify dates against primary records.'],
      provenance: [`https://${overrides.domains[0] ?? 'example.org'}/about`],
      accessConditions: 'Public.',
      preservationConditions: 'Assess per item.',
      reviewStatus: 'reviewed',
      reviewedAt: '2026-12-22T14:00:00Z',
      reviewedBy: 'test',
    },
    claimFitness: [
      {
        sourceClass: 'historical_compilation',
        claimClass: 'record_fact',
        fitness: 'authoritative',
        limitations: [],
      },
      {
        sourceClass: 'historical_compilation',
        claimClass: 'community_identity',
        fitness: 'strong',
        limitations: [],
      },
    ],
    ...overrides,
  };
}

test('shared query rejects unknown fields, duplicate parameters and unbounded pagination', () => {
  for (const query of [
    'limit=101',
    'offset=-1',
    'question=a&question=b',
    'reliability=0.99',
    'limit=abc',
  ])
    assert.throws(() => sourceLibraryQueryFromParams(new URLSearchParams(query)));
  assert.deepEqual(sourceLibraryQueryFromParams(new URLSearchParams('question=school&offset=20')), {
    question: 'school',
    offset: 20,
  });
});
test('malformed reviewed guidance cannot receive profile authority', () => {
  assert.equal(
    validateContract('CollectionGuidance', { schemaVersion: '1.0.0', reviewStatus: 'reviewed' }).ok,
    false,
  );
});
test('question terms remain parameters and an empty page retains total accounting', async () => {
  let values: unknown[] | undefined;
  const result = await querySourceLibrary(
    {
      async query(_sql, args) {
        values = args;
        return { rows: [{ items: [], total: 12 }] };
      },
    },
    { question: "School'); DELETE FROM evidence.source_items; --", offset: 100, limit: 10 },
  );
  assert.equal(result.total, 12);
  assert.equal(result.nextOffset, null);
  assert.ok(!String(values![0]).includes("'"));
});

test('selectUnusedSourceLibraryCollections excludes used hosts, tried policies, wrong states, and unfit collections', () => {
  const house = makeCollection({
    policyId: 'collection-house-historian-baic',
    collection: 'House Historian BAIC',
    domains: ['history.house.gov'],
  });
  const delaware = makeCollection({
    policyId: 'collection-delaware',
    collection: 'Delaware Archives',
    domains: ['archives.delaware.gov'],
    guidance: {
      ...makeCollection({
        policyId: 'collection-delaware',
        collection: 'Delaware Archives',
        domains: ['archives.delaware.gov'],
      }).guidance,
      geography: ['Delaware'],
    },
  });
  const govinfo = makeCollection({
    policyId: 'collection-govinfo-legal',
    collection: 'GovInfo Enacted Legal Text',
    domains: ['www.govinfo.gov'],
    guidance: {
      ...makeCollection({
        policyId: 'collection-govinfo-legal',
        collection: 'GovInfo Enacted Legal Text',
        domains: ['www.govinfo.gov'],
      }).guidance,
      documentTypes: ['enacted_legal_record'],
      suitableEvidenceNeeds: ['legal_status', 'record_fact'],
    },
    claimFitness: [
      {
        sourceClass: 'enacted_legal_record',
        claimClass: 'community_identity',
        fitness: 'unfit',
        limitations: [],
      },
    ],
  });
  const nara = makeCollection({
    policyId: 'collection-nara-black-history',
    collection: 'NARA Black History',
    domains: ['www.archives.gov'],
    guidance: {
      ...makeCollection({
        policyId: 'collection-nara-black-history',
        collection: 'NARA Black History',
        domains: ['www.archives.gov'],
      }).guidance,
      documentTypes: ['archival_manuscript'],
      suitableEvidenceNeeds: ['community_identity', 'record_fact'],
    },
  });
  const tried = makeCollection({
    policyId: 'collection-tried-already',
    collection: 'Tried Collection',
    domains: ['tried.example.org'],
  });

  const selection = selectUnusedSourceLibraryCollections({
    collections: [house, delaware, govinfo, nara, tried],
    assertionClasses: ['community_identity'],
    usedUrls: ['https://history.house.gov/People/Detail/17121'],
    usedDocumentTypes: ['historical_compilation'],
    triedPolicyIds: ['collection-tried-already'],
    geography: 'Georgia',
    preferDifferentDocumentType: true,
  });

  assert.deepEqual(
    selection.recommendations.map((r) => r.entry.policyId),
    ['collection-nara-black-history'],
  );
  assert.equal(selection.recommendations[0]?.addsNewDocumentType, true);
  const reasonsByPolicy = Object.fromEntries(selection.skipped.map((s) => [s.policyId, s.reason]));
  assert.equal(reasonsByPolicy['collection-house-historian-baic'], 'already_used_host');
  assert.equal(reasonsByPolicy['collection-delaware'], 'wrong_geography');
  assert.equal(reasonsByPolicy['collection-govinfo-legal'], 'unfit_for_need');
  assert.equal(reasonsByPolicy['collection-tried-already'], 'already_tried_policy');
});
