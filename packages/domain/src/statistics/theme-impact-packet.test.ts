/** Tests for theme-impact packet builder and publish gates. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  THEME_IMPACT_MULTI_DECADE_CHECKLIST_ITEMS,
  THEME_IMPACT_PACKET_KIND,
  assertThemeImpactPacketMultiDecadeChecklist,
  assertThemeImpactPacketPublishable,
  buildThemeImpactPacket,
  createRedliningQ3FixturePacket,
  deriveDefaultMultiDecadeChecklist,
} from './theme-impact-packet.js';

test('buildThemeImpactPacket defaults to juxtaposition and freezes arrays', () => {
  const packet = createRedliningQ3FixturePacket();
  assert.equal(packet.kind, THEME_IMPACT_PACKET_KIND);
  assert.equal(packet.methodStance, 'juxtaposition');
  assert.equal(packet.status, 'draft');
  assert.ok(Object.isFrozen(packet));
  assert.ok(Object.isFrozen(packet.observations));
  assert.equal(packet.observations.length, 1);
  assert.equal(packet.gapStates[0], 'insufficient_evidence');
});

test('optional entityBinding uses conditional spread', () => {
  const withBinding = createRedliningQ3FixturePacket({
    entityBinding: { entityId: 'ent_fixture_place', purpose: 'map_panel' },
  });
  assert.equal(withBinding.entityBinding?.entityId, 'ent_fixture_place');
  const standalone = createRedliningQ3FixturePacket();
  assert.equal(standalone.entityBinding, undefined);
});

test('assertThemeImpactPacketPublishable requires provenance on published rows', () => {
  const incomplete = createRedliningQ3FixturePacket({
    status: 'published',
    observations: [
      {
        observationId: 'obs_bad',
        metricId: 'acs-homeownership-rate-black-county',
        estimate: 1,
        unit: 'percent',
        referencePeriod: '2022',
        provenance: {
          source: 'ACS',
          sourceUrl: '',
          retrievedAt: '2026-07-22T12:00:00.000Z',
          contentHash: 'sha256:x',
          humanCitation: 'cite',
        },
      },
    ],
  });
  assert.throws(() => assertThemeImpactPacketPublishable(incomplete), /sourceUrl/);
});

test('published fixture with complete provenance passes', () => {
  const packet = createRedliningQ3FixturePacket({ status: 'published' });
  assert.doesNotThrow(() => assertThemeImpactPacketPublishable(packet));
});

test('offline packet shape validation does not claim database evidence review', () => {
  const packet = createRedliningQ3FixturePacket({
    status: 'published',
    observations: [
      {
        ...createRedliningQ3FixturePacket().observations[0]!,
        anchors: [{ url: 'https://www.census.gov/anchor-a', label: 'Census' }],
      },
    ],
  });
  assert.doesNotThrow(() => assertThemeImpactPacketPublishable(packet));
});

test('gated_causal_claim without claim ids fails publish', () => {
  const packet = createRedliningQ3FixturePacket({
    status: 'published',
    methodStance: 'gated_causal_claim',
  });
  assert.throws(() => assertThemeImpactPacketPublishable(packet), /claimId|causalClaimIds/);
});

test('gated_causal_claim with causalClaimIds passes', () => {
  const packet = createRedliningQ3FixturePacket({
    status: 'published',
    methodStance: 'gated_causal_claim',
    causalClaimIds: ['claim_fixture_peer_reviewed'],
  });
  assert.doesNotThrow(() => assertThemeImpactPacketPublishable(packet));
});

test('empty published non-Q10 packet fails', () => {
  const packet = buildThemeImpactPacket({
    id: 'tip_empty',
    questionId: 'Q3',
    themeId: 'redlining',
    title: 'Empty',
    methodNote: 'note',
    geography: { geographyType: 'county', boundaryVersion: 'county-2020' },
    status: 'published',
    createdAt: '2026-07-22T15:00:00.000Z',
    updatedAt: '2026-07-22T15:00:00.000Z',
  });
  assert.throws(() => assertThemeImpactPacketPublishable(packet), /requires observations/);
});

test('Q10 methodology packet may publish without metrics', () => {
  const packet = buildThemeImpactPacket({
    id: 'tip_q10',
    questionId: 'Q10',
    themeId: 'cross_cutting',
    title: 'When is impact language allowed?',
    methodNote: 'Causal language only behind the claim confidence gate.',
    geography: { geographyType: 'nation', boundaryVersion: 'nation-2020', label: 'United States' },
    status: 'published',
    createdAt: '2026-07-22T15:00:00.000Z',
    updatedAt: '2026-07-22T15:00:00.000Z',
  });
  assert.doesNotThrow(() => assertThemeImpactPacketPublishable(packet));
});

test('published packet without multiDecadeChecklist fails closed', () => {
  const packet = buildThemeImpactPacket({
    id: 'tip_test_missing_checklist',
    questionId: 'Q3',
    themeId: 'redlining',
    title: 'Missing checklist',
    geography: { geographyType: 'county', boundaryVersion: 'county-2020' },
    methodNote: 'test',
    observations: [
      {
        observationId: 'obs1',
        metricId: 'm1',
        estimate: 1,
        unit: 'percent',
        referencePeriod: '2020',
        provenance: {
          source: 's',
          sourceUrl: 'https://example.com',
          retrievedAt: '2026-01-01T00:00:00.000Z',
          contentHash: 'sha256:x',
          humanCitation: 'cite',
        },
      },
    ],
    status: 'published',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    // multiDecadeChecklist omitted from the constructor call is impossible via
    // buildThemeImpactPacket (it always derives a default) — assert the raw gate
    // rejects a packet whose checklist was stripped after construction instead.
  });
  const stripped = { ...packet, multiDecadeChecklist: undefined } as typeof packet;
  assert.throws(
    () => assertThemeImpactPacketMultiDecadeChecklist(stripped),
    /requires multiDecadeChecklist/,
  );
});

test('deriveDefaultMultiDecadeChecklist marks every item present or an explicit gap_state', () => {
  const checklist = deriveDefaultMultiDecadeChecklist({
    observations: [],
    derived: [],
    artifacts: [],
    geography: { geographyType: 'county', boundaryVersion: 'county-2020' },
  });
  for (const item of THEME_IMPACT_MULTI_DECADE_CHECKLIST_ITEMS) {
    const entry = checklist[item];
    assert.ok(entry, `missing ${item}`);
    if (!entry.present) {
      assert.ok(entry.note.length > 0);
    }
  }
  assert.equal(checklist.primary_layer.present, false);
  assert.equal(checklist.crosswalk_layer.present, false);
});

test('Chicago redlining fixture publishes with an auto-derived checklist (crosswalk still a gap)', () => {
  const packet = createRedliningQ3FixturePacket({ status: 'published' });
  assert.doesNotThrow(() => assertThemeImpactPacketPublishable(packet));
  assert.equal(packet.multiDecadeChecklist?.primary_layer.present, true);
  assert.equal(packet.multiDecadeChecklist?.crosswalk_layer.present, false);
});

test('statutory_rule derived row publishes with statutoryCitation and fails without it', () => {
  const base = createRedliningQ3FixturePacket({ status: 'published' });
  const prov = base.observations[0]!.provenance;

  const valid = createRedliningQ3FixturePacket({
    status: 'published',
    derived: [
      {
        derivedId: 'der_stat_rule_28g',
        methodId: 'usc_841_cocaine_floor',
        value: 60,
        unit: 'months',
        status: 'statutory_rule',
        formula: '21 U.S.C. 841(b)(1)(B)(iii): 28g crack >= 28g trigger -> 60 months',
        inputObservationIds: [],
        statutoryCitation: 'Fair Sentencing Act of 2010, Pub. L. 111-220, 124 Stat. 2372',
        provenance: prov,
      },
    ],
  });
  assert.doesNotThrow(() => assertThemeImpactPacketPublishable(valid));

  const missingCitation = createRedliningQ3FixturePacket({
    status: 'published',
    derived: [
      {
        derivedId: 'der_stat_rule_missing',
        methodId: 'usc_841_cocaine_floor',
        value: 60,
        unit: 'months',
        status: 'statutory_rule',
        formula: '21 U.S.C. 841(b)(1)(B)(iii)',
        inputObservationIds: [],
        provenance: prov,
      },
    ],
  });
  assert.throws(() => assertThemeImpactPacketPublishable(missingCitation), /statutoryCitation/);
});

test('sourceConflicts validates pinned verbatim excerpts', () => {
  const valid = createRedliningQ3FixturePacket({
    status: 'published',
    sourceConflicts: [
      {
        conflictId: 'us:bjs-nps-2012-2013-seam',
        question: 'Can 2010-2012 BJS CSAT rates be graphed continuously into 2013-2023 NPS rates?',
        adoptedReading:
          'Keep a visible vintage seam between 2012 and 2013; do not compute cross-seam deltas.',
        alternatives: ['Plot one continuous line across 2010-2023.'],
        basis: 'All-age resident denominator (p20st) vs. adult 18+ resident denominator (p23st).',
        excerpts: [
          {
            citation: 'BJS Prisoners in 2020 Table 5 (p20st)',
            contentHash: 'sha256:bjs-p20st-t5',
            excerpt:
              'sentenced prisoners per 100,000 US residents of each race/ethnicity (all ages)',
          },
          {
            citation: 'BJS Prisoners in 2023 Table 6 (p23st)',
            contentHash: 'sha256:bjs-p23st-t6',
            excerpt:
              'Imprisonment rates of adult U.S. residents, age 18 or older, per 100,000 adult U.S. residents',
          },
        ],
      },
    ],
  });
  assert.doesNotThrow(() => assertThemeImpactPacketPublishable(valid));

  const onlyOneExcerpt = createRedliningQ3FixturePacket({
    status: 'published',
    sourceConflicts: [
      {
        conflictId: 'us:bad',
        question: 'Disputed vintage?',
        adoptedReading: 'Split.',
        alternatives: [],
        basis: 'Different denominators.',
        excerpts: [
          {
            citation: 'Only one',
            contentHash: 'sha256:one',
            excerpt: 'text',
          },
        ],
      },
    ],
  });
  assert.throws(
    () => assertThemeImpactPacketPublishable(onlyOneExcerpt),
    /at least 2 verbatim excerpts/,
  );
});
