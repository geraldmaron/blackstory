/**
 * Parallel, Non-Arithmetic Presidential Fiscal Allocation Ledger.
 *
 * Design rules (P-02 Evidence Honesty):
 * 1. Sits outside the 12-vector impact score arithmetic so dollar totals never
 *    mechanically cancel or override constitutional rights.
 * 2. Classifies all 45 presidents into five period-honest fiscal regimes rather
 *    than plotting pre-1965 presidents as $0 on a modern HBCU axis.
 * 3. Strictly separates recurring baseline appropriations/obligations from
 *    one-time emergency relief (HEERF 84.425J) and debt discharge (HBCU Capital
 *    Financing), and tracks enacted-by vs. executed-by attribution.
 * 4. Normalizes modern series to Constant FY 2024 USD using OMB Historical
 *    Table 10.1 (Nondefense Composite Outlay Deflator) and % of federal
 *    non-defense discretionary outlays using OMB Historical Table 8.1.
 *
 * Raw T1 CSVs live in `packages/ops-data/fixtures/reference-indicators/`:
 * - `omb-historical-deflators-1940-2025.csv`
 * - `ncses-hbcu-federal-se-obligations-2008-2024.csv`
 * - `ed-hbcu-title-iii-and-emergency-2016-2024.csv`
 */

export type FiscalRegimeId =
  | 'structurally_excluded'
  | 'reconstruction_statutory'
  | 'land_grant_charter_era'
  | 'new_deal_pre_hea_era'
  | 'modern_hbcu_audited';

export type FundingStreamClass =
  | 'recurring_baseline'
  | 'emergency_onetime'
  | 'debt_discharge_or_capital'
  | 'student_aid_pass_through';

export type FiscalRegimeMeta = {
  readonly id: FiscalRegimeId;
  readonly label: string;
  readonly span: string;
  readonly badgeLabel: string;
  readonly methodologyNote: string;
  readonly allowsDollarComparison: boolean;
};

export const FISCAL_REGIMES: Readonly<Record<FiscalRegimeId, FiscalRegimeMeta>> = {
  structurally_excluded: {
    id: 'structurally_excluded',
    label: 'Structural Exclusion (Pre-Emancipation)',
    span: '1789 to 1860',
    badgeLabel: 'No federal Black-institution funding (Pre-Emancipation)',
    methodologyNote:
      'No federal appropriations existed for Black-serving institutions before emancipation. Recorded federal fiscal acts targeting Black Americans in this era were extractive or exclusionary and are never plotted as $0 on a modern HBCU axis.',
    allowsDollarComparison: false,
  },
  reconstruction_statutory: {
    id: 'reconstruction_statutory',
    label: 'Emancipation & Reconstruction Appropriations',
    span: '1861 to 1877',
    badgeLabel: 'Reconstruction statutory era (Freedmen’s Bureau)',
    methodologyNote:
      'Measured through Freedmen’s Bureau (BRFAL) statutory appropriations and expenditures (1865 to 1872), the 1867 Howard University charter, and presidential sign or veto actions. Kept separate from post-1965 HBCU totals.',
    allowsDollarComparison: false,
  },
  land_grant_charter_era: {
    id: 'land_grant_charter_era',
    label: 'Land-Grant & Direct-Charter Era',
    span: '1877 to 1932',
    badgeLabel: 'Howard University & 1890 Land-Grant statutory era',
    methodologyNote:
      'Measured through two continuous statutory lines: annual direct federal appropriations to Howard University (starting 1879) and recurring Second Morrill Act (1890) land-grant allocations, with explicit disclosure of state-level matching shortfalls.',
    allowsDollarComparison: false,
  },
  new_deal_pre_hea_era: {
    id: 'new_deal_pre_hea_era',
    label: 'New Deal & Pre-HEA Structural Disparity Era',
    span: '1933 to 1964',
    badgeLabel: 'Direct HBCU appropriations + general-program disparity era',
    methodologyNote:
      'Tracks direct Howard University, 1890 land-grant, and documented PWA/WPA HBCU construction grants alongside documented racial disparities in major general federal programs (FHA, GI Bill, Hill-Burton). Private philanthropy (Rosenwald, Slater, Jeanes) is excluded.',
    allowsDollarComparison: false,
  },
  modern_hbcu_audited: {
    id: 'modern_hbcu_audited',
    label: 'Modern Audited HBCU Framework',
    span: '1965 to present',
    badgeLabel: 'Modern HBCU federal framework (HEA Title III & multi-agency)',
    methodologyNote:
      'Audited T1 federal series (ED Title III Part B & Part F, NSF/NCSES multi-agency S&E obligations) normalized to Constant FY 2024 USD (OMB Table 10.1 nondefense deflator) and % of non-defense discretionary outlays (OMB Table 8.1). One-time COVID relief and debt discharge are isolated from recurring baselines.',
    allowsDollarComparison: true,
  },
};

export type FiscalMilestone = {
  readonly year: string;
  readonly title: string;
  readonly role: string;
  readonly streamClass?: FundingStreamClass;
  readonly detail: string;
  readonly sourceLabel: string;
  readonly sourceUrl: string;
};

export type NcsesObligationRow = {
  readonly fiscalYear: number;
  readonly enactedBySlug: string;
  readonly executedBySlug: string;
  readonly termIndex: 1 | 2;
  readonly nominalUsd: number;
  readonly constantFy2024Usd: number;
  readonly shareNonDefenseDiscretionaryPct: number;
  readonly includesEmergencyStimulus: boolean;
  readonly sourceLabel: string;
  readonly sourceUrl: string;
};

export type EdTitleIiiRow = {
  readonly fiscalYear: number;
  readonly enactedBySlug: string;
  readonly executedBySlug: string;
  readonly termIndex: 1 | 2;
  readonly programCode:
    | 'ed_title_iii_part_b_discretionary'
    | 'ed_title_iii_part_f_mandatory'
    | 'ed_heerf_hbcu_84425j'
    | 'ed_hbcu_capital_financing_discharge';
  readonly streamClass: FundingStreamClass;
  readonly nominalUsd: number;
  readonly constantFy2024Usd: number;
  readonly shareNonDefenseDiscretionaryPct: number;
  readonly sourceLabel: string;
  readonly sourceUrl: string;
  readonly note: string;
};

export type PresidentialFiscalSummary = {
  readonly slug: string;
  readonly regime: FiscalRegimeId;
  readonly regimeMeta: FiscalRegimeMeta;
  readonly coverageNote: string;
  readonly milestones: readonly FiscalMilestone[];
  readonly ncsesRows: readonly NcsesObligationRow[];
  readonly edRows: readonly EdTitleIiiRow[];
  readonly annualizedNcsesRealUsd?: number | undefined;
  readonly annualizedNcsesExStimulusRealUsd?: number | undefined;
  readonly ncsesExStimulusFyCount?: number | undefined;
  readonly avgNcsesShareNddPct?: number | undefined;
  readonly annualizedEdBaselineRealUsd?: number | undefined;
  readonly avgEdBaselineShareNddPct?: number | undefined;
  readonly isolatedEmergencyRealUsd: number;
  readonly isolatedDebtDischargeRealUsd: number;
  /** One-time emergency relief enacted by this president but executed in the following term. */
  readonly enactedSplitEmergencyRealUsd: number;
  /** One-time debt discharge enacted by this president but executed in the following term. */
  readonly enactedSplitDebtDischargeRealUsd: number;
};

export type ModernFiscalComparisonRow = {
  readonly slug: string;
  readonly label: string;
  readonly span: string;
  readonly ncsesFyCount: number;
  readonly annualizedNcsesRealUsd: number;
  readonly annualizedNcsesExStimulusRealUsd?: number | undefined;
  readonly ncsesExStimulusFyCount?: number | undefined;
  readonly avgNcsesShareNddPct: number;
  readonly edBaselineFyCount: number;
  readonly annualizedEdBaselineRealUsd?: number | undefined;
  readonly isolatedEmergencyRealUsd: number;
  readonly isolatedDebtDischargeRealUsd: number;
  readonly enactedSplitEmergencyRealUsd: number;
  readonly enactedSplitDebtDischargeRealUsd: number;
  readonly attributionNote: string;
};

/**
 * Audited NSF/NCSES Federal S&E Obligations to All HBCUs (FY 2008 to FY 2024).
 * Synced with `packages/ops-data/fixtures/reference-indicators/ncses-hbcu-federal-se-obligations-2008-2024.csv`.
 */
export const NCSES_HBCU_OBLIGATIONS_2008_2024: readonly NcsesObligationRow[] = [
  {
    fiscalYear: 2008,
    enactedBySlug: 'george-w-bush',
    executedBySlug: 'george-w-bush',
    termIndex: 2,
    nominalUsd: 458_000_000,
    constantFy2024Usd: 638_785_400,
    shareNonDefenseDiscretionaryPct: 0.0877,
    includesEmergencyStimulus: false,
    sourceLabel: 'NSF/NCSES Federal Science and Engineering Support Survey Historical Tables',
    sourceUrl: 'https://ncses.nsf.gov/surveys/federal-support-survey',
  },
  {
    fiscalYear: 2009,
    enactedBySlug: 'barack-obama',
    executedBySlug: 'barack-obama',
    termIndex: 1,
    nominalUsd: 515_100_000,
    constantFy2024Usd: 721_023_527,
    shareNonDefenseDiscretionaryPct: 0.0887,
    includesEmergencyStimulus: true,
    sourceLabel: 'NSF/NCSES Federal Science and Engineering Support Survey Historical Tables',
    sourceUrl: 'https://ncses.nsf.gov/surveys/federal-support-survey',
  },
  {
    fiscalYear: 2010,
    enactedBySlug: 'barack-obama',
    executedBySlug: 'barack-obama',
    termIndex: 1,
    nominalUsd: 554_200_000,
    constantFy2024Usd: 759_105_012,
    shareNonDefenseDiscretionaryPct: 0.0842,
    includesEmergencyStimulus: true,
    sourceLabel: 'NSF/NCSES Federal Science and Engineering Support Survey Historical Tables',
    sourceUrl: 'https://ncses.nsf.gov/surveys/federal-support-survey',
  },
  {
    fiscalYear: 2011,
    enactedBySlug: 'barack-obama',
    executedBySlug: 'barack-obama',
    termIndex: 1,
    nominalUsd: 489_300_000,
    constantFy2024Usd: 655_914_173,
    shareNonDefenseDiscretionaryPct: 0.0755,
    includesEmergencyStimulus: false,
    sourceLabel: 'NSF/NCSES Federal Science and Engineering Support Survey Historical Tables',
    sourceUrl: 'https://ncses.nsf.gov/surveys/federal-support-survey',
  },
  {
    fiscalYear: 2012,
    enactedBySlug: 'barack-obama',
    executedBySlug: 'barack-obama',
    termIndex: 1,
    nominalUsd: 429_800_000,
    constantFy2024Usd: 564_599_873,
    shareNonDefenseDiscretionaryPct: 0.071,
    includesEmergencyStimulus: false,
    sourceLabel: 'NSF/NCSES Federal Science and Engineering Support Survey Historical Tables',
    sourceUrl: 'https://ncses.nsf.gov/surveys/federal-support-survey',
  },
  {
    fiscalYear: 2013,
    enactedBySlug: 'barack-obama',
    executedBySlug: 'barack-obama',
    termIndex: 2,
    nominalUsd: 400_300_000,
    constantFy2024Usd: 516_961_959,
    shareNonDefenseDiscretionaryPct: 0.0694,
    includesEmergencyStimulus: false,
    sourceLabel: 'NSF/NCSES Federal Science and Engineering Support Survey Historical Tables',
    sourceUrl: 'https://ncses.nsf.gov/surveys/federal-support-survey',
  },
  {
    fiscalYear: 2014,
    enactedBySlug: 'barack-obama',
    executedBySlug: 'barack-obama',
    termIndex: 2,
    nominalUsd: 408_387_000,
    constantFy2024Usd: 519_654_619,
    shareNonDefenseDiscretionaryPct: 0.0701,
    includesEmergencyStimulus: false,
    sourceLabel: 'NSF/NCSES NSF 24-326 Table 21',
    sourceUrl: 'https://ncses.nsf.gov/pubs/nsf24326',
  },
  {
    fiscalYear: 2015,
    enactedBySlug: 'barack-obama',
    executedBySlug: 'barack-obama',
    termIndex: 2,
    nominalUsd: 397_237_000,
    constantFy2024Usd: 503_397_267,
    shareNonDefenseDiscretionaryPct: 0.0675,
    includesEmergencyStimulus: false,
    sourceLabel: 'NSF/NCSES NSF 24-326 Table 21',
    sourceUrl: 'https://ncses.nsf.gov/pubs/nsf24326',
  },
  {
    fiscalYear: 2016,
    enactedBySlug: 'barack-obama',
    executedBySlug: 'barack-obama',
    termIndex: 2,
    nominalUsd: 372_978_000,
    constantFy2024Usd: 469_531_329,
    shareNonDefenseDiscretionaryPct: 0.0621,
    includesEmergencyStimulus: false,
    sourceLabel: 'NSF/NCSES NSF 26-320 Table 21',
    sourceUrl: 'https://ncses.nsf.gov/pubs/nsf26320',
  },
  {
    fiscalYear: 2017,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'donald-trump',
    termIndex: 1,
    nominalUsd: 307_892_000,
    constantFy2024Usd: 381_201_085,
    shareNonDefenseDiscretionaryPct: 0.0505,
    includesEmergencyStimulus: false,
    sourceLabel: 'NSF/NCSES NSF 26-320 Table 21',
    sourceUrl: 'https://ncses.nsf.gov/pubs/nsf26320',
  },
  {
    fiscalYear: 2018,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'donald-trump',
    termIndex: 1,
    nominalUsd: 319_684_000,
    constantFy2024Usd: 387_735_855,
    shareNonDefenseDiscretionaryPct: 0.05,
    includesEmergencyStimulus: false,
    sourceLabel: 'NSF/NCSES NSF 26-320 Table 21',
    sourceUrl: 'https://ncses.nsf.gov/pubs/nsf26320',
  },
  {
    fiscalYear: 2019,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'donald-trump',
    termIndex: 1,
    nominalUsd: 341_369_000,
    constantFy2024Usd: 407_333_229,
    shareNonDefenseDiscretionaryPct: 0.0516,
    includesEmergencyStimulus: false,
    sourceLabel: 'NSF/NCSES NSF 26-320 Table 21',
    sourceUrl: 'https://ncses.nsf.gov/pubs/nsf26320',
  },
  {
    fiscalYear: 2020,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'donald-trump',
    termIndex: 1,
    nominalUsd: 354_390_000,
    constantFy2024Usd: 416_685_906,
    shareNonDefenseDiscretionaryPct: 0.0388,
    includesEmergencyStimulus: false,
    sourceLabel: 'NSF/NCSES NSF 26-320 Table 21',
    sourceUrl: 'https://ncses.nsf.gov/pubs/nsf26320',
  },
  {
    fiscalYear: 2021,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'joe-biden',
    termIndex: 1,
    nominalUsd: 552_157_000,
    constantFy2024Usd: 629_605_435,
    shareNonDefenseDiscretionaryPct: 0.0617,
    includesEmergencyStimulus: false,
    sourceLabel: 'NSF/NCSES NSF 26-320 Table 21',
    sourceUrl: 'https://ncses.nsf.gov/pubs/nsf26320',
  },
  {
    fiscalYear: 2022,
    enactedBySlug: 'joe-biden',
    executedBySlug: 'joe-biden',
    termIndex: 1,
    nominalUsd: 658_390_000,
    constantFy2024Usd: 705_637_690,
    shareNonDefenseDiscretionaryPct: 0.0722,
    includesEmergencyStimulus: false,
    sourceLabel: 'NSF/NCSES NSF 26-320 Table 21',
    sourceUrl: 'https://ncses.nsf.gov/pubs/nsf26320',
  },
  {
    fiscalYear: 2023,
    enactedBySlug: 'joe-biden',
    executedBySlug: 'joe-biden',
    termIndex: 1,
    nominalUsd: 828_896_000,
    constantFy2024Usd: 850_676_507,
    shareNonDefenseDiscretionaryPct: 0.0909,
    includesEmergencyStimulus: false,
    sourceLabel: 'NSF/NCSES NSF 26-320 Table 21',
    sourceUrl: 'https://ncses.nsf.gov/pubs/nsf26320',
  },
  {
    fiscalYear: 2024,
    enactedBySlug: 'joe-biden',
    executedBySlug: 'joe-biden',
    termIndex: 1,
    nominalUsd: 592_666_000,
    constantFy2024Usd: 592_666_000,
    shareNonDefenseDiscretionaryPct: 0.0618,
    includesEmergencyStimulus: false,
    sourceLabel: 'NSF/NCSES NSF 26-320 Table 21',
    sourceUrl: 'https://ncses.nsf.gov/pubs/nsf26320',
  },
];

/**
 * Audited U.S. Dept. of Education Title III Part B (84.031B Discretionary),
 * Part F (84.031E Mandatory SAFRA/FUTURE Act), and Isolated Emergency/Debt Streams (FY 2016 to FY 2024).
 * Synced with `packages/ops-data/fixtures/reference-indicators/ed-hbcu-title-iii-and-emergency-2016-2024.csv`.
 */
export const ED_HBCU_APPROPRIATIONS_2016_2024: readonly EdTitleIiiRow[] = [
  {
    fiscalYear: 2016,
    enactedBySlug: 'barack-obama',
    executedBySlug: 'barack-obama',
    termIndex: 2,
    programCode: 'ed_title_iii_part_b_discretionary',
    streamClass: 'recurring_baseline',
    nominalUsd: 244_694_000,
    constantFy2024Usd: 308_038_273,
    shareNonDefenseDiscretionaryPct: 0.0408,
    sourceLabel: 'U.S. Dept. of Education FY 2017-2018 Budget Tables (84.031B)',
    sourceUrl:
      'https://www.ed.gov/about/ed-overview/annual-performance-reports/budget/budget-tables',
    note: 'Enacted Title III Part B Sec. 323 discretionary appropriation.',
  },
  {
    fiscalYear: 2016,
    enactedBySlug: 'barack-obama',
    executedBySlug: 'barack-obama',
    termIndex: 2,
    programCode: 'ed_title_iii_part_f_mandatory',
    streamClass: 'recurring_baseline',
    nominalUsd: 85_000_000,
    constantFy2024Usd: 107_004_067,
    shareNonDefenseDiscretionaryPct: 0.0142,
    sourceLabel: 'SAFRA Act (P.L. 111-152) HEA Sec. 371 Mandatory HBCU Allocation',
    sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-111publ152/html/PLAW-111publ152.htm',
    note: 'Pre-sequestration statutory mandatory authorization for HBCUs under Sec. 371.',
  },
  {
    fiscalYear: 2017,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'donald-trump',
    termIndex: 1,
    programCode: 'ed_title_iii_part_b_discretionary',
    streamClass: 'recurring_baseline',
    nominalUsd: 244_694_000,
    constantFy2024Usd: 302_955_641,
    shareNonDefenseDiscretionaryPct: 0.0401,
    sourceLabel: 'U.S. Dept. of Education Budget Tables (84.031B)',
    sourceUrl:
      'https://www.ed.gov/about/ed-overview/annual-performance-reports/budget/budget-tables',
    note: 'Consolidated Appropriations Act, 2017 (enacted May 2017).',
  },
  {
    fiscalYear: 2017,
    enactedBySlug: 'barack-obama',
    executedBySlug: 'donald-trump',
    termIndex: 1,
    programCode: 'ed_title_iii_part_f_mandatory',
    streamClass: 'recurring_baseline',
    nominalUsd: 85_000_000,
    constantFy2024Usd: 105_238_500,
    shareNonDefenseDiscretionaryPct: 0.0139,
    sourceLabel: 'SAFRA Act (P.L. 111-152) HEA Sec. 371 Mandatory HBCU Allocation',
    sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-111publ152/html/PLAW-111publ152.htm',
    note: 'Mandatory SAFRA Sec. 371 stream (authorized 2010 through FY 2019).',
  },
  {
    fiscalYear: 2018,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'donald-trump',
    termIndex: 1,
    programCode: 'ed_title_iii_part_b_discretionary',
    streamClass: 'recurring_baseline',
    nominalUsd: 279_624_000,
    constantFy2024Usd: 339_148_187,
    shareNonDefenseDiscretionaryPct: 0.0438,
    sourceLabel: 'U.S. Dept. of Education Budget Tables (84.031B)',
    sourceUrl:
      'https://www.ed.gov/about/ed-overview/annual-performance-reports/budget/budget-tables',
    note: 'Enacted FY 2018 Consolidated Appropriations Act (P.L. 115-141) Title III Part B Sec. 323.',
  },
  {
    fiscalYear: 2018,
    enactedBySlug: 'barack-obama',
    executedBySlug: 'donald-trump',
    termIndex: 1,
    programCode: 'ed_title_iii_part_f_mandatory',
    streamClass: 'recurring_baseline',
    nominalUsd: 85_000_000,
    constantFy2024Usd: 103_094_142,
    shareNonDefenseDiscretionaryPct: 0.0133,
    sourceLabel: 'SAFRA Act (P.L. 111-152) HEA Sec. 371 Mandatory HBCU Allocation',
    sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-111publ152/html/PLAW-111publ152.htm',
    note: 'Mandatory SAFRA Sec. 371 stream.',
  },
  {
    fiscalYear: 2019,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'donald-trump',
    termIndex: 1,
    programCode: 'ed_title_iii_part_b_discretionary',
    streamClass: 'recurring_baseline',
    nominalUsd: 282_420_000,
    constantFy2024Usd: 336_993_256,
    shareNonDefenseDiscretionaryPct: 0.0427,
    sourceLabel: 'U.S. Dept. of Education Congressional Justification (84.031B)',
    sourceUrl:
      'https://www.ed.gov/about/ed-overview/annual-performance-reports/budget/budget-tables',
    note: 'Enacted Title III Part B Sec. 323 discretionary appropriation.',
  },
  {
    fiscalYear: 2019,
    enactedBySlug: 'barack-obama',
    executedBySlug: 'donald-trump',
    termIndex: 1,
    programCode: 'ed_title_iii_part_f_mandatory',
    streamClass: 'recurring_baseline',
    nominalUsd: 85_000_000,
    constantFy2024Usd: 101_424_923,
    shareNonDefenseDiscretionaryPct: 0.0128,
    sourceLabel: 'SAFRA Act (P.L. 111-152) HEA Sec. 371 Mandatory HBCU Allocation',
    sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-111publ152/html/PLAW-111publ152.htm',
    note: 'Final year of 10-year SAFRA mandatory stream before FUTURE Act.',
  },
  {
    fiscalYear: 2020,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'donald-trump',
    termIndex: 1,
    programCode: 'ed_title_iii_part_b_discretionary',
    streamClass: 'recurring_baseline',
    nominalUsd: 324_792_000,
    constantFy2024Usd: 381_885_067,
    shareNonDefenseDiscretionaryPct: 0.0355,
    sourceLabel: 'U.S. Dept. of Education Congressional Justification (84.031B)',
    sourceUrl:
      'https://www.ed.gov/about/ed-overview/annual-performance-reports/budget/budget-tables',
    note: 'Enacted Title III Part B Sec. 323 discretionary appropriation.',
  },
  {
    fiscalYear: 2020,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'donald-trump',
    termIndex: 1,
    programCode: 'ed_title_iii_part_f_mandatory',
    streamClass: 'recurring_baseline',
    nominalUsd: 85_000_000,
    constantFy2024Usd: 99_941_595,
    shareNonDefenseDiscretionaryPct: 0.0093,
    sourceLabel: 'FUTURE Act (P.L. 116-91) Permanent Mandatory HBCU Funding',
    sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-116publ91/html/PLAW-116publ91.htm',
    note: 'Made the $85M/yr HBCU share (of $255M/yr MSI mandatory total) permanent.',
  },
  {
    fiscalYear: 2020,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'donald-trump',
    termIndex: 1,
    programCode: 'ed_heerf_hbcu_84425j',
    streamClass: 'emergency_onetime',
    nominalUsd: 562_000_000,
    constantFy2024Usd: 660_790_313,
    shareNonDefenseDiscretionaryPct: 0.0615,
    sourceLabel: 'CARES Act Sec. 18004(a)(2) HEERF I HBCU Set-Aside (84.425J)',
    sourceUrl:
      'https://www.ed.gov/grants-and-programs/grants-higher-education/higher-education-emergency-relief-fund-heerf',
    note: 'Sec. 18004(a)(2) 84.425J HBCU set-aside only (excludes general Sec. 18004(a)(1) formula grants); isolated from recurring baseline.',
  },
  {
    fiscalYear: 2021,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'joe-biden',
    termIndex: 1,
    programCode: 'ed_title_iii_part_b_discretionary',
    streamClass: 'recurring_baseline',
    nominalUsd: 337_619_000,
    constantFy2024Usd: 384_975_211,
    shareNonDefenseDiscretionaryPct: 0.0377,
    sourceLabel: 'U.S. Dept. of Education Congressional Justification (84.031B)',
    sourceUrl:
      'https://www.ed.gov/about/ed-overview/annual-performance-reports/budget/budget-tables',
    note: 'Enacted Dec. 2020 (FY 2021 Consolidated Appropriations Act); executed under Biden.',
  },
  {
    fiscalYear: 2021,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'joe-biden',
    termIndex: 1,
    programCode: 'ed_title_iii_part_f_mandatory',
    streamClass: 'recurring_baseline',
    nominalUsd: 85_000_000,
    constantFy2024Usd: 96_922_546,
    shareNonDefenseDiscretionaryPct: 0.0095,
    sourceLabel: 'FUTURE Act (P.L. 116-91) Permanent Mandatory HBCU Funding',
    sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-116publ91/html/PLAW-116publ91.htm',
    note: 'Pre-sequestration statutory permanent mandatory HBCU stream.',
  },
  {
    fiscalYear: 2021,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'joe-biden',
    termIndex: 1,
    programCode: 'ed_heerf_hbcu_84425j',
    streamClass: 'emergency_onetime',
    nominalUsd: 863_000_000,
    constantFy2024Usd: 984_048_904,
    shareNonDefenseDiscretionaryPct: 0.0964,
    sourceLabel: 'CRRSAA Sec. 314(a)(2) HEERF II HBCU Set-Aside (84.425J, P.L. 116-260)',
    sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-116publ260/html/PLAW-116publ260.htm',
    note: 'Enacted Dec. 2020 under Trump and executed by ED in 2021 under Biden. Sec. 314(a)(2) 84.425J set-aside only (excludes $414M general Sec. 314(a)(1) formula grants); isolated from baseline.',
  },
  {
    fiscalYear: 2021,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'joe-biden',
    termIndex: 1,
    programCode: 'ed_hbcu_capital_financing_discharge',
    streamClass: 'debt_discharge_or_capital',
    nominalUsd: 1_600_000_000,
    constantFy2024Usd: 1_824_424_388,
    shareNonDefenseDiscretionaryPct: 0.1788,
    sourceLabel:
      'Consolidated Appropriations Act, 2021 (P.L. 116-260) HBCU Capital Financing Debt Discharge',
    sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-116publ260/html/PLAW-116publ260.htm',
    note: 'One-time loan discharge enacted Dec. 2020 under Trump and executed by ED in 2021 under Biden; isolated from baseline.',
  },
  {
    fiscalYear: 2021,
    enactedBySlug: 'joe-biden',
    executedBySlug: 'joe-biden',
    termIndex: 1,
    programCode: 'ed_heerf_hbcu_84425j',
    streamClass: 'emergency_onetime',
    nominalUsd: 2_700_000_000,
    constantFy2024Usd: 3_078_716_154,
    shareNonDefenseDiscretionaryPct: 0.3017,
    sourceLabel:
      'American Rescue Plan Act (P.L. 117-2) Combined HEERF III HBCU Allocations (Sec. 2003(a)(1)+(a)(2))',
    sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-117publ2/html/PLAW-117publ2.htm',
    note: 'Combined ARP Sec. 2003(a)(1) formula + Sec. 2003(a)(2) 84.425J total to HBCUs (broader scope than (a)(2)-only CARES/CRRSAA rows); isolated from recurring baseline.',
  },
  {
    fiscalYear: 2022,
    enactedBySlug: 'joe-biden',
    executedBySlug: 'joe-biden',
    termIndex: 1,
    programCode: 'ed_title_iii_part_b_discretionary',
    streamClass: 'recurring_baseline',
    nominalUsd: 362_823_000,
    constantFy2024Usd: 388_860_073,
    shareNonDefenseDiscretionaryPct: 0.0398,
    sourceLabel: 'U.S. Dept. of Education Congressional Justification (84.031B)',
    sourceUrl:
      'https://www.ed.gov/about/ed-overview/annual-performance-reports/budget/budget-tables',
    note: 'Enacted Title III Part B Sec. 323 discretionary appropriation.',
  },
  {
    fiscalYear: 2022,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'joe-biden',
    termIndex: 1,
    programCode: 'ed_title_iii_part_f_mandatory',
    streamClass: 'recurring_baseline',
    nominalUsd: 85_000_000,
    constantFy2024Usd: 91_099_810,
    shareNonDefenseDiscretionaryPct: 0.0093,
    sourceLabel: 'FUTURE Act (P.L. 116-91) Permanent Mandatory HBCU Funding',
    sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-116publ91/html/PLAW-116publ91.htm',
    note: 'Permanent mandatory HBCU stream.',
  },
  {
    fiscalYear: 2023,
    enactedBySlug: 'joe-biden',
    executedBySlug: 'joe-biden',
    termIndex: 1,
    programCode: 'ed_title_iii_part_b_discretionary',
    streamClass: 'recurring_baseline',
    nominalUsd: 395_986_000,
    constantFy2024Usd: 406_391_136,
    shareNonDefenseDiscretionaryPct: 0.0434,
    sourceLabel: 'U.S. Dept. of Education FY 2025 Budget Summary (84.031B)',
    sourceUrl:
      'https://www.ed.gov/about/ed-overview/annual-performance-reports/budget/budget-tables',
    note: 'Enacted Title III Part B Sec. 323 discretionary appropriation.',
  },
  {
    fiscalYear: 2023,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'joe-biden',
    termIndex: 1,
    programCode: 'ed_title_iii_part_f_mandatory',
    streamClass: 'recurring_baseline',
    nominalUsd: 85_000_000,
    constantFy2024Usd: 87_233_505,
    shareNonDefenseDiscretionaryPct: 0.0093,
    sourceLabel: 'FUTURE Act (P.L. 116-91) Permanent Mandatory HBCU Funding',
    sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-116publ91/html/PLAW-116publ91.htm',
    note: 'Permanent mandatory HBCU stream.',
  },
  {
    fiscalYear: 2024,
    enactedBySlug: 'joe-biden',
    executedBySlug: 'joe-biden',
    termIndex: 1,
    programCode: 'ed_title_iii_part_b_discretionary',
    streamClass: 'recurring_baseline',
    nominalUsd: 395_986_000,
    constantFy2024Usd: 395_986_000,
    shareNonDefenseDiscretionaryPct: 0.0413,
    sourceLabel: 'U.S. Dept. of Education FY 2025 Budget Summary (84.031B)',
    sourceUrl:
      'https://www.ed.gov/about/ed-overview/annual-performance-reports/budget/budget-tables',
    note: 'Enacted FY 2024 Title III Part B Sec. 323 discretionary appropriation.',
  },
  {
    fiscalYear: 2024,
    enactedBySlug: 'donald-trump',
    executedBySlug: 'joe-biden',
    termIndex: 1,
    programCode: 'ed_title_iii_part_f_mandatory',
    streamClass: 'recurring_baseline',
    nominalUsd: 85_000_000,
    constantFy2024Usd: 85_000_000,
    shareNonDefenseDiscretionaryPct: 0.0089,
    sourceLabel: 'FUTURE Act (P.L. 116-91) Permanent Mandatory HBCU Funding',
    sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-116publ91/html/PLAW-116publ91.htm',
    note: 'Permanent mandatory HBCU stream.',
  },
];

type RegimeAssignment = {
  readonly regime: FiscalRegimeId;
  readonly coverageNote: string;
  readonly milestones: readonly FiscalMilestone[];
};

const PRE_EMANCIPATION_NOTE =
  'Pre-emancipation presidency: no federal appropriations existed for Black-serving colleges or institutions. Recorded federal spending involving Black Americans was extractive or exclusionary.';

const LAND_GRANT_NOTE =
  'Measured under the Land-Grant & Direct-Charter regime: annual Howard University federal appropriations (from 1879) and Second Morrill Act (1890) allocations. Annual line items for 1879 to 1964 are not yet compiled.';

const PRESIDENT_FISCAL_MAP: Readonly<Record<string, RegimeAssignment>> = {
  'george-washington': {
    regime: 'structurally_excluded',
    coverageNote: PRE_EMANCIPATION_NOTE,
    milestones: [],
  },
  'john-adams': {
    regime: 'structurally_excluded',
    coverageNote: PRE_EMANCIPATION_NOTE,
    milestones: [],
  },
  'thomas-jefferson': {
    regime: 'structurally_excluded',
    coverageNote: PRE_EMANCIPATION_NOTE,
    milestones: [],
  },
  'james-madison': {
    regime: 'structurally_excluded',
    coverageNote: PRE_EMANCIPATION_NOTE,
    milestones: [],
  },
  'james-monroe': {
    regime: 'structurally_excluded',
    coverageNote: PRE_EMANCIPATION_NOTE,
    milestones: [
      {
        year: '1819',
        title: 'Slave Trade Act of 1819 colonization diversion ($100,000)',
        role: 'Signed statute & directed Treasury funds',
        detail:
          'Signed the Act of March 3, 1819 appropriating $100,000 for recaptured Africans and directed funds toward the American Colonization Society settlement in Liberia rather than domestic institutions.',
        sourceLabel: 'Library of Congress, 3 Stat. 532 (March 3, 1819)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-3/pdf/STATUTE-3-Pg532.pdf',
      },
    ],
  },
  'john-quincy-adams': {
    regime: 'structurally_excluded',
    coverageNote: PRE_EMANCIPATION_NOTE,
    milestones: [],
  },
  'andrew-jackson': {
    regime: 'structurally_excluded',
    coverageNote: PRE_EMANCIPATION_NOTE,
    milestones: [],
  },
  'martin-van-buren': {
    regime: 'structurally_excluded',
    coverageNote: PRE_EMANCIPATION_NOTE,
    milestones: [],
  },
  'william-henry-harrison': {
    regime: 'structurally_excluded',
    coverageNote: PRE_EMANCIPATION_NOTE,
    milestones: [],
  },
  'john-tyler': {
    regime: 'structurally_excluded',
    coverageNote: PRE_EMANCIPATION_NOTE,
    milestones: [],
  },
  'james-k-polk': {
    regime: 'structurally_excluded',
    coverageNote: PRE_EMANCIPATION_NOTE,
    milestones: [],
  },
  'zachary-taylor': {
    regime: 'structurally_excluded',
    coverageNote: PRE_EMANCIPATION_NOTE,
    milestones: [],
  },
  'millard-fillmore': {
    regime: 'structurally_excluded',
    coverageNote: PRE_EMANCIPATION_NOTE,
    milestones: [
      {
        year: '1850',
        title: 'Fugitive Slave Act federal rendition expenses',
        role: 'Signed statute',
        detail:
          'Authorized federal Treasury payment of commissioner fees ($10 per rendition, $5 per release) and U.S. Marshal enforcement costs to return enslaved people.',
        sourceLabel: 'GovInfo, 9 Stat. 462 (Sept. 18, 1850)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-9/pdf/STATUTE-9-Pg462.pdf',
      },
    ],
  },
  'franklin-pierce': {
    regime: 'structurally_excluded',
    coverageNote: PRE_EMANCIPATION_NOTE,
    milestones: [],
  },
  'james-buchanan': {
    regime: 'structurally_excluded',
    coverageNote: PRE_EMANCIPATION_NOTE,
    milestones: [],
  },

  'abraham-lincoln': {
    regime: 'reconstruction_statutory',
    coverageNote:
      'Signed the initial Freedmen’s Bureau Act (March 3, 1865), which carried no separate direct appropriation at passage and relied on War Department resources and abandoned lands.',
    milestones: [
      {
        year: '1865',
        title: 'Freedmen’s Bureau Act (13 Stat. 507)',
        role: 'Signed statute',
        detail:
          'Established the Bureau of Refugees, Freedmen, and Abandoned Lands inside the War Department to coordinate relief, schools, and labor contracts for newly emancipated people.',
        sourceLabel: 'GovInfo, 13 Stat. 507 (March 3, 1865)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-13/pdf/STATUTE-13-Pg507.pdf',
      },
    ],
  },
  'andrew-johnson': {
    regime: 'reconstruction_statutory',
    coverageNote:
      'Vetoed the 1866 Freedmen’s Bureau extension and appropriations bill; Congress overrode the veto on July 16, 1866. Signed the 1867 Howard University charter without direct appropriations.',
    milestones: [
      {
        year: '1866',
        title: 'Veto of Freedmen’s Bureau Act extension (overridden)',
        role: 'Vetoed appropriation & renewal',
        detail:
          'Attempted to halt federal funding for Freedmen’s Bureau schools and relief; Congress overrode the veto (14 Stat. 173) and appropriated funds for Bureau operations.',
        sourceLabel: 'GovInfo, 14 Stat. 173 (July 16, 1866)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-14/pdf/STATUTE-14-Pg173.pdf',
      },
      {
        year: '1867',
        title: 'Howard University federal charter (14 Stat. 438)',
        role: 'Signed charter statute',
        detail:
          'Chartered Howard University in Washington, D.C.; early facilities were funded via Freedmen’s Bureau transfers before direct annual congressional appropriations began in 1879.',
        sourceLabel: 'GovInfo, 14 Stat. 438 (March 2, 1867)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-14/pdf/STATUTE-14-Pg438.pdf',
      },
    ],
  },
  'ulysses-s-grant': {
    regime: 'reconstruction_statutory',
    coverageNote:
      'Oversaw final Freedmen’s Bureau school and hospital expenditures through the Bureau’s 1872 wind-down (Commissioner O.O. Howard’s 1870 House report documented $11,990,058 in cumulative Bureau expenditures through 1870).',
    milestones: [
      {
        year: '1870',
        title: 'Freedmen’s Bureau cumulative expenditure audit ($11.99M through 1870)',
        role: 'Executed War Dept. Bureau wind-down',
        detail:
          'Federal appropriations funded Freedmen’s Bureau schools, teacher transport, and hospital support before Congress terminated the Bureau in June 1872.',
        sourceLabel: 'National Archives, Records of the Freedmen’s Bureau (RG 105)',
        sourceUrl: 'https://www.archives.gov/research/african-americans/freedmens-bureau',
      },
    ],
  },

  'rutherford-b-hayes': {
    regime: 'land_grant_charter_era',
    coverageNote: LAND_GRANT_NOTE,
    milestones: [
      {
        year: '1879',
        title: 'First direct annual federal appropriation to Howard University ($10,000)',
        role: 'Signed Sundry Civil Expenses Act',
        detail:
          'Signed the Act of March 3, 1879 (20 Stat. 404), beginning continuous annual federal maintenance appropriations to Howard University.',
        sourceLabel: 'GovInfo, 20 Stat. 404 (March 3, 1879)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-20/pdf/STATUTE-20-Pg404.pdf',
      },
    ],
  },
  'james-a-garfield': {
    regime: 'land_grant_charter_era',
    coverageNote: LAND_GRANT_NOTE,
    milestones: [],
  },
  'chester-a-arthur': {
    regime: 'land_grant_charter_era',
    coverageNote: LAND_GRANT_NOTE,
    milestones: [],
  },
  'grover-cleveland': {
    regime: 'land_grant_charter_era',
    coverageNote: LAND_GRANT_NOTE,
    milestones: [],
  },
  'benjamin-harrison': {
    regime: 'land_grant_charter_era',
    coverageNote: LAND_GRANT_NOTE,
    milestones: [
      {
        year: '1890',
        title: 'Second Morrill Act (26 Stat. 417) creating 1890 Black land-grant colleges',
        role: 'Signed statute',
        detail:
          'Appropriated $15,000 per state (rising to $25,000/yr) conditioned on admitting Black students or establishing separate "equitably divided" 1890 land-grant HBCUs; states later chronically underfunded required state matches.',
        sourceLabel: 'GovInfo, 26 Stat. 417 (Aug. 30, 1890)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-26/pdf/STATUTE-26-Pg417.pdf',
      },
    ],
  },
  'william-mckinley': {
    regime: 'land_grant_charter_era',
    coverageNote: LAND_GRANT_NOTE,
    milestones: [],
  },
  'theodore-roosevelt': {
    regime: 'land_grant_charter_era',
    coverageNote: LAND_GRANT_NOTE,
    milestones: [
      {
        year: '1907',
        title: 'Nelson Amendment raising Morrill Act annual state grants to $50,000',
        role: 'Signed agricultural appropriation act',
        detail:
          'Doubled recurring annual Morrill Act appropriations (34 Stat. 1281), expanding federal land-grant support shared with 1890 HBCUs.',
        sourceLabel: 'GovInfo, 34 Stat. 1281 (March 4, 1907)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-34/pdf/STATUTE-34-Pg1281.pdf',
      },
    ],
  },
  'william-howard-taft': {
    regime: 'land_grant_charter_era',
    coverageNote: LAND_GRANT_NOTE,
    milestones: [],
  },
  'woodrow-wilson': {
    regime: 'land_grant_charter_era',
    coverageNote: LAND_GRANT_NOTE,
    milestones: [],
  },
  'warren-g-harding': {
    regime: 'land_grant_charter_era',
    coverageNote: LAND_GRANT_NOTE,
    milestones: [],
  },
  'calvin-coolidge': {
    regime: 'land_grant_charter_era',
    coverageNote: LAND_GRANT_NOTE,
    milestones: [
      {
        year: '1928',
        title: 'Permanent annual authorization for Howard University (45 Stat. 1021)',
        role: 'Signed statute',
        detail:
          'Amended Howard University’s charter on December 13, 1928 to authorize annual congressional appropriations permanently, following earlier medical school facility appropriations.',
        sourceLabel: 'GovInfo, 45 Stat. 1021 (Dec. 13, 1928)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-45/pdf/STATUTE-45-Pg1021.pdf',
      },
    ],
  },
  'herbert-hoover': {
    regime: 'land_grant_charter_era',
    coverageNote: LAND_GRANT_NOTE,
    milestones: [],
  },

  'franklin-d-roosevelt': {
    regime: 'new_deal_pre_hea_era',
    coverageNote:
      'Direct federal funds reached Howard University, 1890 land-grant colleges, and PWA HBCU campus buildings, while major general New Deal programs (FHA mortgage insurance, GI Bill administration) exhibited documented racial allocation disparities.',
    milestones: [
      {
        year: '1933 to 1940',
        title: 'PWA campus construction grants to HBCUs alongside FHA/GI Bill disparities',
        role: 'Directed executive agency allocations',
        detail:
          'Public Works Administration grants funded libraries, science halls, and dormitories at Howard, Morgan, Tuskegee, and Florida A&M, while FHA underwriting manuals and state-administered GI Bill benefits systematically restricted Black access.',
        sourceLabel: 'National Archives, New Deal & African Americans',
        sourceUrl: 'https://www.archives.gov/research/african-americans',
      },
    ],
  },
  'harry-s-truman': {
    regime: 'new_deal_pre_hea_era',
    coverageNote:
      'Continued Howard University and 1890 land-grant appropriations; Hill-Burton Act (1946) and GI Bill administration operated with "separate-but-equal" and state-level racial disparities prior to Title VI.',
    milestones: [],
  },
  'dwight-d-eisenhower': {
    regime: 'new_deal_pre_hea_era',
    coverageNote:
      'Continued Howard University and 1890 land-grant appropriations; National Defense Education Act (1958) preceded Title VI nondiscrimination funding conditions.',
    milestones: [],
  },
  'john-f-kennedy': {
    regime: 'new_deal_pre_hea_era',
    coverageNote:
      'Continued Howard University and 1890 land-grant appropriations; proposed federal nondiscrimination rules for federally assisted programs later enacted in Title VI (1964).',
    milestones: [],
  },

  'lyndon-b-johnson': {
    regime: 'modern_hbcu_audited',
    coverageNote:
      'Created the modern federal HBCU funding framework via Higher Education Act of 1965 Title III ("Strengthening Developing Institutions"). Audited FY 1966 to FY 2007 annual line items are not yet compiled.',
    milestones: [
      {
        year: '1965',
        title: 'Higher Education Act of 1965, Title III (P.L. 89-329)',
        role: 'Signed foundational statute',
        streamClass: 'recurring_baseline',
        detail:
          'Established federal institutional-development grants that became the statutory core of Title III Part B Strengthening HBCUs funding.',
        sourceLabel: 'GovInfo, Higher Education Act of 1965 (P.L. 89-329)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-79/pdf/STATUTE-79-Pg1219.pdf',
      },
    ],
  },
  'richard-nixon': {
    regime: 'modern_hbcu_audited',
    coverageNote:
      'Modern HEA Title III regime; annual FY 1969 to FY 1974 line items are not yet compiled.',
    milestones: [],
  },
  'gerald-ford': {
    regime: 'modern_hbcu_audited',
    coverageNote:
      'Modern HEA Title III regime; annual FY 1975 to FY 1976 line items are not yet compiled.',
    milestones: [],
  },
  'jimmy-carter': {
    regime: 'modern_hbcu_audited',
    coverageNote:
      'Modern HEA Title III regime; established the first White House Initiative on HBCUs (EO 12232) and signed the 1977 Evans-Allen Act creating permanent USDA research funding for 1890 HBCUs.',
    milestones: [
      {
        year: '1977',
        title: 'Evans-Allen Act (P.L. 95-113) permanent USDA research for 1890 HBCUs',
        role: 'Signed statute',
        streamClass: 'recurring_baseline',
        detail:
          'Established recurring formula agricultural research appropriations for the 1890 historically Black land-grant universities.',
        sourceLabel: 'GovInfo, Food and Agriculture Act of 1977 (P.L. 95-113)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-91/pdf/STATUTE-91-Pg913.pdf',
      },
      {
        year: '1980',
        title: 'Executive Order 12232 (First White House Initiative on HBCUs)',
        role: 'Issued executive order',
        detail:
          'Directed all federal agencies to track and expand grants and contracts to HBCUs, creating the multi-agency reporting framework still used today.',
        sourceLabel: 'National Archives, Executive Order 12232 (Aug. 8, 1980)',
        sourceUrl:
          'https://www.archives.gov/federal-register/codification/executive-order/12232.html',
      },
    ],
  },
  'ronald-reagan': {
    regime: 'modern_hbcu_audited',
    coverageNote:
      'Modern HEA Title III regime; signed EO 12320 (1981) and the 1986 Higher Education Amendments creating dedicated Title III Part B for HBCUs.',
    milestones: [
      {
        year: '1986',
        title: 'Higher Education Amendments of 1986 creating dedicated Title III Part B',
        role: 'Signed statute',
        streamClass: 'recurring_baseline',
        detail:
          'Separated Strengthening HBCUs into its own dedicated statutory program under HEA Title III Part B (Sec. 323).',
        sourceLabel: 'GovInfo, Higher Education Amendments of 1986 (P.L. 99-498)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-100/pdf/STATUTE-100-Pg1268.pdf',
      },
    ],
  },
  'george-h-w-bush': {
    regime: 'modern_hbcu_audited',
    coverageNote:
      'Modern HEA Title III regime; issued EO 12677 (1989) establishing the President’s Board of Advisors on HBCUs and signed the 1992 HBCU Capital Financing Program.',
    milestones: [
      {
        year: '1992',
        title: 'HBCU Capital Financing Program (HEA Title III Part D)',
        role: 'Signed statute',
        streamClass: 'debt_discharge_or_capital',
        detail:
          'Created federally insured low-cost capital loans for HBCU infrastructure repairs and construction.',
        sourceLabel: 'GovInfo, Higher Education Amendments of 1992 (P.L. 102-325)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-106/pdf/STATUTE-106-Pg448.pdf',
      },
    ],
  },
  'bill-clinton': {
    regime: 'modern_hbcu_audited',
    coverageNote:
      'Modern HEA Title III regime; issued EO 12876 (1993) requiring annual agency HBCU funding plans. Annual FY 1993 to FY 2000 line items are not yet compiled.',
    milestones: [],
  },
  'george-w-bush': {
    regime: 'modern_hbcu_audited',
    coverageNote:
      'Includes audited NSF/NCSES Federal S&E obligations for FY 2008 ($458.0M nominal / $638.8M constant FY2024 USD). Earlier FY 2001 to FY 2007 figures are not yet compiled.',
    milestones: [
      {
        year: '2007',
        title: 'College Cost Reduction and Access Act (P.L. 110-84) initial mandatory HBCU funds',
        role: 'Signed statute',
        streamClass: 'recurring_baseline',
        detail:
          'Created the first mandatory Title III Part F HBCU funding stream ($85M/yr for FY 2008 to FY 2009), later extended by SAFRA and made permanent by the FUTURE Act.',
        sourceLabel: 'GovInfo, College Cost Reduction and Access Act (P.L. 110-84)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-110publ84/html/PLAW-110publ84.htm',
      },
    ],
  },
  'barack-obama': {
    regime: 'modern_hbcu_audited',
    coverageNote:
      'Includes full 8-year audited NSF/NCSES Federal S&E obligations (FY 2009 to FY 2016; FY 2009 to FY 2010 include ARRA stimulus) and FY 2016 ED Title III Part B & F baseline (1 FY observed).',
    milestones: [
      {
        year: '2010',
        title: 'SAFRA Act (P.L. 111-152) 10-year mandatory HBCU funding ($85M/yr)',
        role: 'Signed statute',
        streamClass: 'recurring_baseline',
        detail:
          'Extended mandatory Title III Part F funding ($255M/yr across MSIs, including $85M/yr dedicated to HBCUs) from FY 2010 through FY 2019.',
        sourceLabel: 'GovInfo, Health Care and Education Reconciliation Act (P.L. 111-152)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-111publ152/html/PLAW-111publ152.htm',
      },
    ],
  },
  'donald-trump': {
    regime: 'modern_hbcu_audited',
    coverageNote:
      'Covers First Term (45th, FY 2017 to FY 2020) audited NSF/NCSES S&E obligations and ED Title III Part B & F baselines, with CARES Act HEERF I ($562M nominal) isolated as one-time emergency relief. FY 2021 Capital Financing debt discharge ($1.6B) was enacted Dec. 2020 under Trump and executed by ED in 2021 under Biden. Second Term (47th, FY 2025+) audited outturn tables are pending release.',
    milestones: [
      {
        year: '2019',
        title: 'FUTURE Act (P.L. 116-91) permanent mandatory HBCU funding ($85M/yr)',
        role: 'Signed statute',
        streamClass: 'recurring_baseline',
        detail:
          'Made the $255M/yr Title III Part F mandatory stream ($85M/yr dedicated to HBCUs) permanent after the 10-year SAFRA authorization expired in Sept. 2019.',
        sourceLabel: 'GovInfo, FUTURE Act (P.L. 116-91)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-116publ91/html/PLAW-116publ91.htm',
      },
      {
        year: '2020',
        title: 'CARES Act HEERF I ($562M) & FY 2021 Capital Financing Debt Discharge ($1.6B)',
        role: 'Signed emergency relief & omnibus statutes',
        streamClass: 'emergency_onetime',
        detail:
          'Signed CARES Act (March 2020) providing $562M in one-time HBCU relief and the Consolidated Appropriations Act, 2021 (Dec. 2020, P.L. 116-260) authorizing $1.6B in HBCU Capital Financing loan forgiveness.',
        sourceLabel: 'GovInfo, Consolidated Appropriations Act, 2021 (P.L. 116-260)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-116publ260/html/PLAW-116publ260.htm',
      },
    ],
  },
  'joe-biden': {
    regime: 'modern_hbcu_audited',
    coverageNote:
      'Covers full 4-year audited NSF/NCSES S&E obligations (FY 2021 to FY 2024) and ED Title III Part B & F baselines, with one-time ARP HEERF III ($2.7B nominal) and FY 2021 Capital Financing debt discharge ($1.6B nominal, enacted Dec. 2020 and executed by ED in 2021) strictly isolated from recurring baselines.',
    milestones: [
      {
        year: '2021',
        title: 'American Rescue Plan HEERF III HBCU Allocations ($2.7B one-time)',
        role: 'Signed statute & issued EO 14041',
        streamClass: 'emergency_onetime',
        detail:
          'Signed P.L. 117-2 providing $2.7B in one-time pandemic relief for HBCUs and student emergency grants, executed the $1.6B HBCU Capital Financing debt discharge enacted in Dec. 2020, and renewed the White House HBCU Initiative.',
        sourceLabel: 'GovInfo, American Rescue Plan Act of 2021 (P.L. 117-2)',
        sourceUrl: 'https://www.govinfo.gov/content/pkg/PLAW-117publ2/html/PLAW-117publ2.htm',
      },
      {
        year: '2022 to 2024',
        title: 'Title III Part B recurring baseline increases ($362.8M to $396.0M)',
        role: 'Signed annual appropriations',
        streamClass: 'recurring_baseline',
        detail:
          'Signed recurring discretionary increases for Strengthening HBCUs (84.031B) from $337.6M (FY 2021 enacted Dec. 2020) to $362.8M (FY 2022) and $396.0M (FY 2023 and FY 2024), alongside permanent $85M/yr Part F mandatory funds.',
        sourceLabel: 'U.S. Dept. of Education FY 2025 Budget Summary (84.031B)',
        sourceUrl:
          'https://www.ed.gov/about/ed-overview/annual-performance-reports/budget/budget-tables',
      },
    ],
  },
};

export function formatUsdCompact(usd: number): string {
  const abs = Math.abs(usd);
  if (abs >= 1_000_000_000) {
    return `$${(usd / 1_000_000_000).toFixed(2)}B`;
  }
  if (abs >= 1_000_000) {
    return `$${(usd / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `$${Math.round(usd / 1_000).toLocaleString('en-US')}K`;
  }
  return `$${Math.round(usd).toLocaleString('en-US')}`;
}

export function getFiscalRegimeMeta(regime: FiscalRegimeId): FiscalRegimeMeta {
  return FISCAL_REGIMES[regime];
}

export function getAllFiscalSlugs(): readonly string[] {
  return Object.keys(PRESIDENT_FISCAL_MAP);
}

export function getPresidentialFiscalLedger(slug: string): PresidentialFiscalSummary | undefined {
  const assignment = PRESIDENT_FISCAL_MAP[slug];
  if (!assignment) return undefined;

  const ncsesRows = NCSES_HBCU_OBLIGATIONS_2008_2024.filter((r) => r.executedBySlug === slug);
  const edRows = ED_HBCU_APPROPRIATIONS_2016_2024.filter((r) => r.executedBySlug === slug);

  const annualizedNcsesRealUsd =
    ncsesRows.length > 0
      ? Math.round(ncsesRows.reduce((sum, r) => sum + r.constantFy2024Usd, 0) / ncsesRows.length)
      : undefined;

  const ncsesExStimulusRows = ncsesRows.filter((r) => !r.includesEmergencyStimulus);
  const hasStimulusYears = ncsesExStimulusRows.length < ncsesRows.length;
  const annualizedNcsesExStimulusRealUsd =
    hasStimulusYears && ncsesExStimulusRows.length > 0
      ? Math.round(
          ncsesExStimulusRows.reduce((sum, r) => sum + r.constantFy2024Usd, 0) /
            ncsesExStimulusRows.length,
        )
      : undefined;
  const ncsesExStimulusFyCount =
    hasStimulusYears && ncsesExStimulusRows.length > 0 ? ncsesExStimulusRows.length : undefined;

  const avgNcsesShareNddPct =
    ncsesRows.length > 0
      ? Number(
          (
            ncsesRows.reduce((sum, r) => sum + r.shareNonDefenseDiscretionaryPct, 0) /
            ncsesRows.length
          ).toFixed(4),
        )
      : undefined;

  // Group recurring ED Title III rows (Part B + Part F) by fiscal year before annualizing
  const baselineByFy = new Map<number, { real: number; pct: number }>();
  for (const r of edRows) {
    if (r.streamClass !== 'recurring_baseline') continue;
    const prev = baselineByFy.get(r.fiscalYear) ?? { real: 0, pct: 0 };
    baselineByFy.set(r.fiscalYear, {
      real: prev.real + r.constantFy2024Usd,
      pct: prev.pct + r.shareNonDefenseDiscretionaryPct,
    });
  }

  const baselineFyTotals = [...baselineByFy.values()];
  const annualizedEdBaselineRealUsd =
    baselineFyTotals.length > 0
      ? Math.round(baselineFyTotals.reduce((sum, v) => sum + v.real, 0) / baselineFyTotals.length)
      : undefined;

  const avgEdBaselineShareNddPct =
    baselineFyTotals.length > 0
      ? Number(
          (baselineFyTotals.reduce((sum, v) => sum + v.pct, 0) / baselineFyTotals.length).toFixed(
            4,
          ),
        )
      : undefined;

  const isolatedEmergencyRealUsd = edRows
    .filter((r) => r.streamClass === 'emergency_onetime')
    .reduce((sum, r) => sum + r.constantFy2024Usd, 0);

  const isolatedDebtDischargeRealUsd = edRows
    .filter((r) => r.streamClass === 'debt_discharge_or_capital')
    .reduce((sum, r) => sum + r.constantFy2024Usd, 0);

  // One-time statutes enacted by this president and executed in the following administration.
  const enactedSplitRows = ED_HBCU_APPROPRIATIONS_2016_2024.filter(
    (r) => r.enactedBySlug === slug && r.executedBySlug !== slug,
  );
  const enactedSplitEmergencyRealUsd = enactedSplitRows
    .filter((r) => r.streamClass === 'emergency_onetime')
    .reduce((sum, r) => sum + r.constantFy2024Usd, 0);
  const enactedSplitDebtDischargeRealUsd = enactedSplitRows
    .filter((r) => r.streamClass === 'debt_discharge_or_capital')
    .reduce((sum, r) => sum + r.constantFy2024Usd, 0);

  return {
    slug,
    regime: assignment.regime,
    regimeMeta: FISCAL_REGIMES[assignment.regime],
    coverageNote: assignment.coverageNote,
    milestones: assignment.milestones,
    ncsesRows,
    edRows,
    annualizedNcsesRealUsd,
    annualizedNcsesExStimulusRealUsd,
    ncsesExStimulusFyCount,
    avgNcsesShareNddPct,
    annualizedEdBaselineRealUsd,
    avgEdBaselineShareNddPct,
    isolatedEmergencyRealUsd,
    isolatedDebtDischargeRealUsd,
    enactedSplitEmergencyRealUsd,
    enactedSplitDebtDischargeRealUsd,
  };
}

/**
 * Returns only Modern Audited HBCU administrations with audited fiscal-year series,
 * preventing cross-regime dollar comparisons (P-02 Evidence Honesty).
 */
export function listModernComparableAdministrations(): readonly ModernFiscalComparisonRow[] {
  const specs: readonly {
    readonly slug: string;
    readonly label: string;
    readonly span: string;
    readonly attributionNote: string;
  }[] = [
    {
      slug: 'joe-biden',
      label: 'Joe Biden',
      span: 'FY 2021 to FY 2024 (n = 4 FYs)',
      attributionNote:
        'Executed in FY 2021–2024: FY 2021 Title III, CRRSAA HEERF II ($863M 84.425J), and the $1.6B Capital Financing discharge were enacted Dec. 2020 under Trump (P.L. 116-260) and executed by ED in 2021; ARP HEERF III ($2.7B combined (a)(1)+(a)(2)) enacted March 2021.',
    },
    {
      slug: 'donald-trump',
      label: 'Donald Trump (45th term)',
      span: 'FY 2017 to FY 2020 (n = 4 FYs)',
      attributionNote:
        'First term audited series. Signed FUTURE Act (Dec. 2019) making $85M/yr Part F mandatory funding permanent (pre-sequestration statutory), CARES HEERF I ($562M 84.425J), and Dec. 2020 CRRSAA HEERF II ($863M 84.425J) + $1.6B debt discharge executed in FY 2021. Second term (47th, FY 2025+) outturns pending.',
    },
    {
      slug: 'barack-obama',
      label: 'Barack Obama',
      span: 'FY 2009 to FY 2016 (NCSES n = 8 FYs; ED n = 1 FY)',
      attributionNote:
        'NCSES covers all 8 FYs ($588.8M/yr incl. FY 2009–2010 ARRA stimulus; $538.3M/yr ex-ARRA across FY 2011–2016, n = 6). ED Title III covers FY 2016 only (n = 1 FY); signed SAFRA (2010) extending $85M/yr Part F through FY 2019.',
    },
    {
      slug: 'george-w-bush',
      label: 'George W. Bush',
      span: 'FY 2008 only (NCSES n = 1 FY)',
      attributionNote:
        'Audited NCSES series begins at FY 2008 (n = 1 FY); signed CCRAA (2007) creating initial $85M/yr mandatory HBCU funding. FY 2001 to FY 2007 figures are not yet compiled.',
    },
  ];

  return specs.map((spec) => {
    const summary = getPresidentialFiscalLedger(spec.slug)!;
    const edBaselineFys = new Set(
      summary.edRows.filter((r) => r.streamClass === 'recurring_baseline').map((r) => r.fiscalYear),
    );
    return {
      slug: spec.slug,
      label: spec.label,
      span: spec.span,
      ncsesFyCount: summary.ncsesRows.length,
      annualizedNcsesRealUsd: summary.annualizedNcsesRealUsd ?? 0,
      annualizedNcsesExStimulusRealUsd: summary.annualizedNcsesExStimulusRealUsd,
      ncsesExStimulusFyCount: summary.ncsesExStimulusFyCount,
      avgNcsesShareNddPct: summary.avgNcsesShareNddPct ?? 0,
      edBaselineFyCount: edBaselineFys.size,
      annualizedEdBaselineRealUsd: summary.annualizedEdBaselineRealUsd,
      isolatedEmergencyRealUsd: summary.isolatedEmergencyRealUsd,
      isolatedDebtDischargeRealUsd: summary.isolatedDebtDischargeRealUsd,
      enactedSplitEmergencyRealUsd: summary.enactedSplitEmergencyRealUsd,
      enactedSplitDebtDischargeRealUsd: summary.enactedSplitDebtDischargeRealUsd,
      attributionNote: spec.attributionNote,
    };
  });
}
