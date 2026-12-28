import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EXTERNAL_SOURCE_GEOGRAPHIES } from '../external-data-sources.js';
import { computeGrowthRecord } from './combination-rules.js';
import {
  assertCoverageManifestComplete,
  assertExhibitPayloadWithinCacheBudget,
  assertNoSecondarySourceObservationLaundering,
  assertPublicRedistributionCleared,
  assertSmallCellSuppressed,
  assertValidStatisticalFlow,
} from './coverage-manifest.js';
import {
  assertDirectSingleHopCrosswalk,
  assertStudyFindingPublishable,
  evaluateStudyDisplayEligibility,
  type StudyFinding,
} from './study-scope-guard.js';
import { STATISTICAL_GEOGRAPHY_TYPES, asMetricId } from './types.js';

const DERENONCOURT_2022: StudyFinding = {
  id: 'study:derenoncourt-2022-aer',
  doi: '10.1257/aer.20200002',
  citationShort: 'Derenoncourt (2022)',
  title: 'Can You Move to Opportunity? Evidence from the Great Migration',
  authors: ['Ellora Derenoncourt'],
  publicationYear: 2022,
  venue: 'American Economic Review',
  identificationStrategy: 'instrumental_variables',
  estimandType: 'LATE',
  clearsCausalGate: true,
  causalClaimId: 'claim_great_migration_derenoncourt_2022',
  estimationGeographyKind: 'commuting_zone',
  inSampleCount: 130,
  inSampleJurisdictionIds: ['cz:24300', 'cz:11600'],
  treatmentSummary: '1940-1970 Black Southern migrant inflow shift-share IV',
  treatmentWindow: '1940-1970',
  outcomeWindow: '1996-2015',
  effectEstimate: -0.11,
  effectUnit: 'upward_mobility_rank_per_10pp',
  ciLower: -0.17,
  ciUpper: -0.05,
  sampleUniverse: '130 non-Southern commuting zones',
  limitations: [
    'Identifies destination institutional reaction on 1978-1983 cohorts rather than first-generation migrant wage gains',
  ],
  rivalContextNote:
    'Paired with Boustan (2010 QJE, 68 non-Southern SMSAs) as a complementary first-generation earnings and suburbanization channel.',
  sourceUrl: 'https://doi.org/10.1257/aer.20200002',
  retrievedAt: '2026-12-25T00:00:00.000Z',
  contentHash: 'a'.repeat(64),
};

test('STATISTICAL_GEOGRAPHY_TYPES and EXTERNAL_SOURCE_GEOGRAPHIES stay in 1:1 parity', () => {
  assert.deepEqual([...STATISTICAL_GEOGRAPHY_TYPES], [...EXTERNAL_SOURCE_GEOGRAPHIES]);
  assert.ok(STATISTICAL_GEOGRAPHY_TYPES.includes('township'));
  assert.ok(STATISTICAL_GEOGRAPHY_TYPES.includes('commuting_zone'));
  assert.ok(STATISTICAL_GEOGRAPHY_TYPES.includes('federal_district'));
});

test('computeGrowthRecord blocks cross-regime and Nonwhite-to-Negro seam spikes', () => {
  // 1960 Nonwhite vs 1970 Negro birthplace break
  assert.throws(
    () =>
      computeGrowthRecord(
        {
          observationId: 'obs:1960',
          estimate: 280_000,
          regimeId: 'sob-1950-1960-nonwhite',
          raceUniverseLabel: 'nonwhite',
        },
        {
          observationId: 'obs:1970',
          estimate: 232_510,
          regimeId: 'sob-1970-negro',
          raceUniverseLabel: 'negro',
        },
      ),
    /measurement regime break|race universe break/,
  );

  // 1989 DKKS per-capita mean (2019 USD) vs SCF family median (2025 USD)
  assert.throws(
    () =>
      computeGrowthRecord(
        {
          observationId: 'dkks:1989',
          estimate: 27_906,
          unitOfAnalysis: 'person',
          priceBasis: 'real_2019_usd',
        },
        {
          observationId: 'scf:1989',
          estimate: 10_850,
          unitOfAnalysis: 'family',
          priceBasis: 'real_2025_usd',
        },
      ),
    /unit of analysis mismatch.*price basis mismatch/,
  );

  // Within-regime compatible observations still compute cleanly
  const valid = computeGrowthRecord(
    {
      observationId: 'bjs:2013',
      estimate: 1818,
      regimeId: 'bjs-nps-adult-18plus',
      raceUniverseLabel: 'black_nh',
    },
    {
      observationId: 'bjs:2023',
      estimate: 1218,
      regimeId: 'bjs-nps-adult-18plus',
      raceUniverseLabel: 'black_nh',
    },
  );
  assert.equal(valid.absoluteChange, -600);
});

test('evaluateStudyDisplayEligibility blocks Mode 4 local effect-transfer on neighborhoods', () => {
  assert.doesNotThrow(() => assertStudyFindingPublishable(DERENONCOURT_2022));

  const bronzeville = evaluateStudyDisplayEligibility(DERENONCOURT_2022, {
    jurisdictionId: 'ent_bronzeville_001',
    geographyKind: 'neighborhood',
    ancestorJurisdictionIds: ['city:chicago-il', 'county:17031', 'cz:24300'],
  });
  assert.equal(bronzeville.displayMode, 'macro_study_context');
  assert.equal(bronzeville.allowLocalEffectAttribution, false);
  assert.equal(bronzeville.inStudySample, true);
  assert.match(bronzeville.scopeBadgeLabel, /130 commuting zone sample/);

  // Descriptive study claiming clearsCausalGate=true fails closed
  assert.throws(
    () =>
      assertStudyFindingPublishable({
        ...DERENONCOURT_2022,
        identificationStrategy: 'descriptive_decomposition',
        clearsCausalGate: true,
      }),
    /cannot set clearsCausalGate=true/,
  );
});

test('assertDirectSingleHopCrosswalk blocks 2-hop multiplication, 2020-housing on 1940 HOLC, and land-area population reallocation', () => {
  assert.throws(
    () =>
      assertDirectSingleHopCrosswalk({
        id: 'cw-2hop',
        fromJurisdictionId: 'holc:chi-d42',
        fromVintage: '1940',
        toJurisdictionId: 'tract:17031010300',
        toVintage: '2020',
        allocationBasis: 'contemporaneous_enumeration_weighted',
        hopCount: 2,
      }),
    /multi-hop pairwise weight multiplication is non-transitive/,
  );

  assert.throws(
    () =>
      assertDirectSingleHopCrosswalk({
        id: 'cw-demolition-bias',
        fromJurisdictionId: 'holc:chi-d42',
        fromVintage: '1940',
        toJurisdictionId: 'tract:17031010300',
        toVintage: '2020',
        allocationBasis: 'census_block_housing_weighted',
      }),
    /post-treatment demolition bias/,
  );

  assert.throws(
    () =>
      assertDirectSingleHopCrosswalk(
        {
          id: 'cw-land-only',
          fromJurisdictionId: 'holc:chi-d42',
          fromVintage: '1940',
          toJurisdictionId: 'tract:17031010300',
          toVintage: '2020',
          allocationBasis: 'land_area_only',
        },
        { reallocatesPopulationOrRates: true },
      ),
    /may only assert spatial overlap/,
  );

  const valid = assertDirectSingleHopCrosswalk({
    id: 'cw-ok',
    fromJurisdictionId: 'holc:chi-d42',
    fromVintage: '1940',
    toJurisdictionId: 'tract:17031010300',
    toVintage: '2020',
    allocationBasis: 'land_area_only',
    coverageFraction: 0.72,
  });
  assert.equal(valid.unmappedFraction, 0.28);
});

test('redistribution clearance, small-cell n<10 suppression, 256KB cache budget, stayer flows, and anti-laundering gates fail closed', () => {
  assert.throws(
    () => assertPublicRedistributionCleared('internal_research_only_blocked_public', 'nhgis@1'),
    /lacks public bulk redistribution clearance/,
  );
  assert.doesNotThrow(() =>
    assertPublicRedistributionCleared('public_domain_direct', 'census-pd@1'),
  );

  assert.throws(
    () =>
      assertSmallCellSuppressed({
        id: 'ussc:ndil:fy23:small',
        estimate: 72,
        cellCount: 4,
        suppressionStatus: 'published',
      }),
    /must be suppressed/,
  );
  assert.doesNotThrow(() =>
    assertSmallCellSuppressed({
      id: 'ussc:ndil:fy23:small',
      estimate: null,
      cellCount: 4,
      suppressionStatus: 'suppressed_small_cell',
    }),
  );

  assert.throws(
    () =>
      assertNoSecondarySourceObservationLaundering([
        {
          observationId: 'obs:epi:ba',
          provenance: { source: 'epi-racial-disparities-chartbook' },
        },
      ]),
    /launders secondary synthesis source/,
  );

  // Stayer self-cell allowed on birth_residence_stock, blocked on intercensal_gross_flow
  assert.doesNotThrow(() =>
    assertValidStatisticalFlow({
      id: 'flow:ms-stayers-1970',
      originJurisdictionId: 'state:28',
      destinationJurisdictionId: 'state:28',
      flowKind: 'birth_residence_stock',
      observationDateOrSpan: '1970-04-01',
      yearStart: 1970,
      yearEnd: 1970,
    }),
  );
  assert.throws(
    () =>
      assertValidStatisticalFlow({
        id: 'flow:ms-self-gross',
        originJurisdictionId: 'state:28',
        destinationJurisdictionId: 'state:28',
        flowKind: 'intercensal_gross_flow',
        observationDateOrSpan: '1965-1970',
        yearStart: 1965,
        yearEnd: 1970,
      }),
    /cannot have origin === destination/,
  );

  const bytes = assertExhibitPayloadWithinCacheBudget({
    slug: 'great-migration-corridors',
    metricId: asMetricId('census-birth-residence'),
    rows: [1, 2, 3],
  });
  assert.ok(bytes > 0 && bytes <= 256_000);
  assert.throws(
    () => assertExhibitPayloadWithinCacheBudget({ huge: 'x'.repeat(260_000) }),
    /exceeds 256000-byte ceiling/,
  );

  assert.throws(
    () =>
      assertCoverageManifestComplete(
        {
          exhibitSlug: 'great-migration',
          expectedDimensionDescription: 'state x decade',
          cells: { 'state:28:1970': 'published' },
        },
        ['state:28:1970', 'state:28:1930'],
      ),
    /missing explicit state.*state:28:1930/,
  );
});
