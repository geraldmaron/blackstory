/**
 * The evidence language both platforms print from. The two rules under test are the ones the
 * product keeps re-breaking: unrated is not a fourth grade, and a floor is a claim about assessed
 * strength that an unassessed record cannot satisfy.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  applyEvidenceFloor,
  evidenceLabel,
  evidenceMeterLabel,
  floorLabel,
  confidenceTierFromEvidenceInputs,
  gradeDescription,
  gradeForConfidence,
  gradeLabel,
  meetsEvidenceFloor,
  meterLevelForCoverage,
  meterLevelForTier,
  recordConfidenceTier,
  recordEvidenceInputs,
} from './evidence.js';

test('a tier maps to one letter, and unrated to none', () => {
  assert.equal(gradeForConfidence('high'), 'A');
  assert.equal(gradeForConfidence('medium'), 'B');
  assert.equal(gradeForConfidence('low'), 'C');
  assert.equal(gradeForConfidence('unrated'), null);
  assert.equal(gradeForConfidence('nonsense'), null);
});

test('unrated fills no segment and prints a placeholder, never a D', () => {
  assert.equal(meterLevelForTier('unrated'), 0);
  assert.equal(gradeLabel(gradeForConfidence('unrated')), '·');
  assert.equal(gradeDescription(null), 'Evidence not graded');
});

test('the visible label carries the grade and, when known, the count', () => {
  assert.equal(evidenceLabel('high', 2), 'Grade A · 2 sources');
  assert.equal(evidenceLabel('low', 1), 'Grade C · 1 source');
  assert.equal(evidenceLabel('unrated', 0), 'Not graded · 0 sources');
  assert.equal(evidenceLabel('medium'), 'Grade B');
});

test('the spoken label says nothing about a count the surface does not have', () => {
  assert.equal(evidenceMeterLabel('high', 4), 'Evidence grade A, 4 sources');
  assert.equal(evidenceMeterLabel('high'), 'Evidence grade A');
  assert.equal(evidenceMeterLabel('high', -1), 'Evidence grade A');
});

test('coverage is a three-step scale of its own', () => {
  assert.equal(meterLevelForCoverage('substantial'), 3);
  assert.equal(meterLevelForCoverage('partial'), 2);
  assert.equal(meterLevelForCoverage('minimal'), 1);
});

test('a letter floor excludes ungraded records; any admits them', () => {
  assert.equal(meetsEvidenceFloor('unrated', 'any'), true);
  assert.equal(meetsEvidenceFloor('unrated', 'C'), false);
  assert.equal(meetsEvidenceFloor('high', 'B'), true);
  assert.equal(meetsEvidenceFloor('low', 'B'), false);
  assert.equal(floorLabel('any'), 'Any');
  assert.equal(floorLabel('A'), 'A only');
  assert.equal(floorLabel('B'), 'B and up');
});

test('the floor predicate keeps stronger grades rather than matching exactly', () => {
  const features = [
    { properties: { confidenceTier: 'high' as const } },
    { properties: { confidenceTier: 'medium' as const } },
    { properties: { confidenceTier: 'unrated' as const } },
  ];
  assert.deepEqual(applyEvidenceFloor(features, 'B'), [features[0], features[1]]);
  assert.equal(applyEvidenceFloor(features, 'any').length, 3);
});

/**
 * The rule reached from the other end.
 *
 * `/records` does not hold a record's claims; it holds the grading inputs the publisher cached on
 * the slim search index and calls this. So the rule has to be correct over an input nobody
 * derived in this process — including one no claim list would produce, which is exactly what a
 * stale or half-written cached row looks like.
 */
test('confidenceTierFromEvidenceInputs applies the rule to inputs that arrived from a cache', () => {
  // Two lineages that may corroborate: the strongest level stands.
  assert.equal(
    confidenceTierFromEvidenceInputs({
      strongestClaimLevel: 'high',
      citedLineageKeys: ['npgallery.nps.gov', 'blackpast.org'],
      evidenceLineageKeys: ['npgallery.nps.gov', 'blackpast.org'],
    }),
    'high',
  );
  // Wikipedia is excluded HERE, not in the projection, so a cached row that recorded it is still
  // graded correctly: one corroborating lineage, stepped down.
  assert.equal(
    confidenceTierFromEvidenceInputs({
      strongestClaimLevel: 'high',
      citedLineageKeys: ['npgallery.nps.gov', 'wikipedia'],
      evidenceLineageKeys: ['npgallery.nps.gov', 'wikipedia'],
    }),
    'medium',
  );
  // Cited only to its own index row (zero corroborating non-Wikipedia evidence lineages): capped low.
  assert.equal(
    confidenceTierFromEvidenceInputs({
      strongestClaimLevel: 'high',
      citedLineageKeys: ['catalog.archives.gov'],
      evidenceLineageKeys: [],
    }),
    'low',
  );
  // Assessed by nobody is `unrated`; assessed and thinly sourced is a grade. A cached row must
  // keep those apart, which is why `citedLineageKeys` is stored alongside the evidence subset.
  assert.equal(
    confidenceTierFromEvidenceInputs({
      strongestClaimLevel: 'high',
      citedLineageKeys: [],
      evidenceLineageKeys: [],
    }),
    'unrated',
  );
  assert.equal(
    confidenceTierFromEvidenceInputs({
      strongestClaimLevel: 'unrated',
      citedLineageKeys: ['npgallery.nps.gov', 'blackpast.org'],
      evidenceLineageKeys: ['npgallery.nps.gov', 'blackpast.org'],
    }),
    'unrated',
  );
});

test('recordEvidenceInputs records what is cited and what may be read as evidence, and nothing else', () => {
  assert.deepEqual(
    recordEvidenceInputs([
      {
        confidenceLevel: 'high',
        claimRole: 'record_index',
        citationSource: 'catalog.archives.gov',
      },
      { confidenceLevel: 'medium', citation: { source: 'en.m.wikipedia.org' } },
      { confidenceLevel: 'low', citationSource: '  ' },
    ]),
    {
      strongestClaimLevel: 'high',
      // The nested wire spelling (`citation.source`) normalizes to the same lineage key as the
      // flat one, and a blank citation is no lineage at all.
      citedLineageKeys: ['catalog.archives.gov', 'wikipedia'],
      evidenceLineageKeys: ['wikipedia'],
    },
  );
});

test('recordConfidenceTier caps Wikipedia-only and single-source records below Grade A and B respectively', () => {
  // Wikipedia alone never earns Grade A or Grade B.
  assert.equal(
    recordConfidenceTier([
      { confidenceLevel: 'high', citationSource: 'wikipedia_api' },
      { confidenceLevel: 'high', citationSource: 'wikipedia_api' },
    ]),
    'low',
  );
  // A single independent non-Wikipedia source steps down from A to B.
  assert.equal(
    recordConfidenceTier([{ confidenceLevel: 'high', citationSource: 'npgallery.nps.gov' }]),
    'medium',
  );
});

test('recordConfidenceTier keeps grade A once a second independent lineage corroborates', () => {
  assert.equal(
    recordConfidenceTier([
      { confidenceLevel: 'high', citationSource: 'npgallery.nps.gov' },
      { confidenceLevel: 'high', citationSource: 'blackpast.org' },
    ]),
    'high',
  );
});

test('recordConfidenceTier does not let Wikipedia be the lineage that lifts a record to A', () => {
  // `claim-corroborate` lists counting Wikipedia as the second lineage under Never. It carried
  // 335 records to grade A before this.
  assert.equal(
    recordConfidenceTier([
      { confidenceLevel: 'high', citationSource: 'npgallery.nps.gov' },
      { confidenceLevel: 'medium', citationSource: 'en.wikipedia.org' },
    ]),
    'medium',
  );
  // Wikidata is the same lineage, not a third opinion.
  assert.equal(
    recordConfidenceTier([
      { confidenceLevel: 'high', citationSource: 'npgallery.nps.gov' },
      { confidenceLevel: 'high', citationSource: 'en.wikipedia.org' },
      { confidenceLevel: 'high', citationSource: 'wikidata.org' },
    ]),
    'medium',
  );
  // But a Wikipedia-only record has still been assessed. Graded low, never reported unrated.
  assert.equal(
    recordConfidenceTier([{ confidenceLevel: 'medium', citationSource: 'wikipedia_api' }]),
    'low',
  );
});

test('recordConfidenceTier does not let a record corroborate itself with its own index row', () => {
  // The real shape of nrhp-black-heritage-00000006: the listing and significance claims are the
  // NARA catalog row the record was seeded from, and the nomination form is the one document
  // anyone actually read. One corroborating lineage, so it cannot reach A. Every
  // claim states its role explicitly, matching what the publisher writes post-migration.
  assert.equal(
    recordConfidenceTier([
      {
        confidenceLevel: 'high',
        predicate: 'listing',
        claimRole: 'record_index',
        citationSource: 'catalog.archives.gov',
      },
      {
        confidenceLevel: 'high',
        predicate: 'significant for',
        claimRole: 'record_index',
        citationSource: 'catalog.archives.gov',
      },
      {
        confidenceLevel: 'high',
        predicate: 'source states',
        claimRole: 'evidence',
        citationSource: 'npgallery.nps.gov',
      },
      {
        confidenceLevel: 'medium',
        predicate: 'source states',
        claimRole: 'evidence',
        citationSource: 'en.wikipedia.org',
      },
    ]),
    'medium',
  );
  // Two documents read, neither of them the index row: genuinely corroborated.
  assert.equal(
    recordConfidenceTier([
      {
        confidenceLevel: 'high',
        predicate: 'listing',
        claimRole: 'record_index',
        citationSource: 'catalog.archives.gov',
      },
      {
        confidenceLevel: 'high',
        predicate: 'source states',
        claimRole: 'evidence',
        citationSource: 'npgallery.nps.gov',
      },
      {
        confidenceLevel: 'high',
        predicate: 'source states',
        claimRole: 'evidence',
        citationSource: 'blackpast.org',
      },
    ]),
    'high',
  );
  // A record carrying nothing but its index row is graded low, not reported unassessed or B.
  assert.equal(
    recordConfidenceTier([
      {
        confidenceLevel: 'high',
        predicate: 'listing',
        claimRole: 'record_index',
        citationSource: 'catalog.archives.gov',
      },
    ]),
    'low',
  );
});

test('recordConfidenceTier treats a claim missing claimRole as evidence, never inferred from its predicate', () => {
  // The predicate bridge is gone: every published claim now carries `claimRole`, so
  // a claim without it is not read as the record's own index row just because its predicate used
  // to describe one under the old bridge vocabulary. It counts toward corroboration like any
  // other claim — the explicit default the current schema demands, not an inference.
  assert.equal(
    recordConfidenceTier([
      { confidenceLevel: 'high', predicate: 'listing', citationSource: 'catalog.archives.gov' },
      {
        confidenceLevel: 'high',
        predicate: 'significant for',
        citationSource: 'catalog.archives.gov',
      },
      {
        confidenceLevel: 'high',
        predicate: 'source states',
        citationSource: 'npgallery.nps.gov',
      },
    ]),
    'high',
  );
  // Stating the role explicitly still excludes the index row from corroboration, and a predicate
  // outside the old bridge vocabulary is no obstacle to being named the index row.
  assert.equal(
    recordConfidenceTier([
      {
        confidenceLevel: 'high',
        predicate: 'source states',
        claimRole: 'record_index',
        citationSource: 'catalog.archives.gov',
      },
      {
        confidenceLevel: 'high',
        predicate: 'source states',
        claimRole: 'evidence',
        citationSource: 'npgallery.nps.gov',
      },
    ]),
    'medium',
  );
});

test('recordConfidenceTier does not let one publisher corroborate itself', () => {
  // Four spellings of Wikipedia are one excluded lineage, so they stay capped at low.
  assert.equal(
    recordConfidenceTier([
      { confidenceLevel: 'high', citationSource: 'wikipedia_api' },
      { confidenceLevel: 'high', citationSource: 'wikipedia.org' },
      { confidenceLevel: 'high', citationSource: 'en.wikipedia.org' },
      { confidenceLevel: 'high', citationSource: 'en.m.wikipedia.org' },
    ]),
    'low',
  );
  // Same for a bare subdomain prefix on any other host.
  assert.equal(
    recordConfidenceTier([
      { confidenceLevel: 'high', citationSource: 'www.nps.gov' },
      { confidenceLevel: 'high', citationSource: 'nps.gov' },
    ]),
    'medium',
  );
});

test('recordConfidenceTier excludes retracted claims from strongest tier and corroboration', () => {
  assert.equal(
    recordConfidenceTier([
      { confidenceLevel: 'low', citationSource: 'loc.gov' },
      {
        confidenceLevel: 'high',
        citationSource: 'nara.gov',
        retraction: { reason: 'Wrong date', retractedAt: '2026-01-01' },
      },
    ]),
    'low',
  );
  assert.equal(
    recordConfidenceTier([
      { confidenceLevel: 'high', citationSource: 'loc.gov', isRetracted: true },
    ]),
    'unrated',
  );
});

test('recordConfidenceTier reads the nested wire citation shape too', () => {
  // ClaimV1 and the phone's Claim nest what the projection keeps flat. Both must grade alike,
  // or the same record reads as two different assessments depending on the screen.
  assert.equal(
    recordConfidenceTier([
      { confidenceLevel: 'high', citation: { source: 'blackpast.org' } },
      { confidenceLevel: 'high', citation: { source: 'npgallery.nps.gov' } },
    ]),
    'high',
  );
  assert.equal(
    recordConfidenceTier([
      { confidenceLevel: 'high', citation: { source: 'catalog.archives.gov' } },
    ]),
    'medium',
  );
});

test('recordConfidenceTier reports unrated for a record nobody assessed', () => {
  assert.equal(recordConfidenceTier([]), 'unrated');
  // A claim with no citation at all cannot be graded, and is not therefore a low grade.
  assert.equal(recordConfidenceTier([{ confidenceLevel: 'high' }]), 'unrated');
  assert.equal(recordConfidenceTier([{ citationSource: 'nps.gov' }]), 'unrated');
});

test('recordConfidenceTier floors at low rather than inventing a fourth grade', () => {
  assert.equal(
    recordConfidenceTier([{ confidenceLevel: 'low', citationSource: 'nps.gov' }]),
    'low',
  );
  assert.equal(
    recordConfidenceTier([{ confidenceLevel: 'medium', citationSource: 'nps.gov' }]),
    'low',
  );
});
