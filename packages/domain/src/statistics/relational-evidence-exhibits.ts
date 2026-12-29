/**
 * Content-addressed relational evidence exhibit contracts and verified direct-federal
 * snapshots for `/data` and `published.evidence_artifact_blobs`.
 *
 * Every numeric cell in these snapshots is derived deterministically from committed
 * public-domain federal sources in the repository (`twps0056-state-1790-1990.csv`,
 * `state-population-decades.json`, `usda-black-farm-operators-1900-2022.csv`,
 * `bjs-nps-p20stat02-full.csv`, `bjs-nps-p22stat01-full.csv`, `bjs-nps-p23stat01-full.csv`,
 * `bjs-nps-p23stt06-national-adult-rates.csv`, `ussc-quick-facts-drug-sentencing-fy2013-2023.csv`,
 * and `21 U.S.C. 841(b)(1)`). Missing or restricted historical series remain explicit
 * `CoverageManifest` entries (`not_measured`, `not_yet_acquired`, or `rights_gated`).
 */
import { sha256Json, type JsonValue } from '../publication/index.js';
import {
  assertCoverageManifestComplete,
  assertExhibitPayloadWithinCacheBudget,
  assertPublicRedistributionCleared,
  type CoverageManifest,
} from './coverage-manifest.js';
import {
  compareCocaineStatutoryFloors,
  type StatutoryComparisonRow,
} from './statutory-sentencing-rule.js';
import {
  assertStudyFindingPublishable,
  type StudyFinding,
  type StudyRelation,
} from './study-scope-guard.js';
import type { BulkRedistributionStatus, RaceUniverseLabel } from './types.js';

export const EVIDENCE_EXHIBIT_SCHEMA_VERSION = 'evidence.exhibit.v5' as const;

export const GREAT_MIGRATION_EXHIBIT_SLUG = 'great-migration-1900-1980' as const;
export const COCAINE_SENTENCING_EXHIBIT_SLUG = 'cocaine-sentencing-and-jurisdiction' as const;

export type EvidenceLaneKind =
  'observed' | 'modeled_or_statutory' | 'gated_causal_study' | 'gap_or_suppressed';

export type RelationalExhibitCitation = {
  readonly id: string;
  readonly label: string;
  readonly url: string;
  readonly citationKind: 'primary_public_record' | 'scholarly_doi';
  readonly bulkRedistributionStatus: BulkRedistributionStatus;
  readonly zeroLoginVerified: boolean;
};

export type FrozenEvidenceExhibit<TPayload> = {
  readonly schemaVersion: typeof EVIDENCE_EXHIBIT_SCHEMA_VERSION;
  readonly exhibitId: string;
  readonly slug: string;
  readonly themeId: string;
  readonly title: string;
  readonly subtitle: string;
  readonly framingNote: string;
  readonly coverageManifest: CoverageManifest;
  readonly expectedManifestCells: readonly string[];
  readonly studies: readonly StudyFinding[];
  readonly studyRelations: readonly StudyRelation[];
  readonly citations: readonly RelationalExhibitCitation[];
  readonly payload: TPayload;
  readonly contentHash: string;
  readonly uncompressedBytes: number;
  readonly servedFrom: 'postgres' | 'fixture';
};

export type FreezeEvidenceExhibitInput<TPayload> = Omit<
  FrozenEvidenceExhibit<TPayload>,
  'schemaVersion' | 'contentHash' | 'uncompressedBytes' | 'servedFrom'
> & {
  readonly servedFrom?: 'postgres' | 'fixture';
};

/**
 * Validates redistribution clearance, study scope gates, coverage-manifest completeness,
 * and the 256 KB uncompressed UTF-8 budget before computing the immutable SHA-256 content hash.
 */
export function freezeEvidenceExhibitBlob<TPayload>(
  input: FreezeEvidenceExhibitInput<TPayload>,
): FrozenEvidenceExhibit<TPayload> {
  assertCoverageManifestComplete(input.coverageManifest, input.expectedManifestCells);
  for (const citation of input.citations) {
    assertPublicRedistributionCleared(citation.bulkRedistributionStatus, citation.id);
    if (citation.citationKind === 'primary_public_record' && !citation.zeroLoginVerified) {
      throw new Error(
        `Primary public record citation "${citation.id}" must verify zero-login access (P-05)`,
      );
    }
  }
  for (const study of input.studies) {
    assertStudyFindingPublishable(study);
  }

  const hashTarget = {
    schemaVersion: EVIDENCE_EXHIBIT_SCHEMA_VERSION,
    exhibitId: input.exhibitId,
    slug: input.slug,
    themeId: input.themeId,
    title: input.title,
    subtitle: input.subtitle,
    framingNote: input.framingNote,
    coverageManifest: input.coverageManifest,
    expectedManifestCells: input.expectedManifestCells,
    studies: input.studies,
    studyRelations: input.studyRelations,
    citations: input.citations,
    payload: input.payload,
  };

  const uncompressedBytes = assertExhibitPayloadWithinCacheBudget(hashTarget);
  const contentHash = sha256Json(hashTarget as unknown as JsonValue).digest;

  return {
    ...hashTarget,
    contentHash,
    uncompressedBytes,
    servedFrom: input.servedFrom ?? 'fixture',
  };
}

// ---------------------------------------------------------------------------
// Pilot A: Great Migration (1900-1980, with 1900-2020 decennial Census spine)
// ---------------------------------------------------------------------------

export type GreatMigrationRegionalPoint = {
  readonly decade: number;
  readonly totalBlackPopulation: number;
  readonly southPct: number;
  readonly northeastPct: number;
  readonly midwestPct: number;
  readonly westPct: number;
  readonly raceUniverseLabel: RaceUniverseLabel;
  readonly seamNote?: string;
};

export type GreatMigrationConfederateStockRow = {
  readonly stateFips: string;
  readonly stateName: string;
  readonly black1910: number;
  readonly black1960: number;
  readonly black1970: number;
  readonly delta1910To1960: number;
  readonly grewInAbsoluteStock1910To1960: boolean;
};

export type GreatMigrationStateTrajectory = {
  readonly stateFips: string;
  readonly stateName: string;
  readonly role: 'receiving' | 'sending';
  readonly black1910: number;
  readonly black1940: number;
  readonly black1970: number;
  readonly black2020: number;
  readonly shareOfState1910Pct: number;
  readonly shareOfState1970Pct: number;
};

export type GreatMigrationAgriculturalPoint = {
  readonly year: number;
  readonly blackPrincipalOperators: number;
  readonly totalUsFarms: number;
  readonly blackShareOfUsFarmsPct: number;
  readonly seriesBasis: string;
  readonly regimeNote?: string;
};

export type GreatMigrationRegimeSeam = {
  readonly id: string;
  readonly spanLabel: string;
  readonly raceUniverseLabel: RaceUniverseLabel | 'not_measured';
  readonly status: 'observed' | 'modeled' | 'not_measured' | 'rights_gated';
  readonly detail: string;
};

export type GreatMigrationExhibitPayload = {
  readonly regionalShares: readonly GreatMigrationRegionalPoint[];
  readonly confederateStockParadox: {
    readonly grewCount1910To1960: number;
    readonly totalConfederateStates: number;
    readonly explanation: string;
    readonly states: readonly GreatMigrationConfederateStockRow[];
  };
  readonly stateTrajectories: readonly GreatMigrationStateTrajectory[];
  readonly agriculturalPushSpine: readonly GreatMigrationAgriculturalPoint[];
  readonly regimeSeams: readonly GreatMigrationRegimeSeam[];
};

export const GREAT_MIGRATION_STUDIES: readonly StudyFinding[] = [
  {
    id: 'study:boustan-2010-qje-white-flight',
    doi: '10.1162/qjec.2010.125.1.417',
    citationShort: 'Boustan (2010), Quarterly Journal of Economics 125(1): 417-443',
    title: 'Was Postwar Suburbanization "White Flight"? Evidence from the Black Migration',
    authors: ['Boustan'],
    publicationYear: 2010,
    venue: 'Quarterly Journal of Economics',
    identificationStrategy: 'instrumental_variables',
    estimandType: 'LATE',
    clearsCausalGate: true,
    causalClaimId: 'claim_study_boustan_2010_white_flight_68_smsa',
    estimationGeographyKind: 'cbsa',
    inSampleCount: 68,
    inSampleJurisdictionIds: [],
    treatmentSummary:
      'Black in-migration into northern and western central cities instrumented via Southern local agricultural push conditions along pre-1940 state-to-SMSA settlement links',
    treatmentWindow: '1940-1970',
    outcomeWindow: '1940-1970',
    outcomeMetricId: 'central-city-white-departures-per-black-arrival',
    effectEstimate: 2.7,
    effectUnit: 'white_departures_per_black_arrival',
    ciLower: null,
    ciUpper: null,
    sampleUniverse: '68 non-Southern Standard Metropolitan Statistical Areas (SMSAs), 1940-1970',
    limitations: [
      'Estimated across 68 non-Southern SMSAs as an aggregate local average treatment effect; cannot be multiplied onto one neighborhood or suburb to attribute local population counts.',
      'Combines direct residential turnover with municipal fiscal and housing-price responses inside metropolitan boundaries.',
    ],
    rivalContextNote:
      'Baum-Snow (2007, Quarterly Journal of Economics) shows interstate highway rays independently decentralized central-city populations during the same 1950-1990 postwar decades.',
    sourceUrl: 'https://doi.org/10.1162/qjec.2010.125.1.417',
    retrievedAt: '2026-12-26T00:00:00.000Z',
    contentHash: '9b4450d6d4ec1c8f9793a84a8e416e472729fd964be70fd7a885c1b808eb1101',
  },
  {
    id: 'study:derenoncourt-2022-aer-great-migration-mobility',
    doi: '10.1257/aer.20200002',
    citationShort: 'Derenoncourt (2022), American Economic Review 112(2): 369-408',
    title: 'Can You Move to Opportunity? Evidence from the Great Migration',
    authors: ['Derenoncourt'],
    publicationYear: 2022,
    venue: 'American Economic Review',
    identificationStrategy: 'instrumental_variables',
    estimandType: 'LATE',
    clearsCausalGate: true,
    causalClaimId: 'claim_study_derenoncourt_2022_great_migration_130_cz',
    estimationGeographyKind: 'commuting_zone',
    inSampleCount: 130,
    inSampleJurisdictionIds: [],
    treatmentSummary:
      '1940-1970 Black population share shock in northern and western destinations instrumented via Southern county push factors interacted with 1935-1940 migrant networks',
    treatmentWindow: '1940-1970',
    outcomeWindow: '1996-2015',
    outcomeMetricId: 'intergenerational-upward-mobility-rank-gap',
    effectEstimate: -0.27,
    effectUnit: 'share_of_northern_upward_mobility_gap_explained',
    ciLower: null,
    ciUpper: null,
    sampleUniverse: '130 non-Southern Commuting Zones (CZs)',
    limitations: [
      'Identifies commuting-zone-wide institutional and public-investment responses (policing, suburban municipal fragmentation, private school exit) across 130 non-Southern CZs, not individual migrant family gains.',
      'Moving north still raised first-generation migrant household earnings relative to staying in the Jim Crow South; the negative shock accrued to later cohorts growing up in destination CZs after institutional pullback.',
    ],
    rivalContextNote:
      'Collins and Wanamaker (2014, American Economic Review) estimate large positive individual wage gains for Southern-born Black men who migrated north between 1910 and 1930, distinguishing migrant-level gains from later destination-wide institutional backlash.',
    sourceUrl: 'https://doi.org/10.1257/aer.20200002',
    retrievedAt: '2026-12-26T00:00:00.000Z',
    contentHash: 'e6d2197fb7a1a8a32049f1280c766d2d8e5f61d74a15bc9a1fb2c1c283993202',
  },
];

export const GREAT_MIGRATION_STUDY_RELATIONS: readonly StudyRelation[] = [
  {
    findingId: 'study:derenoncourt-2022-aer-great-migration-mobility',
    relatedFindingId: 'study:boustan-2010-qje-white-flight',
    relationType: 'complementary_outcome_channel',
    summaryNote:
      'Boustan (2010) measures postwar White suburban departure across 68 SMSAs (1940-1970); Derenoncourt (2022) traces how suburban fragmentation, school sorting, and local policing spending across 130 non-Southern commuting zones reduced later-cohort Black upward mobility.',
  },
];

export const GREAT_MIGRATION_EXPECTED_MANIFEST_CELLS = [
  'state_stock:1790_1990:twps0056',
  'state_stock:2000_2020:decennial_pl',
  'usda_ag_operators:1900_1959:principal_operator',
  'usda_ag_sharecroppers:post_1959',
  'county_net_migration:1910_1949:black',
  'state_of_birth_matrix:1900_1940_1970:negro',
  'state_of_birth_matrix:1950_1960:nonwhite',
  'county_net_migration:1950_1970:usda_ers_nonwhite',
  'nhgis_uw_apl_harmonized_extracts',
] as const;

export const GREAT_MIGRATION_EXHIBIT_FIXTURE: FrozenEvidenceExhibit<GreatMigrationExhibitPayload> =
  freezeEvidenceExhibitBlob({
    exhibitId: 'exhibit:great-migration-1900-1980',
    slug: GREAT_MIGRATION_EXHIBIT_SLUG,
    themeId: 'population_migration',
    title:
      'How six million Black southerners remade American cities, and what met them when they arrived',
    subtitle:
      'U.S. Census state and regional enumerations (1900 to 2020), the collapse of Black Southern farming (1900 to 1997), and metropolitan IV studies of white flight and northern municipal pullback',
    framingNote:
      'In 1910, forty-five years after Emancipation, nine in ten Black Americans (89.03%) still lived in the South, where three-quarters of Black farmers worked land they did not own as tenants or sharecroppers. Over the next sixty years, roughly six million Black southerners walked out of Jim Crow, cutting the South to 53.01% of Black America by 1970 while multiplying Black communities across New York, Chicago, Detroit, Philadelphia, and California. Births still outpaced departures in 7 of 11 former Confederate states between 1910 and 1960, hiding massive out-migration inside raw state headcounts, and northern metros answered Black arrival with white suburban flight and municipal disinvestment that undercut upward mobility for later generations.',
    coverageManifest: {
      exhibitSlug: GREAT_MIGRATION_EXHIBIT_SLUG,
      expectedDimensionDescription:
        'State/regional decennial Black resident stocks (1900-2020), USDA principal farm operators (1900-1997), state-of-birth regimes, and county net-migration archival boundaries',
      cells: {
        'state_stock:1790_1990:twps0056': 'published',
        'state_stock:2000_2020:decennial_pl': 'published',
        'usda_ag_operators:1900_1959:principal_operator': 'published',
        'usda_ag_sharecroppers:post_1959': 'not_measured',
        'county_net_migration:1910_1949:black': 'not_measured',
        'state_of_birth_matrix:1900_1940_1970:negro': 'not_yet_acquired',
        'state_of_birth_matrix:1950_1960:nonwhite': 'not_yet_acquired',
        'county_net_migration:1950_1970:usda_ers_nonwhite': 'not_yet_acquired',
        nhgis_uw_apl_harmonized_extracts: 'rights_gated',
      },
      notes: {
        'usda_ag_sharecroppers:post_1959':
          'U.S. Census of Agriculture discontinued separate sharecropper enumeration after the 1959 census.',
        'county_net_migration:1910_1949:black':
          'No public county-level Black net-migration dataset exists for 1910 to 1949 (Lee et al. 1957 is state-level; ICPSR 0020 covers 1930-1950 under ICPSR redistribution terms).',
        'state_of_birth_matrix:1950_1960:nonwhite':
          '1950 Census Special Report P-E No. 4A and 1960 Census PC(2)-2A tabulate State of Birth under White / Nonwhite rather than Black alone.',
        'county_net_migration:1950_1970:usda_ers_nonwhite':
          'USDA Economic Research Service Statistical Bulletins 336 and 541 (Bowles) estimate 1950-1970 county survival-ratio net migration under White / Nonwhite.',
        nhgis_uw_apl_harmonized_extracts:
          'IPUMS NHGIS and UW-Madison Applied Population Laboratory bulk redistribution stays gated until written permission is recorded in evidence.source_policy_redistribution_clearances.',
      },
    },
    expectedManifestCells: GREAT_MIGRATION_EXPECTED_MANIFEST_CELLS,
    studies: GREAT_MIGRATION_STUDIES,
    studyRelations: GREAT_MIGRATION_STUDY_RELATIONS,
    citations: [
      {
        id: 'cite:census-twps0056-2002',
        label:
          'U.S. Census Bureau, Population Division Working Paper No. 56 (Gibson and Jung, 2002), Historical Census Statistics on Population Totals by Race, 1790 to 1990',
        url: 'https://www.census.gov/library/working-papers/2002/demo/POP-twps0056.html',
        citationKind: 'primary_public_record',
        bulkRedistributionStatus: 'public_domain_direct',
        zeroLoginVerified: true,
      },
      {
        id: 'cite:census-pc2-2a-1970',
        label:
          'U.S. Census Bureau, 1970 Census of Population Subject Report PC(2)-2A: State of Birth (1973)',
        url: 'https://www.census.gov/library/publications/1973/dec/pc-2-2a.html',
        citationKind: 'primary_public_record',
        bulkRedistributionStatus: 'public_domain_direct',
        zeroLoginVerified: true,
      },
      {
        id: 'cite:usda-nass-ach22-10',
        label:
          'USDA National Agricultural Statistics Service, Historical Census of Agriculture and 2022 Census Highlights: Black Producers (ACH22-10, 2024)',
        url: 'https://www.nass.usda.gov/sites/default/files/publications/Highlights/2024/Census22_HL_BlackProducers.pdf',
        citationKind: 'primary_public_record',
        bulkRedistributionStatus: 'public_domain_direct',
        zeroLoginVerified: true,
      },
      {
        id: 'cite:boustan-2010-qje',
        label:
          'Leah Platt Boustan (2010), Was Postwar Suburbanization "White Flight"? Evidence from the Black Migration, Quarterly Journal of Economics 125(1): 417-443',
        url: 'https://doi.org/10.1162/qjec.2010.125.1.417',
        citationKind: 'scholarly_doi',
        bulkRedistributionStatus: 'public_domain_direct',
        zeroLoginVerified: false,
      },
      {
        id: 'cite:derenoncourt-2022-aer',
        label:
          'Ellora Derenoncourt (2022), Can You Move to Opportunity? Evidence from the Great Migration, American Economic Review 112(2): 369-408',
        url: 'https://doi.org/10.1257/aer.20200002',
        citationKind: 'scholarly_doi',
        bulkRedistributionStatus: 'public_domain_direct',
        zeroLoginVerified: false,
      },
    ],
    payload: {
      regionalShares: [
        {
          decade: 1900,
          totalBlackPopulation: 8_833_994,
          southPct: 89.69,
          northeastPct: 4.36,
          midwestPct: 5.61,
          westPct: 0.34,
          raceUniverseLabel: 'negro',
        },
        {
          decade: 1910,
          totalBlackPopulation: 9_827_763,
          southPct: 89.03,
          northeastPct: 4.93,
          midwestPct: 5.53,
          westPct: 0.52,
          raceUniverseLabel: 'negro',
        },
        {
          decade: 1920,
          totalBlackPopulation: 10_463_131,
          southPct: 85.18,
          northeastPct: 6.49,
          midwestPct: 7.58,
          westPct: 0.75,
          raceUniverseLabel: 'negro',
        },
        {
          decade: 1930,
          totalBlackPopulation: 11_891_143,
          southPct: 78.73,
          northeastPct: 9.65,
          midwestPct: 10.61,
          westPct: 1.01,
          raceUniverseLabel: 'negro',
        },
        {
          decade: 1940,
          totalBlackPopulation: 12_865_518,
          southPct: 76.99,
          northeastPct: 10.65,
          midwestPct: 11.04,
          westPct: 1.33,
          raceUniverseLabel: 'negro',
        },
        {
          decade: 1950,
          totalBlackPopulation: 15_042_286,
          southPct: 67.98,
          northeastPct: 13.42,
          midwestPct: 14.81,
          westPct: 3.79,
          raceUniverseLabel: 'negro',
          seamNote:
            'State resident stock enumerates Negro separately, whereas 1950 State of Birth (P-E No. 4A) tabulates Nonwhite.',
        },
        {
          decade: 1960,
          totalBlackPopulation: 18_871_831,
          southPct: 59.94,
          northeastPct: 16.05,
          midwestPct: 18.26,
          westPct: 5.75,
          raceUniverseLabel: 'negro',
          seamNote:
            'Alaska and Hawaii enter state totals; 1960 State of Birth (PC(2)-2A) tabulates Nonwhite.',
        },
        {
          decade: 1970,
          totalBlackPopulation: 22_580_289,
          southPct: 53.01,
          northeastPct: 19.24,
          midwestPct: 20.25,
          westPct: 7.5,
          raceUniverseLabel: 'black',
          seamNote:
            'End of the Great Migration decline in Southern national share (53.01%, down 36.02 pp from 1910; series trough 52.79% in 1990).',
        },
        {
          decade: 1980,
          totalBlackPopulation: 26_495_025,
          southPct: 53.02,
          northeastPct: 18.3,
          midwestPct: 20.14,
          westPct: 8.54,
          raceUniverseLabel: 'black',
        },
        {
          decade: 1990,
          totalBlackPopulation: 29_986_060,
          southPct: 52.79,
          northeastPct: 18.72,
          midwestPct: 19.06,
          westPct: 9.43,
          raceUniverseLabel: 'black',
        },
        {
          decade: 2000,
          totalBlackPopulation: 34_658_190,
          southPct: 54.77,
          northeastPct: 17.6,
          midwestPct: 18.75,
          westPct: 8.88,
          raceUniverseLabel: 'black_alone',
          seamNote:
            '2000 Census introduces multiple-race reporting; series tracks Black or African American alone.',
        },
        {
          decade: 2010,
          totalBlackPopulation: 38_929_319,
          southPct: 56.53,
          northeastPct: 16.83,
          midwestPct: 17.86,
          westPct: 8.79,
          raceUniverseLabel: 'black_alone',
        },
        {
          decade: 2020,
          totalBlackPopulation: 41_104_200,
          southPct: 57.37,
          northeastPct: 16.13,
          midwestPct: 17.59,
          westPct: 8.91,
          raceUniverseLabel: 'black_alone',
        },
      ],
      confederateStockParadox: {
        grewCount1910To1960: 7,
        totalConfederateStates: 11,
        explanation:
          'Between 1910 and 1960, 7 of the 11 former Confederate states increased in total Black resident headcount because births minus deaths exceeded net out-migration, even as the Census South fell from 89.03% to 59.94% of the national Black population (and 53.01% by 1970). Only Mississippi, Georgia, Arkansas, and South Carolina declined in absolute Black headcount over 1910 to 1960.',
        states: [
          {
            stateFips: '01',
            stateName: 'Alabama',
            black1910: 908_282,
            black1960: 980_271,
            black1970: 903_467,
            delta1910To1960: 71_989,
            grewInAbsoluteStock1910To1960: true,
          },
          {
            stateFips: '05',
            stateName: 'Arkansas',
            black1910: 442_891,
            black1960: 388_787,
            black1970: 352_445,
            delta1910To1960: -54_104,
            grewInAbsoluteStock1910To1960: false,
          },
          {
            stateFips: '12',
            stateName: 'Florida',
            black1910: 308_669,
            black1960: 880_186,
            black1970: 1_041_651,
            delta1910To1960: 571_517,
            grewInAbsoluteStock1910To1960: true,
          },
          {
            stateFips: '13',
            stateName: 'Georgia',
            black1910: 1_176_987,
            black1960: 1_122_596,
            black1970: 1_187_149,
            delta1910To1960: -54_391,
            grewInAbsoluteStock1910To1960: false,
          },
          {
            stateFips: '22',
            stateName: 'Louisiana',
            black1910: 713_874,
            black1960: 1_039_207,
            black1970: 1_086_832,
            delta1910To1960: 325_333,
            grewInAbsoluteStock1910To1960: true,
          },
          {
            stateFips: '28',
            stateName: 'Mississippi',
            black1910: 1_009_487,
            black1960: 915_743,
            black1970: 815_770,
            delta1910To1960: -93_744,
            grewInAbsoluteStock1910To1960: false,
          },
          {
            stateFips: '37',
            stateName: 'North Carolina',
            black1910: 697_843,
            black1960: 1_116_021,
            black1970: 1_126_478,
            delta1910To1960: 418_178,
            grewInAbsoluteStock1910To1960: true,
          },
          {
            stateFips: '45',
            stateName: 'South Carolina',
            black1910: 835_843,
            black1960: 829_291,
            black1970: 789_041,
            delta1910To1960: -6_552,
            grewInAbsoluteStock1910To1960: false,
          },
          {
            stateFips: '47',
            stateName: 'Tennessee',
            black1910: 473_088,
            black1960: 586_876,
            black1970: 621_261,
            delta1910To1960: 113_788,
            grewInAbsoluteStock1910To1960: true,
          },
          {
            stateFips: '48',
            stateName: 'Texas',
            black1910: 690_049,
            black1960: 1_187_125,
            black1970: 1_399_005,
            delta1910To1960: 497_076,
            grewInAbsoluteStock1910To1960: true,
          },
          {
            stateFips: '51',
            stateName: 'Virginia',
            black1910: 671_096,
            black1960: 816_258,
            black1970: 861_368,
            delta1910To1960: 145_162,
            grewInAbsoluteStock1910To1960: true,
          },
        ],
      },
      stateTrajectories: [
        {
          stateFips: '36',
          stateName: 'New York',
          role: 'receiving',
          black1910: 134_191,
          black1940: 571_221,
          black1970: 2_168_949,
          black2020: 2_986_172,
          shareOfState1910Pct: 1.47,
          shareOfState1970Pct: 11.89,
        },
        {
          stateFips: '17',
          stateName: 'Illinois',
          role: 'receiving',
          black1910: 109_049,
          black1940: 387_446,
          black1970: 1_425_674,
          black2020: 1_808_271,
          shareOfState1910Pct: 1.93,
          shareOfState1970Pct: 12.83,
        },
        {
          stateFips: '06',
          stateName: 'California',
          role: 'receiving',
          black1910: 21_645,
          black1940: 124_306,
          black1970: 1_400_143,
          black2020: 2_237_044,
          shareOfState1910Pct: 0.91,
          shareOfState1970Pct: 7.02,
        },
        {
          stateFips: '42',
          stateName: 'Pennsylvania',
          role: 'receiving',
          black1910: 193_919,
          black1940: 470_172,
          black1970: 1_016_514,
          black2020: 1_423_169,
          shareOfState1910Pct: 2.53,
          shareOfState1970Pct: 8.62,
        },
        {
          stateFips: '26',
          stateName: 'Michigan',
          role: 'receiving',
          black1910: 17_115,
          black1940: 208_345,
          black1970: 991_066,
          black2020: 1_376_579,
          shareOfState1910Pct: 0.61,
          shareOfState1970Pct: 11.17,
        },
        {
          stateFips: '39',
          stateName: 'Ohio',
          role: 'receiving',
          black1910: 111_452,
          black1940: 339_461,
          black1970: 970_477,
          black2020: 1_478_781,
          shareOfState1910Pct: 2.34,
          shareOfState1970Pct: 9.11,
        },
        {
          stateFips: '34',
          stateName: 'New Jersey',
          role: 'receiving',
          black1910: 89_760,
          black1940: 226_973,
          black1970: 770_292,
          black2020: 1_219_770,
          shareOfState1910Pct: 3.54,
          shareOfState1970Pct: 10.75,
        },
        {
          stateFips: '28',
          stateName: 'Mississippi',
          role: 'sending',
          black1910: 1_009_487,
          black1940: 1_074_578,
          black1970: 815_770,
          black2020: 1_084_481,
          shareOfState1910Pct: 56.17,
          shareOfState1970Pct: 36.8,
        },
        {
          stateFips: '01',
          stateName: 'Alabama',
          role: 'sending',
          black1910: 908_282,
          black1940: 983_290,
          black1970: 903_467,
          black2020: 1_296_162,
          shareOfState1910Pct: 42.48,
          shareOfState1970Pct: 26.23,
        },
        {
          stateFips: '13',
          stateName: 'Georgia',
          role: 'sending',
          black1910: 1_176_987,
          black1940: 1_084_927,
          black1970: 1_187_149,
          black2020: 3_320_513,
          shareOfState1910Pct: 45.11,
          shareOfState1970Pct: 25.87,
        },
        {
          stateFips: '45',
          stateName: 'South Carolina',
          role: 'sending',
          black1910: 835_843,
          black1940: 814_164,
          black1970: 789_041,
          black2020: 1_280_531,
          shareOfState1910Pct: 55.16,
          shareOfState1970Pct: 30.46,
        },
      ],
      agriculturalPushSpine: [
        {
          year: 1900,
          blackPrincipalOperators: 746_717,
          totalUsFarms: 5_739_657,
          blackShareOfUsFarmsPct: 13.01,
          seriesBasis: 'principal_operator',
        },
        {
          year: 1910,
          blackPrincipalOperators: 893_370,
          totalUsFarms: 6_361_502,
          blackShareOfUsFarmsPct: 14.04,
          seriesBasis: 'principal_operator',
        },
        {
          year: 1920,
          blackPrincipalOperators: 925_708,
          totalUsFarms: 6_448_343,
          blackShareOfUsFarmsPct: 14.36,
          seriesBasis: 'principal_operator',
          regimeNote: 'Peak Black principal operators (~76% tenants and sharecroppers).',
        },
        {
          year: 1930,
          blackPrincipalOperators: 882_850,
          totalUsFarms: 6_288_648,
          blackShareOfUsFarmsPct: 14.04,
          seriesBasis: 'principal_operator',
        },
        {
          year: 1940,
          blackPrincipalOperators: 681_790,
          totalUsFarms: 6_096_799,
          blackShareOfUsFarmsPct: 11.18,
          seriesBasis: 'principal_operator',
        },
        {
          year: 1950,
          blackPrincipalOperators: 559_980,
          totalUsFarms: 5_382_162,
          blackShareOfUsFarmsPct: 10.4,
          seriesBasis: 'principal_operator',
        },
        {
          year: 1959,
          blackPrincipalOperators: 272_541,
          totalUsFarms: 3_710_503,
          blackShareOfUsFarmsPct: 7.35,
          seriesBasis: 'principal_operator',
          regimeNote: 'Final Census of Agriculture year enumerating sharecroppers separately.',
        },
        {
          year: 1969,
          blackPrincipalOperators: 87_393,
          totalUsFarms: 2_730_250,
          blackShareOfUsFarmsPct: 3.2,
          seriesBasis: 'principal_operator',
        },
        {
          year: 1978,
          blackPrincipalOperators: 37_351,
          totalUsFarms: 2_479_937,
          blackShareOfUsFarmsPct: 1.51,
          seriesBasis: 'principal_operator_post1974_def',
          regimeNote: '1974 federal farm definition raised threshold to $1,000 in annual sales.',
        },
        {
          year: 1982,
          blackPrincipalOperators: 33_250,
          totalUsFarms: 2_240_976,
          blackShareOfUsFarmsPct: 1.48,
          seriesBasis: 'principal_operator_post1974_def',
        },
        {
          year: 1997,
          blackPrincipalOperators: 18_451,
          totalUsFarms: 1_911_859,
          blackShareOfUsFarmsPct: 0.97,
          seriesBasis: 'principal_operator_post1974_def',
        },
      ],
      regimeSeams: [
        {
          id: 'seam:state-of-birth-1950-1960-nonwhite',
          spanLabel: '1950 to 1960 State of Birth & 1950 to 1970 USDA ERS Net Migration',
          raceUniverseLabel: 'nonwhite',
          status: 'modeled',
          detail:
            'Census Special Reports P-E No. 4A (1950) and PC(2)-2A (1960) and USDA ERS Bulletins 336/541 tabulate Nonwhite rather than Black, combining Indigenous, Asian, and Black residents in Western states.',
        },
        {
          id: 'seam:county-net-migration-1910-1949-unmeasured',
          spanLabel: '1910 to 1949 County Net Migration',
          raceUniverseLabel: 'not_measured',
          status: 'not_measured',
          detail:
            'No public federal county-level Black net-migration table exists before 1950; pre-1950 survival-ratio estimates (Lee et al. 1957) exist at the state level.',
        },
        {
          id: 'seam:census-2000-black-alone',
          spanLabel: '2000 to 2020 Decennial Census',
          raceUniverseLabel: 'black_alone',
          status: 'observed',
          detail:
            'Respondents could select multiple race categories beginning in 2000; state trajectory rows track Black or African American alone for comparability.',
        },
      ],
    },
  });

// ---------------------------------------------------------------------------
// Pilot B: Cocaine Statutory Thresholds, USSC Caseloads & State Custody Scale
// ---------------------------------------------------------------------------

export type JurisdictionCustodyHeadcountRow = {
  readonly year: number;
  readonly federalTotal: number;
  readonly stateTotal: number;
  readonly combinedTotal: number;
  readonly federalSharePct: number;
  readonly stateSharePct: number;
  readonly federalBlack: number;
  readonly stateBlack: number;
  readonly federalShareOfBlackPrisonersPct: number;
  readonly stateShareOfBlackPrisonersPct: number;
  readonly sourceTable: string;
};

export type AdultImprisonmentRatePoint = {
  readonly year: number;
  readonly totalPer100kAdults: number;
  readonly federalPer100kAdults: number;
  readonly statePer100kAdults: number;
  readonly federalShareOfSentencedRatePct: number;
  readonly blackPer100kAdults: number;
  readonly whitePer100kAdults: number;
  readonly hispanicPer100kAdults: number;
};

export type UsscQuickFactsPoint = {
  readonly fiscalYear: number;
  readonly crackAverageSentenceMonths: number;
  readonly powderAverageSentenceMonths: number | null;
  readonly crackBlackDefendantSharePct: number | null;
  readonly postBookerAdvisory: boolean;
  readonly crackSourceUrl: string;
};

export type StatutoryJurisdictionComparator = {
  readonly id: string;
  readonly jurisdictionLabel: string;
  readonly authorityLevel: 'federal' | 'state';
  readonly ruleSummary: string;
  readonly ratioOrCaveatBadge: string;
  readonly citation: string;
  readonly sourceUrl?: string;
};

export type CocaineSentencingExhibitPayload = {
  readonly statutoryCliffs: readonly StatutoryComparisonRow[];
  readonly custodyHeadcountShares: readonly JurisdictionCustodyHeadcountRow[];
  readonly adultImprisonmentRates2013To2023: readonly AdultImprisonmentRatePoint[];
  readonly usscQuickFacts: readonly UsscQuickFactsPoint[];
  readonly jurisdictionComparators: readonly StatutoryJurisdictionComparator[];
};

export const COCAINE_SENTENCING_STUDIES: readonly StudyFinding[] = [
  {
    id: 'study:tuttle-2026-restud-crack-mandatory-minimums',
    doi: '10.1093/restud/rdag037',
    citationShort: 'Tuttle (2026), Review of Economic Studies (doi:10.1093/restud/rdag037)',
    title: 'Racial Disparities in Federal Sentencing: Evidence from Drug Mandatory Minimums',
    authors: ['Tuttle'],
    publicationYear: 2026,
    venue: 'Review of Economic Studies',
    identificationStrategy: 'regression_discontinuity_bunching',
    estimandType: 'bunching_excess',
    clearsCausalGate: true,
    causalClaimId: 'claim_study_tuttle_restud_280g_bunching',
    estimationGeographyKind: 'statutory_threshold_window',
    inSampleCount: 1,
    inSampleJurisdictionIds: ['nation:US'],
    treatmentSummary:
      '2010 Fair Sentencing Act shift of the 10-year federal crack mandatory-minimum trigger from 50g to 280g in USSC federal drug-trafficking dockets',
    treatmentWindow: '1999-2015',
    outcomeWindow: '2011-2015',
    outcomeMetricId: 'federal-crack-recorded-weight-bunching-280g-290g',
    effectEstimate: null,
    effectUnit: 'excess_bunching_at_280g_290g_for_black_defendants',
    ciLower: null,
    ciUpper: null,
    sampleUniverse:
      'Federal crack-cocaine trafficking cases in USSC Individual Offender Datafiles around the 50g and 280g statutory thresholds',
    limitations: [
      'Measures prosecutorial charging and recorded-weight bunching inside federal court dockets (~12% to 13% of U.S. prisoners); does not measure state felony courts.',
      'USSC recorded drug weight reflects USSG 1B1.3 relevant-conduct mixture rules as well as 21 U.S.C. 841 statutory charging.',
    ],
    rivalContextNote:
      'Bjerk (2005, Journal of Law and Economics) and Rehavi and Starr (2014, Journal of Political Economy) show prosecutorial charge selection shifts across mandatory-minimum cliffs in both state and federal felony dockets.',
    sourceUrl: 'https://doi.org/10.1093/restud/rdag037',
    retrievedAt: '2026-12-26T00:00:00.000Z',
    contentHash: '5a3c8d4109f346b2c1a9f0b81d4e72a908c71e234b65f7a89c01d2e3f4a5b603',
  },
  {
    id: 'study:pfaff-2014-fsr-state-prison-growth',
    doi: '10.1525/fsr.2014.26.4.265',
    citationShort: 'Pfaff (2014), Federal Sentencing Reporter 26(4): 265',
    title:
      'Escaping from the Standard Story: Why the Conventional Wisdom on Prison Growth is Wrong, and Where We Can Go from Here',
    authors: ['Pfaff'],
    publicationYear: 2014,
    venue: 'Federal Sentencing Reporter',
    identificationStrategy: 'descriptive_decomposition',
    estimandType: 'descriptive_decomposition',
    clearsCausalGate: false,
    causalClaimId: null,
    estimationGeographyKind: 'state',
    inSampleCount: null,
    inSampleJurisdictionIds: [],
    treatmentSummary:
      'Decomposition of state prison admissions across arrest, county prosecutor felony filing per arrest, admission per felony filing, and time served',
    treatmentWindow: '1994-2008',
    outcomeWindow: '1994-2008',
    outcomeMetricId: 'state-prison-admissions-felony-filing-channel',
    effectEstimate: null,
    effectUnit: 'descriptive_admissions_decomposition',
    ciLower: null,
    ciUpper: null,
    sampleUniverse:
      'State correctional admissions and National Center for State Courts felony caseload series',
    limitations: [
      'Descriptive accounting decomposition across reporting states (`clearsCausalGate: false`), not a quasi-experimental causal design.',
      'State court felony-filing coverage varies across jurisdictions and does not isolate federal crack-powder sentencing mechanics.',
    ],
    rivalContextNote:
      'Neal and Rick (2016, Journal of Labor Economics) emphasize sentencing-policy hardening and time-served increases alongside prosecutorial felony filings.',
    sourceUrl: 'https://doi.org/10.1525/fsr.2014.26.4.265',
    retrievedAt: '2026-12-26T00:00:00.000Z',
    contentHash: '7c92a4b1e0834d56f712389ab4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d604',
  },
];

export const COCAINE_SENTENCING_STUDY_RELATIONS: readonly StudyRelation[] = [
  {
    findingId: 'study:tuttle-2026-restud-crack-mandatory-minimums',
    relatedFindingId: 'study:pfaff-2014-fsr-state-prison-growth',
    relationType: 'scope_boundary',
    summaryNote:
      'Tuttle (2026) identifies racial disparity in prosecutorial bunching at the federal 280g crack mandatory-minimum cliff, whereas Pfaff (2014) shows why state prisons (holding ~87.5% of U.S. prisoners in 2023) were driven heavily by county felony filings across violent, property, and drug charges.',
  },
];

export const COCAINE_SENTENCING_EXPECTED_MANIFEST_CELLS = [
  'federal_statute:21_usc_841:1986_2010_2018',
  'bjs_admissions_share:1926_1986',
  'bjs_national_race_rates:1987_2009',
  'bjs_csat_all_ages_rates:2010_2012',
  'bjs_nps_adult_rates:2013_2023',
  'bjs_nps_jurisdiction_headcounts:2020_2022_2023',
  'ussc_quick_facts_means:fy2013_fy2025',
  'ussc_individual_offender_microdata:fy2002_fy2024_94_districts',
] as const;

export const COCAINE_SENTENCING_EXHIBIT_FIXTURE: FrozenEvidenceExhibit<CocaineSentencingExhibitPayload> =
  freezeEvidenceExhibitBlob({
    exhibitId: 'exhibit:cocaine-sentencing-and-jurisdiction',
    slug: COCAINE_SENTENCING_EXHIBIT_SLUG,
    themeId: 'drug_policy_state',
    title:
      'One chemical drug, two punishments, and the 88% state prison reality behind federal crack laws',
    subtitle:
      'The 1986 100-to-1 and 2010 18-to-1 federal cocaine weight laws (21 U.S.C. 841), who stood in the federal crack dock (FY2013 to FY2025), and why state prisons still hold nearly nine in ten imprisoned Black Americans',
    framingNote:
      'Crack cocaine (cocaine base) and powder cocaine (cocaine hydrochloride) are two forms of the same drug. Yet in 1986 Congress attached a 5-year mandatory federal prison floor to 5 grams of crack, about two pennies in weight, while requiring 500 grams (half a kilogram) of powder for that same 5-year sentence. Four out of five sentenced federal crack defendants were Black (73.0% to 82.6% across FY2016 to FY2025). Even after Congress narrowed 100:1 to 18:1 in 2010 (and made relief retroactive in 2018), ounce-level crack cases (28g) still trigger the same 5-year floor as half-kilogram powder cases, and 88.11% of imprisoned Black Americans (426,601 people in 2023) sit in state prisons that federal crack reform never reached.',
    coverageManifest: {
      exhibitSlug: COCAINE_SENTENCING_EXHIBIT_SLUG,
      expectedDimensionDescription:
        '21 U.S.C. 841 statutory triggers, BJS national and state custody series (1926-2023 with explicit gaps and seams), and USSC federal cocaine sentencing series',
      cells: {
        'federal_statute:21_usc_841:1986_2010_2018': 'published',
        'bjs_admissions_share:1926_1986': 'published',
        'bjs_national_race_rates:1987_2009': 'not_yet_acquired',
        'bjs_csat_all_ages_rates:2010_2012': 'published',
        'bjs_nps_adult_rates:2013_2023': 'published',
        'bjs_nps_jurisdiction_headcounts:2020_2022_2023': 'published',
        'ussc_quick_facts_means:fy2013_fy2025': 'published',
        'ussc_individual_offender_microdata:fy2002_fy2024_94_districts': 'not_yet_acquired',
      },
      notes: {
        'bjs_national_race_rates:1987_2009':
          'Annual national per-race imprisonment rates for 1987 to 2009 are not yet ingested from year-by-year BJS bulletins and are never interpolated.',
        'bjs_csat_all_ages_rates:2010_2012':
          '2010 to 2012 BJS CSAT rates use all-ages resident denominators and are fenced apart from 2013 to 2023 Table 6 adult (18+) rates.',
        'ussc_individual_offender_microdata:fy2002_fy2024_94_districts':
          'Direct ussc.gov Individual Offender Datafiles start in FY2002; 94-district by weight-band rollups enforce n >= 10 cell suppression and separate STATMIN triggers from USSG 1B1.3 relevant-conduct weight.',
      },
    },
    expectedManifestCells: COCAINE_SENTENCING_EXPECTED_MANIFEST_CELLS,
    studies: COCAINE_SENTENCING_STUDIES,
    studyRelations: COCAINE_SENTENCING_STUDY_RELATIONS,
    citations: [
      {
        id: 'cite:statute-anti-drug-abuse-act-1986',
        label: 'Anti-Drug Abuse Act of 1986, Pub. L. 99-570, 100 Stat. 3207; 21 U.S.C. 841(b)(1)',
        url: 'https://www.govinfo.gov/content/pkg/STATUTE-100/pdf/STATUTE-100-Pg3207.pdf',
        citationKind: 'primary_public_record',
        bulkRedistributionStatus: 'public_domain_direct',
        zeroLoginVerified: true,
      },
      {
        id: 'cite:statute-fair-sentencing-act-2010',
        label: 'Fair Sentencing Act of 2010, Pub. L. 111-220, 124 Stat. 2372',
        url: 'https://www.govinfo.gov/content/pkg/STATUTE-124/pdf/STATUTE-124-Pg2372.pdf',
        citationKind: 'primary_public_record',
        bulkRedistributionStatus: 'public_domain_direct',
        zeroLoginVerified: true,
      },
      {
        id: 'cite:statute-first-step-act-2018',
        label: 'First Step Act of 2018, Pub. L. 115-391, 132 Stat. 5194, sec. 404',
        url: 'https://www.govinfo.gov/content/pkg/STATUTE-132/pdf/STATUTE-132-Pg5194.pdf',
        citationKind: 'primary_public_record',
        bulkRedistributionStatus: 'public_domain_direct',
        zeroLoginVerified: true,
      },
      {
        id: 'cite:bjs-prisoners-2023-p23st',
        label:
          'Bureau of Justice Statistics, Prisoners in 2023: Statistical Tables (NCJ 310197), Table 6 and Appendix Table 1',
        url: 'https://bjs.ojp.gov/document/p23st.zip',
        citationKind: 'primary_public_record',
        bulkRedistributionStatus: 'public_domain_direct',
        zeroLoginVerified: true,
      },
      {
        id: 'cite:ussc-quick-facts-crack-fy24',
        label:
          'U.S. Sentencing Commission, Quick Facts: Crack and Powder Cocaine Trafficking Offenses (FY2013 to FY2025)',
        url: 'https://www.ussc.gov/sites/default/files/pdf/research-and-publications/quick-facts/Crack_Cocaine_FY24.pdf',
        citationKind: 'primary_public_record',
        bulkRedistributionStatus: 'public_domain_direct',
        zeroLoginVerified: true,
      },
      {
        id: 'cite:ussc-cocaine-report-2007',
        label:
          'U.S. Sentencing Commission, Report to the Congress: Cocaine and Federal Sentencing Policy (May 2007)',
        url: 'https://www.ussc.gov/research/congressional-reports/2007-report-congress-cocaine-and-federal-sentencing-policy',
        citationKind: 'primary_public_record',
        bulkRedistributionStatus: 'public_domain_direct',
        zeroLoginVerified: true,
      },
      {
        id: 'cite:ny-penal-law-220-21',
        label:
          'New York Penal Law sec. 220.21 (Criminal Possession of a Controlled Substance in the First Degree; 1:1 cocaine weight structure, 1973 Rockefeller and 2009 DLRA)',
        url: 'https://www.nysenate.gov/legislation/laws/PEN/220.21',
        citationKind: 'primary_public_record',
        bulkRedistributionStatus: 'public_domain_direct',
        zeroLoginVerified: true,
      },
      {
        id: 'cite:tuttle-2026-restud',
        label:
          'Cody Tuttle (2026), Racial Disparities in Federal Sentencing: Evidence from Drug Mandatory Minimums, Review of Economic Studies',
        url: 'https://doi.org/10.1093/restud/rdag037',
        citationKind: 'scholarly_doi',
        bulkRedistributionStatus: 'public_domain_direct',
        zeroLoginVerified: false,
      },
      {
        id: 'cite:pfaff-2014-fsr',
        label:
          'John F. Pfaff (2014), Escaping from the Standard Story: Why the Conventional Wisdom on Prison Growth is Wrong, Federal Sentencing Reporter 26(4): 265',
        url: 'https://doi.org/10.1525/fsr.2014.26.4.265',
        citationKind: 'scholarly_doi',
        bulkRedistributionStatus: 'public_domain_direct',
        zeroLoginVerified: false,
      },
    ],
    payload: {
      statutoryCliffs: compareCocaineStatutoryFloors([5, 28, 50, 280, 500, 5000]),
      custodyHeadcountShares: [
        {
          year: 2020,
          federalTotal: 152_156,
          stateTotal: 1_063_665,
          combinedTotal: 1_215_821,
          federalSharePct: 12.51,
          stateSharePct: 87.49,
          federalBlack: 55_391,
          stateBlack: 421_311,
          federalShareOfBlackPrisonersPct: 11.62,
          stateShareOfBlackPrisonersPct: 88.38,
          sourceTable: 'BJS Prisoners in 2020, Appendix Table 2 (p20stat02.csv)',
        },
        {
          year: 2022,
          federalTotal: 159_309,
          stateTotal: 1_070_834,
          combinedTotal: 1_230_143,
          federalSharePct: 12.95,
          stateSharePct: 87.05,
          federalBlack: 58_120,
          stateBlack: 414_931,
          federalShareOfBlackPrisonersPct: 12.29,
          stateShareOfBlackPrisonersPct: 87.71,
          sourceTable: 'BJS Prisoners in 2022, Appendix Table 1 (p22stat01.csv)',
        },
        {
          year: 2023,
          federalTotal: 156_627,
          stateTotal: 1_097_597,
          combinedTotal: 1_254_224,
          federalSharePct: 12.49,
          stateSharePct: 87.51,
          federalBlack: 57_542,
          stateBlack: 426_601,
          federalShareOfBlackPrisonersPct: 11.89,
          stateShareOfBlackPrisonersPct: 88.11,
          sourceTable: 'BJS Prisoners in 2023, Appendix Table 1 (p23stat01.csv)',
        },
      ],
      adultImprisonmentRates2013To2023: [
        {
          year: 2013,
          totalPer100kAdults: 624,
          federalPer100kAdults: 80,
          statePer100kAdults: 544,
          federalShareOfSentencedRatePct: 12.82,
          blackPer100kAdults: 1_818,
          whitePer100kAdults: 295,
          hispanicPer100kAdults: 935,
        },
        {
          year: 2014,
          totalPer100kAdults: 613,
          federalPer100kAdults: 78,
          statePer100kAdults: 535,
          federalShareOfSentencedRatePct: 12.72,
          blackPer100kAdults: 1_749,
          whitePer100kAdults: 290,
          hispanicPer100kAdults: 903,
        },
        {
          year: 2015,
          totalPer100kAdults: 595,
          federalPer100kAdults: 72,
          statePer100kAdults: 523,
          federalShareOfSentencedRatePct: 12.1,
          blackPer100kAdults: 1_659,
          whitePer100kAdults: 281,
          hispanicPer100kAdults: 871,
        },
        {
          year: 2016,
          totalPer100kAdults: 583,
          federalPer100kAdults: 68,
          statePer100kAdults: 514,
          federalShareOfSentencedRatePct: 11.66,
          blackPer100kAdults: 1_599,
          whitePer100kAdults: 275,
          hispanicPer100kAdults: 866,
        },
        {
          year: 2017,
          totalPer100kAdults: 570,
          federalPer100kAdults: 66,
          statePer100kAdults: 504,
          federalShareOfSentencedRatePct: 11.58,
          blackPer100kAdults: 1_543,
          whitePer100kAdults: 272,
          hispanicPer100kAdults: 837,
        },
        {
          year: 2018,
          totalPer100kAdults: 556,
          federalPer100kAdults: 64,
          statePer100kAdults: 491,
          federalShareOfSentencedRatePct: 11.51,
          blackPer100kAdults: 1_488,
          whitePer100kAdults: 268,
          hispanicPer100kAdults: 804,
        },
        {
          year: 2019,
          totalPer100kAdults: 539,
          federalPer100kAdults: 62,
          statePer100kAdults: 477,
          federalShareOfSentencedRatePct: 11.5,
          blackPer100kAdults: 1_436,
          whitePer100kAdults: 263,
          hispanicPer100kAdults: 763,
        },
        {
          year: 2020,
          totalPer100kAdults: 458,
          federalPer100kAdults: 55,
          statePer100kAdults: 403,
          federalShareOfSentencedRatePct: 12.01,
          blackPer100kAdults: 1_238,
          whitePer100kAdults: 224,
          hispanicPer100kAdults: 641,
        },
        {
          year: 2021,
          totalPer100kAdults: 448,
          federalPer100kAdults: 56,
          statePer100kAdults: 393,
          federalShareOfSentencedRatePct: 12.5,
          blackPer100kAdults: 1_186,
          whitePer100kAdults: 222,
          hispanicPer100kAdults: 619,
        },
        {
          year: 2022,
          totalPer100kAdults: 454,
          federalPer100kAdults: 56,
          statePer100kAdults: 398,
          federalShareOfSentencedRatePct: 12.33,
          blackPer100kAdults: 1_196,
          whitePer100kAdults: 229,
          hispanicPer100kAdults: 603,
        },
        {
          year: 2023,
          totalPer100kAdults: 460,
          federalPer100kAdults: 54,
          statePer100kAdults: 405,
          federalShareOfSentencedRatePct: 11.74,
          blackPer100kAdults: 1_218,
          whitePer100kAdults: 231,
          hispanicPer100kAdults: 606,
        },
      ],
      usscQuickFacts: [
        {
          fiscalYear: 2013,
          crackAverageSentenceMonths: 96,
          powderAverageSentenceMonths: null,
          crackBlackDefendantSharePct: null,
          postBookerAdvisory: true,
          crackSourceUrl:
            'https://www.ussc.gov/sites/default/files/pdf/research-and-publications/quick-facts/Crack_Cocaine_FY17.pdf',
        },
        {
          fiscalYear: 2014,
          crackAverageSentenceMonths: 87,
          powderAverageSentenceMonths: 73,
          crackBlackDefendantSharePct: null,
          postBookerAdvisory: true,
          crackSourceUrl:
            'https://www.ussc.gov/sites/default/files/pdf/research-and-publications/quick-facts/Crack_Cocaine_FY18.pdf',
        },
        {
          fiscalYear: 2016,
          crackAverageSentenceMonths: 79,
          powderAverageSentenceMonths: 70,
          crackBlackDefendantSharePct: 82.6,
          postBookerAdvisory: true,
          crackSourceUrl:
            'https://www.ussc.gov/sites/default/files/pdf/research-and-publications/quick-facts/Crack_Cocaine_FY16.pdf',
        },
        {
          fiscalYear: 2017,
          crackAverageSentenceMonths: 80,
          powderAverageSentenceMonths: 72,
          crackBlackDefendantSharePct: 80.2,
          postBookerAdvisory: true,
          crackSourceUrl:
            'https://www.ussc.gov/sites/default/files/pdf/research-and-publications/quick-facts/Crack_Cocaine_FY17.pdf',
        },
        {
          fiscalYear: 2018,
          crackAverageSentenceMonths: 78,
          powderAverageSentenceMonths: 74,
          crackBlackDefendantSharePct: 80.0,
          postBookerAdvisory: true,
          crackSourceUrl:
            'https://www.ussc.gov/sites/default/files/pdf/research-and-publications/quick-facts/Crack_Cocaine_FY18.pdf',
        },
        {
          fiscalYear: 2019,
          crackAverageSentenceMonths: 78,
          powderAverageSentenceMonths: 70,
          crackBlackDefendantSharePct: null,
          postBookerAdvisory: true,
          crackSourceUrl:
            'https://www.ussc.gov/sites/default/files/pdf/research-and-publications/quick-facts/Crack_Cocaine_FY23.pdf',
        },
        {
          fiscalYear: 2020,
          crackAverageSentenceMonths: 74,
          powderAverageSentenceMonths: 66,
          crackBlackDefendantSharePct: 77.1,
          postBookerAdvisory: true,
          crackSourceUrl:
            'https://www.ussc.gov/sites/default/files/pdf/research-and-publications/quick-facts/Crack_Cocaine_FY20.pdf',
        },
        {
          fiscalYear: 2021,
          crackAverageSentenceMonths: 69,
          powderAverageSentenceMonths: 68,
          crackBlackDefendantSharePct: 77.6,
          postBookerAdvisory: true,
          crackSourceUrl:
            'https://www.ussc.gov/sites/default/files/pdf/research-and-publications/quick-facts/Crack_Cocaine_FY21.pdf',
        },
        {
          fiscalYear: 2022,
          crackAverageSentenceMonths: 70,
          powderAverageSentenceMonths: 68,
          crackBlackDefendantSharePct: 78.8,
          postBookerAdvisory: true,
          crackSourceUrl:
            'https://www.ussc.gov/sites/default/files/pdf/research-and-publications/quick-facts/Crack_Cocaine_FY22.pdf',
        },
        {
          fiscalYear: 2023,
          crackAverageSentenceMonths: 60,
          powderAverageSentenceMonths: 68,
          crackBlackDefendantSharePct: 78.9,
          postBookerAdvisory: true,
          crackSourceUrl:
            'https://www.ussc.gov/sites/default/files/pdf/research-and-publications/quick-facts/Crack_Cocaine_FY23.pdf',
        },
        {
          fiscalYear: 2024,
          crackAverageSentenceMonths: 68,
          powderAverageSentenceMonths: 64,
          crackBlackDefendantSharePct: 77.1,
          postBookerAdvisory: true,
          crackSourceUrl:
            'https://www.ussc.gov/sites/default/files/pdf/research-and-publications/quick-facts/Crack_Cocaine_FY24.pdf',
        },
        {
          fiscalYear: 2025,
          crackAverageSentenceMonths: 70,
          powderAverageSentenceMonths: 68,
          crackBlackDefendantSharePct: 73,
          postBookerAdvisory: true,
          crackSourceUrl:
            'https://www.ussc.gov/sites/default/files/pdf/research-and-publications/quick-facts/Crack_Cocaine_FY25.pdf',
        },
      ],
      jurisdictionComparators: [
        {
          id: 'sched:federal-21-usc-841-1986-2018',
          jurisdictionLabel: 'Federal (94 U.S. judicial districts)',
          authorityLevel: 'federal',
          ruleSummary:
            '100:1 crack/powder gram floor from Oct. 1986 to Aug. 2010 (5g/50g vs. 500g/5,000g); narrowed to 17.86:1 (nominal 18:1, 28g/280g) in 2010; made retroactive via First Step Act sec. 404 in Dec. 2018.',
          ratioOrCaveatBadge: '100:1 (1986) -> 18:1 (2010/2018)',
          citation: '21 U.S.C. 841(b)(1); Pub. L. 99-570, Pub. L. 111-220, Pub. L. 115-391',
          sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-124/pdf/STATUTE-124-Pg2372.pdf',
        },
        {
          id: 'sched:state-ny-penal-220-21',
          jurisdictionLabel: 'New York (state felony courts)',
          authorityLevel: 'state',
          ruleSummary:
            '1973 Rockefeller Drug Laws imposed severe mandatory indeterminate terms keyed to narcotic weight without a separate crack-versus-powder multiplier; 2009 Drug Law Reform Act expanded judicial discretion and resentencing.',
          ratioOrCaveatBadge: '1:1 form parity (severe weight floors)',
          citation: 'N.Y. Penal Law sec. 220.21; L. 1973 ch. 276; L. 2009 ch. 56',
          sourceUrl: 'https://www.nysenate.gov/legislation/laws/PEN/220.21',
        },
        {
          id: 'sched:state-ca-sb1010-2014',
          jurisdictionLabel: 'California (state felony courts)',
          authorityLevel: 'state',
          ruleSummary:
            'Maintained distinct sentencing triad under Health and Safety Code sec. 11351.5 for possession of cocaine base for sale (3/4/5 years vs. 2/3/4 years for powder) until the California Fair Sentencing Act (SB 1010) equalized penalties to 1:1 effective Jan. 1, 2015.',
          ratioOrCaveatBadge: 'Disparity state -> 1:1 (2015)',
          citation:
            'Cal. Health & Safety Code secs. 11351, 11351.5; Stats. 2014, ch. 749 (SB 1010); USSC 2007 Report Appendix C',
          sourceUrl:
            'https://www.ussc.gov/research/congressional-reports/2007-report-congress-cocaine-and-federal-sentencing-policy',
        },
        {
          id: 'sched:state-al-bjs-hispanic-reporting-caveat',
          jurisdictionLabel: 'Alabama (BJS NPS reporting caveat)',
          authorityLevel: 'state',
          ruleSummary:
            'Reports 0 prisoners in the BJS National Prisoner Statistics Hispanic column (2020, 2022, 2023), folding Hispanic prisoners into administrative White and Black race totals (`reporting_caveat: includes_hispanic_in_race`).',
          ratioOrCaveatBadge: 'Administrative race/Hispanic seam',
          citation: 'BJS Prisoners in 2023, Appendix Table 1 (p23stat01.csv), Alabama row',
          sourceUrl: 'https://bjs.ojp.gov/document/p23st.zip',
        },
      ],
    },
  });

export function isFrozenEvidenceExhibit<TPayload = unknown>(
  value: unknown,
  expectedSlug?: string,
): value is FrozenEvidenceExhibit<TPayload> {
  if (value === null || typeof value !== 'object') return false;
  const candidate = value as Partial<FrozenEvidenceExhibit<TPayload>>;
  if (candidate.schemaVersion !== EVIDENCE_EXHIBIT_SCHEMA_VERSION) return false;
  if (typeof candidate.exhibitId !== 'string' || typeof candidate.slug !== 'string') return false;
  if (expectedSlug !== undefined && candidate.slug !== expectedSlug) return false;
  if (typeof candidate.contentHash !== 'string' || !/^[a-f0-9]{64}$/.test(candidate.contentHash)) {
    return false;
  }
  return candidate.payload !== undefined && candidate.coverageManifest !== undefined;
}
