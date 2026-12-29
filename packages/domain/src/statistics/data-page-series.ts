/**
 * Public `/data` indicator series: chart-ready bundles aligned with the theme-impact
 * metric ids. Pure types and builders; apps/web reads Postgres or falls back to fixtures.
 */
import type { ThemeImpactThemeId } from './theme-impact-questions.js';

export type DataPageSourceRef = {
  readonly label: string;
  readonly url: string;
};

export type DataPageValueUnit =
  'usd' | 'percent' | 'per_100k' | 'per_1k' | 'months' | 'years' | 'ratio' | 'count';

export type DataPageRacePairPoint = {
  readonly label: string;
  readonly value: number;
  readonly unit: DataPageValueUnit;
};

/** Horizontal juxtaposition of two race slices for one place and period. */
export type DataPageRacePairSeries = {
  readonly id: string;
  readonly title: string;
  readonly caption: string;
  readonly geographyLabel: string;
  readonly referencePeriod: string;
  readonly primary: DataPageRacePairPoint;
  readonly comparison: DataPageRacePairPoint;
  readonly ratioLabel?: string;
  readonly ratioValue?: number;
  readonly sources: readonly DataPageSourceRef[];
  readonly themeId?: ThemeImpactThemeId;
  readonly themeQuestionId?: string;
};

export type DataPageGroupedBarSeriesDef = {
  readonly id: string;
  readonly label: string;
  readonly fill: string;
  /** Overrides the default tone (the Black series is highlighted) when no series is named Black. */
  readonly tone?: 'hi' | 'lo' | 'mid';
};

export type DataPageGroupedBarPoint = {
  readonly period: string;
  readonly values: Readonly<Record<string, number>>;
};

/** Grouped vertical bars across periods (homeownership, HMDA denial, USSC sentences). */
export type DataPageGroupedBarSeries = {
  readonly id: string;
  readonly title: string;
  readonly caption: string;
  readonly geographyLabel: string;
  readonly unit: DataPageValueUnit;
  readonly yAxisLabel: string;
  readonly series: readonly DataPageGroupedBarSeriesDef[];
  readonly points: readonly DataPageGroupedBarPoint[];
  readonly sources: readonly DataPageSourceRef[];
  readonly themeId?: ThemeImpactThemeId;
  readonly themeQuestionId?: string;
};

export const DATA_PAGE_INDICATOR_BUNDLE_SCHEMA_VERSION = 2 as const;

export type DataPageIndicatorBundle = {
  /** Schema vintage so stale pre-audit materialized snapshots are bypassed until rebuilt. */
  readonly bundleSchemaVersion?: number;
  readonly wealthComparison: DataPageRacePairSeries;
  readonly wealthTrend?: DataPageGroupedBarSeries;
  /** Per-capita wealth ratio, benchmark years 1860 to 2019 (Derenoncourt et al., QJE 2024). */
  readonly wealthRatioLongArc?: DataPageGroupedBarSeries;
  readonly imprisonmentComparison: DataPageRacePairSeries;
  readonly cookHomeownership: DataPageGroupedBarSeries;
  /** National homeownership by race, decennial 1900-2000 plus CPS/HVS Table 22 2003-2025. */
  readonly nationalHomeownershipLongArc?: DataPageGroupedBarSeries;
  readonly hmdaDenialRates: DataPageGroupedBarSeries;
  readonly federalDrugSentences: DataPageGroupedBarSeries;
  readonly costBurdenComparison: DataPageRacePairSeries;
  /**
   * The series below exist only when built from warehouse rows; the fixture carries none, and a
   * figure with no series is not drawn.
   */
  readonly imprisonmentRatesTrend?: DataPageGroupedBarSeries;
  readonly jailRatesTrend?: DataPageGroupedBarSeries;
  readonly prisonAdmissionsShare?: DataPageGroupedBarSeries;
  readonly lifeExpectancy?: DataPageGroupedBarSeries;
  readonly infantMortality?: DataPageGroupedBarSeries;
  readonly unemploymentRates?: DataPageGroupedBarSeries;
  readonly povertyRates?: DataPageGroupedBarSeries;
  readonly medianHouseholdIncome?: DataPageGroupedBarSeries;
  readonly presidentialTurnout?: DataPageGroupedBarSeries;
  readonly southernRegistration?: DataPageGroupedBarSeries;
  /** CDC/NCHS maternal deaths per 100,000 live births by race/ethnicity, 2018 to 2024. */
  readonly maternalMortality?: DataPageGroupedBarSeries;
  /** USDA Census of Agriculture Black farm operators and Black-producer farms, 1900 to 2022. */
  readonly blackFarmOperators?: DataPageGroupedBarSeries;
  /** NCES Digest Table 104.10 high school completion rate (ages 25+), 1940 to 2023. */
  readonly highSchoolCompletion?: DataPageGroupedBarSeries;
  /** NCES Digest Table 104.10 bachelor's degree or higher attainment (ages 25+), 1940 to 2023. */
  readonly bachelorsAttainment?: DataPageGroupedBarSeries;
  /** U.S. House Historian count of Black Members of Congress by Congress start year, 1869 to 2025. */
  readonly blackMembersOfCongress?: DataPageGroupedBarSeries;
  readonly generatedAt: string;
  readonly servedFrom: 'postgres' | 'fixture';
};

/** Minimal observation row for merging live warehouse reads into chart bundles. */
export type DataPageObservationRow = {
  readonly metricId: string;
  readonly jurisdictionId: string;
  readonly referencePeriod: string;
  readonly estimate: number;
  readonly source: string;
  readonly sourceUrl: string;
};

const FEDERAL_RESERVE_SCF = {
  label: 'Board of Governors of the Federal Reserve System, Survey of Consumer Finances',
  url: 'https://www.federalreserve.gov/econres/scfindex.htm',
} as const;

// The Fed's file of medians by race, every wave restated in the newest wave's dollars.
const FEDERAL_RESERVE_SCF_MEDIANS = {
  label: 'Federal Reserve, Survey of Consumer Finances, medians by race and ethnicity (data file)',
  url: 'https://www.federalreserve.gov/econres/scf/dataviz/download/interactive_bulletin_charts_racecl4_median.csv',
} as const;

const BJS_NPS = {
  label: 'Bureau of Justice Statistics, National Prisoner Statistics',
  url: 'https://bjs.ojp.gov/data-collection/national-prisoner-statistics-nps-program',
} as const;

const BJS_PRISONERS_TABLE_6 = {
  label:
    'Bureau of Justice Statistics, Prisoners in 2023 - Statistical Tables (NCJ 310197), Table 6',
  url: 'https://bjs.ojp.gov/document/p23st.zip',
} as const;

const BJS_JAIL_TABLE_10 = {
  label: 'Bureau of Justice Statistics, Jail Inmates, 2024 (NCJ 311504), Table 10',
  url: 'https://bjs.ojp.gov/document/ji24st.zip',
} as const;

// The edition before, whose 2015 to 2020 cells match Table 10 exactly.
const BJS_JAIL_2023_TABLE_8 = {
  label:
    'Bureau of Justice Statistics, Jail Inmates in 2023 - Statistical Tables (NCJ 309965), Table 8',
  url: 'https://bjs.ojp.gov/document/ji23st.zip',
} as const;

// Labeled here because the warehouse rows carry a slug or the agency name alone.
const CENSUS_POVERTY_TABLE_2 = {
  label: 'U.S. Census Bureau, Historical Poverty Tables: People, Table 2',
  url: 'https://www2.census.gov/programs-surveys/cps/tables/time-series/historical-poverty-people/hstpov2.xlsx',
} as const;

const CENSUS_INCOME_TABLE_H5 = {
  label: 'U.S. Census Bureau, Historical Income Tables: Households, Table H-5',
  url: 'https://www2.census.gov/programs-surveys/cps/tables/time-series/historical-income-households/h05.xlsx',
} as const;

const CENSUS_VOTING_TABLE_A1 = {
  label: 'U.S. Census Bureau, Voting and Registration Historical Time Series, Table A-1',
  url: 'https://www2.census.gov/programs-surveys/cps/tables/time-series/voting-historical-time-series/a1.xlsx',
} as const;

// Table A-1 stopped at 2020 when last checked; the 2024 point is read from this table.
const CENSUS_VOTING_2024_TABLE_4B = {
  label: 'U.S. Census Bureau, Voting and Registration in the Election of November 2024, Table 4b',
  url: 'https://www2.census.gov/programs-surveys/cps/tables/p20/587/vote04b_2024.xlsx',
} as const;

const BJS_ADMISSIONS_1926_86 = {
  label:
    'Bureau of Justice Statistics, Race of Prisoners Admitted to State and Federal Institutions, 1926-86 (NCJ 125618)',
  url: 'https://www.ojp.gov/pdffiles1/nij/125618.pdf',
} as const;

const NHGIS = {
  label: 'IPUMS NHGIS / U.S. Census decennial county tables',
  url: 'https://www.nhgis.org/citation-and-use-nhgis-data',
} as const;

const ACS = {
  label: 'U.S. Census Bureau, American Community Survey 5-Year Estimates',
  url: 'https://www.census.gov/programs-surveys/acs',
} as const;

const CFPB_HMDA_2023_TABLE_4A = {
  label:
    'Consumer Financial Protection Bureau, Mortgage Market Activity and Trends (HMDA data points), Table 4A',
  url: 'https://files.consumerfinance.gov/f/documents/cfpb_2023-mortgage-market-activity-and-trends_2024-12.pdf',
} as const;

const CFPB_HMDA_2022_REPORT = {
  label:
    'Consumer Financial Protection Bureau, Data Point: 2022 Mortgage Market Activity and Trends',
  url: 'https://files.consumerfinance.gov/f/documents/cfpb_data-point-mortgage-market-activity-trends_report_2023-09.pdf',
} as const;

const HUD_CHAS = {
  label: 'HUD CHAS via Cook County Consolidated Plan Table 20',
  url: 'https://www.cookcountyil.gov/sites/g/files/ywwepo161/files/documents/2025-09/Cook%20County%20Consolidated%20Plan%202025-2029%20September%202025.pdf',
} as const;

const USSC = {
  label: 'United States Sentencing Commission Quick Facts',
  url: 'https://www.ussc.gov/research/quick-facts',
} as const;

const DKKS = {
  label: 'Derenoncourt, Kim, Kuhn, Schularick, "Wealth of Two Nations" (QJE 2024)',
  url: 'https://www.elloraderenoncourt.com/us-inequality-data',
} as const;

const CENSUS_HISTORICAL_HOUSING = {
  label:
    'U.S. Census Bureau, 2000 Census of Housing: Homeownership by Race (1900 to 1990 via Census volumes & IPUMS NHGIS)',
  url: 'https://www.census.gov/data/tables/2000/dec/coh-ownershipbyrace.html',
} as const;

const CENSUS_HVS_TABLE_22 = {
  label:
    'U.S. Census Bureau, Current Population Survey / Housing Vacancy Survey, Annual Statistics 2025, Table 22',
  url: 'https://www.census.gov/housing/hvs/files/annual25/ann25t_22.xlsx',
} as const;

const NCHS_MATERNAL_MORTALITY = {
  label:
    'CDC NCHS, Maternal Mortality Rates in the United States, 2024 (Health E-Stats, March 2026)',
  url: 'https://www.cdc.gov/nchs/maternal-mortality/index.htm',
} as const;

const USDA_CENSUS_AGRICULTURE = {
  label:
    'USDA National Agricultural Statistics Service, 2022 Census of Agriculture Highlights: Black Producers',
  url: 'https://www.nass.usda.gov/sites/default/files/publications/Highlights/2024/Census22_HL_BlackProducers.pdf',
} as const;

const NCES_DIGEST_104_10 = {
  label: 'NCES Digest of Education Statistics, Table 104.10 (Census CPS / Decennial)',
  url: 'https://nces.ed.gov/programs/digest/d23/tables/dt23_104.10.asp',
} as const;

const HOUSE_HISTORIAN_BAIC = {
  label:
    'Office of the Historian, U.S. House of Representatives, Black-American Members by Congress',
  url: 'https://history.house.gov/Exhibitions-and-Publications/BAIC/Historical-Data/Black-American-Representatives-and-Senators-by-Congress/',
} as const;

/** Verified against primary published reference tables (updated 2026-12-23). */
export const DATA_PAGE_INDICATOR_FIXTURE_BUNDLE: DataPageIndicatorBundle = {
  bundleSchemaVersion: DATA_PAGE_INDICATOR_BUNDLE_SCHEMA_VERSION,
  generatedAt: '2026-12-23T00:00:00.000Z',
  servedFrom: 'fixture',
  wealthComparison: {
    id: 'wealth-scf-median-nation',
    title: 'Median family net worth, Black vs White',
    caption:
      'At the 2025 median, Black families held about 11 cents of net worth ($36,420) for every dollar held by White non-Hispanic families ($332,120), leaving far thinner savings and home equity to weather job loss or pass across generations. Net worth measures accumulated assets minus debt at a point in time rather than annual income, from the Federal Reserve Survey of Consumer Finances public data file in 2025 dollars (its printed 2025 report gives $36,800 and $332,100).',
    geographyLabel: 'United States',
    referencePeriod: '2025',
    primary: { label: 'Black non-Hispanic families', value: 36_420, unit: 'usd' },
    comparison: { label: 'White non-Hispanic families', value: 332_120, unit: 'usd' },
    ratioLabel: 'White-to-Black wealth ratio',
    ratioValue: 9.1,
    sources: [FEDERAL_RESERVE_SCF, FEDERAL_RESERVE_SCF_MEDIANS],
    themeId: 'wealth_gap',
    themeQuestionId: 'Q3',
  },
  wealthTrend: {
    id: 'wealth-scf-median-trend-nation',
    title: 'Median family net worth since 1989',
    caption:
      'Every Survey of Consumer Finances wave, in 2025 dollars. The gap never closes. Black family wealth loses its 1990s and 2000s gains to the Great Recession, reaches its high in 2022, then falls by about a quarter in 2025 while White family wealth keeps rising. The Fed restates earlier waves at each release, so these are not the dollar figures it printed in 2022. They come from its public data file, which differs slightly from its printed report. It cautions that the 1989 Black sample is small, so read that first pair as rough.',
    geographyLabel: 'United States',
    unit: 'usd',
    yAxisLabel: 'Median net worth (2025 dollars)',
    series: [
      { id: 'black', label: 'Black non-Hispanic families', fill: 'var(--ds-viz-1)' },
      { id: 'white', label: 'White non-Hispanic families', fill: 'var(--ds-viz-2)' },
    ],
    points: [
      { period: '1989', values: { black: 10_850, white: 182_123 } },
      { period: '1992', values: { black: 22_448, white: 158_046 } },
      { period: '1995', values: { black: 23_130, white: 162_669 } },
      { period: '1998', values: { black: 30_929, white: 191_520 } },
      { period: '2001', values: { black: 35_359, white: 225_160 } },
      { period: '2004', values: { black: 35_079, white: 242_408 } },
      { period: '2007', values: { black: 32_887, white: 268_610 } },
      { period: '2010', values: { black: 23_766, white: 193_937 } },
      { period: '2013', values: { black: 18_220, white: 197_661 } },
      { period: '2016', values: { black: 23_149, white: 230_811 } },
      { period: '2019', values: { black: 30_573, white: 239_894 } },
      { period: '2022', values: { black: 48_262, white: 311_143 } },
      { period: '2025', values: { black: 36_420, white: 332_120 } },
    ],
    sources: [FEDERAL_RESERVE_SCF, FEDERAL_RESERVE_SCF_MEDIANS],
    themeId: 'wealth_gap',
    themeQuestionId: 'Q3',
  },
  wealthRatioLongArc: {
    id: 'wealth-dkks-ratio-nation',
    title: 'White-to-Black per-capita wealth ratio, 1860 to 2019',
    caption:
      'Starting near 56 to 1 on the eve of emancipation when most Black Americans were legally enslaved rather than permitted to own property, the White-to-Black per-capita wealth gap narrowed fastest in the half-century after slavery and during World War II, then stalled near 6 to 1 from the 1980s onward. Derenoncourt, Kim, Kuhn and Schularick estimate per-capita wealth back to the Civil War from census counts, state tax records and survey waves rather than an annual series, so the space between benchmark years is not itself measured. Pre-1950 points use the authors’ proxy of "non-Black" wealth for "White" wealth.',
    geographyLabel: 'United States',
    unit: 'ratio',
    yAxisLabel: 'White-to-Black wealth ratio',
    series: [{ id: 'ratio', label: 'White-to-Black wealth ratio', fill: 'var(--ds-viz-1)' }],
    points: [
      { period: '1860', values: { ratio: 56.3 } },
      { period: '1870', values: { ratio: 21.4 } },
      { period: '1880', values: { ratio: 19 } },
      { period: '1890', values: { ratio: 14.9 } },
      { period: '1900', values: { ratio: 11.4 } },
      { period: '1904', values: { ratio: 10.7 } },
      { period: '1912', values: { ratio: 11.3 } },
      { period: '1922', values: { ratio: 10.6 } },
      { period: '1926', values: { ratio: 10.4 } },
      { period: '1930', values: { ratio: 9.1 } },
      { period: '1936', values: { ratio: 8.8 } },
      { period: '1950', values: { ratio: 7.1 } },
      { period: '1953', values: { ratio: 7.6 } },
      { period: '1956', values: { ratio: 6.8 } },
      { period: '1959', values: { ratio: 8.1 } },
      { period: '1962', values: { ratio: 7.6 } },
      { period: '1965', values: { ratio: 6.9 } },
      { period: '1968', values: { ratio: 6.5 } },
      { period: '1971', values: { ratio: 6.1 } },
      { period: '1977', values: { ratio: 6.1 } },
      { period: '1983', values: { ratio: 5.7 } },
      { period: '1989', values: { ratio: 5.5 } },
      { period: '1992', values: { ratio: 5.6 } },
      { period: '1995', values: { ratio: 5.6 } },
      { period: '1998', values: { ratio: 6.2 } },
      { period: '2001', values: { ratio: 5.7 } },
      { period: '2004', values: { ratio: 5.6 } },
      { period: '2007', values: { ratio: 5.5 } },
      { period: '2010', values: { ratio: 6.3 } },
      { period: '2013', values: { ratio: 6.9 } },
      { period: '2016', values: { ratio: 6.9 } },
      { period: '2019', values: { ratio: 6.6 } },
    ],
    sources: [DKKS],
    themeId: 'wealth_gap',
    themeQuestionId: 'Q3',
  },
  imprisonmentComparison: {
    id: 'justice-bjs-imprisonment-nation',
    title: 'Imprisonment rate, Black vs White adults',
    caption:
      'Sentenced prisoners under state or federal jurisdiction per 100,000 adult U.S. residents in each group, as the Bureau of Justice Statistics printed them. At year-end 2023, 1,218 per 100,000 meant about 1 in every 82 Black adults nationwide was serving a sentence of more than one year (about 88% under state authorities and 12% under federal authorities), compared with 1 in 433 White adults (231 per 100,000). Black and White exclude people of Hispanic origin; people held in local jails are counted separately.',
    geographyLabel: 'United States',
    referencePeriod: '2023',
    primary: { label: 'Black adults', value: 1_218, unit: 'per_100k' },
    comparison: { label: 'White adults', value: 231, unit: 'per_100k' },
    ratioLabel: 'Black-to-White rate ratio',
    ratioValue: 5.3,
    sources: [BJS_PRISONERS_TABLE_6, BJS_NPS],
    themeId: 'drug_policy_state',
    themeQuestionId: 'Q6',
  },
  cookHomeownership: {
    id: 'housing-nhgis-homeownership-cook',
    title: 'Homeownership by householder race, Cook County',
    caption:
      'Across the second-largest county Black population in the country, Black homeownership in Cook County trailed White homeownership by roughly 25 to 27 percentage points from 1990 through 2020-2024. Decennial Census county tenure tables (1990-2010) divide owner-occupied units by occupied units for Black alone and White alone householders; the final bar swaps in the 2020-2024 American Community Survey 5-year estimate, which uses a different survey design and narrows the White figure to non-Hispanic White householders.',
    geographyLabel: 'Cook County, Illinois',
    unit: 'percent',
    yAxisLabel: 'Homeownership rate',
    series: [
      { id: 'black', label: 'Black householder', fill: 'var(--ds-viz-1)' },
      { id: 'white', label: 'White householder', fill: 'var(--ds-viz-2)' },
    ],
    points: [
      { period: '1990', values: { black: 37.1, white: 63.8 } },
      { period: '2000', values: { black: 42, white: 66.7 } },
      { period: '2010', values: { black: 41.2, white: 67.2 } },
      { period: '2020-2024 (ACS)', values: { black: 41.5, white: 67.2 } },
    ],
    sources: [NHGIS, ACS],
    themeId: 'redlining',
    themeQuestionId: 'Q3',
  },
  nationalHomeownershipLongArc: {
    id: 'housing-national-homeownership-nation',
    title: 'Homeownership by householder race, United States, 1900 to 2025',
    caption:
      'Black homeownership more than doubled from 21.7% in 1900 to a 49.1% peak in 2004 before the late-2000s foreclosure wave erased two decades of gains, leaving a 29.6-point racial gap in 2025 (44.7% vs. 74.3%), larger than the 26.0-point gap measured under 1960 Nonwhite/White definitions before the Fair Housing Act. Decennial Census volumes and summary files via IPUMS NHGIS cover 1900 and 1930 to 2000 (1910 and 1920 are omitted where one side lacks a verified national primary table), followed by Census CPS/HVS Annual Table 22 (2003 to 2025). Through 1970, White includes Hispanic householders and 1960 Black (38.4%) is the published Nonwhite rate; from 1980, White excludes Hispanic householders; from 2000 (decennial) and 2003 (CPS/HVS), both groups reflect single-race reporting, and 2025 averages eleven months excluding October.',
    geographyLabel: 'United States',
    unit: 'percent',
    yAxisLabel: 'Homeownership rate',
    series: [
      { id: 'black', label: 'Black householder', fill: 'var(--ds-viz-1)' },
      { id: 'white_nh', label: 'White / White non-Hispanic householder', fill: 'var(--ds-viz-2)' },
    ],
    points: [
      { period: '1900', values: { black: 21.7, white_nh: 49.8 } },
      { period: '1930', values: { black: 23.9, white_nh: 50.2 } },
      { period: '1940', values: { black: 22.8, white_nh: 45.7 } },
      { period: '1950', values: { black: 34.5, white_nh: 57 } },
      { period: '1960', values: { black: 38.4, white_nh: 64.4 } },
      { period: '1970', values: { black: 41.5, white_nh: 65.4 } },
      { period: '1980', values: { black: 44.4, white_nh: 68.5 } },
      { period: '1990', values: { black: 43.4, white_nh: 69.1 } },
      { period: '2000', values: { black: 46.3, white_nh: 72.4 } },
      { period: '2003', values: { black: 48.1, white_nh: 75.4 } },
      { period: '2004', values: { black: 49.1, white_nh: 76 } },
      { period: '2005', values: { black: 48.2, white_nh: 75.8 } },
      { period: '2006', values: { black: 47.9, white_nh: 75.8 } },
      { period: '2007', values: { black: 47.2, white_nh: 75.2 } },
      { period: '2008', values: { black: 47.4, white_nh: 75 } },
      { period: '2009', values: { black: 46.2, white_nh: 74.8 } },
      { period: '2010', values: { black: 45.4, white_nh: 74.4 } },
      { period: '2011', values: { black: 44.9, white_nh: 73.8 } },
      { period: '2012', values: { black: 43.9, white_nh: 73.5 } },
      { period: '2013', values: { black: 43.1, white_nh: 73.3 } },
      { period: '2014', values: { black: 43, white_nh: 72.6 } },
      { period: '2015', values: { black: 42.3, white_nh: 71.9 } },
      { period: '2016', values: { black: 41.6, white_nh: 71.9 } },
      { period: '2017', values: { black: 42.3, white_nh: 72.3 } },
      { period: '2018', values: { black: 42.1, white_nh: 73 } },
      { period: '2019', values: { black: 42.1, white_nh: 73.3 } },
      { period: '2020', values: { black: 45.3, white_nh: 75 } },
      { period: '2021', values: { black: 44.2, white_nh: 74.1 } },
      { period: '2022', values: { black: 45, white_nh: 74.4 } },
      { period: '2023', values: { black: 45.7, white_nh: 74.3 } },
      { period: '2024', values: { black: 45.8, white_nh: 74.2 } },
      { period: '2025', values: { black: 44.7, white_nh: 74.3 } },
    ],
    sources: [CENSUS_HISTORICAL_HOUSING, CENSUS_HVS_TABLE_22],
    themeId: 'redlining',
    themeQuestionId: 'Q3',
  },
  hmdaDenialRates: {
    id: 'credit-hmda-denial-nation',
    title: 'Mortgage denial rate by applicant race, United States',
    caption:
      'Share of home-purchase mortgage applications denied, as the Consumer Financial Protection Bureau printed it from Home Mortgage Disclosure Act data (Table 4A, closed-end first-lien site-built principal-residence loans). In every reported year from 2018 through 2023, lenders denied Black homebuyers at more than twice the White non-Hispanic rate (17.1% vs. 6.8% in 2023), reflecting persistent disparities in mortgage approval outcomes. Denied applications are divided by all applications except those withdrawn or closed as incomplete; rates are not adjusted for income, credit score or loan size.',
    geographyLabel: 'United States',
    unit: 'percent',
    yAxisLabel: 'Denial rate',
    series: [
      { id: 'black', label: 'Black applicants', fill: 'var(--ds-viz-1)' },
      { id: 'white', label: 'White non-Hispanic applicants', fill: 'var(--ds-viz-2)' },
    ],
    points: [
      { period: '2018', values: { black: 17.4, white: 7.9 } },
      { period: '2019', values: { black: 15.9, white: 7 } },
      { period: '2020', values: { black: 18.1, white: 6.9 } },
      { period: '2021', values: { black: 15.3, white: 6.3 } },
      { period: '2022', values: { black: 16.8, white: 6.7 } },
      { period: '2023', values: { black: 17.1, white: 6.8 } },
    ],
    sources: [CFPB_HMDA_2023_TABLE_4A, CFPB_HMDA_2022_REPORT],
    themeId: 'redlining',
    themeQuestionId: 'Q3',
  },
  federalDrugSentences: {
    id: 'justice-ussc-crack-powder-nation',
    title: 'Federal cocaine trafficking sentences, crack vs powder',
    caption:
      'Average sentence in months for federal crack and powder cocaine trafficking, from U.S. Sentencing Commission Quick Facts. Crack (cocaine base) and powder (cocaine hydrochloride) are two forms of the same chemical drug, yet the Anti-Drug Abuse Act of 1986 punished crack 100 times more harshly by weight (5 grams of crack triggered the same 5-year mandatory minimum as 500 grams of powder), and the Fair Sentencing Act of 2010 narrowed that penalty to 18-to-1 (28 grams vs. 500 grams) rather than 1-to-1. Monthly averages look close in this post-2014 window only because the chart begins four years after the 2010 reform and compares ounce-level crack cases against much heavier wholesale powder cases, where an ounce of crack still draws half-kilogram powder prison exposure in a federal crack docket that was 73% Black in FY2025 (and 77% to 83% across FY2016 to FY2024; FY2019 share not transcribed).',
    geographyLabel: 'United States (federal)',
    unit: 'months',
    yAxisLabel: 'Average sentence (months)',
    series: [
      { id: 'crack', label: 'Crack cocaine', fill: 'var(--ds-viz-1)' },
      { id: 'powder', label: 'Powder cocaine', fill: 'var(--ds-viz-2)' },
    ],
    points: [
      { period: 'FY2014', values: { crack: 87, powder: 73 } },
      { period: 'FY2016', values: { crack: 79, powder: 70 } },
      { period: 'FY2017', values: { crack: 80, powder: 72 } },
      { period: 'FY2018', values: { crack: 78, powder: 74 } },
      { period: 'FY2019', values: { crack: 78, powder: 70 } },
      { period: 'FY2020', values: { crack: 74, powder: 66 } },
      { period: 'FY2021', values: { crack: 69, powder: 68 } },
      { period: 'FY2022', values: { crack: 70, powder: 68 } },
      { period: 'FY2023', values: { crack: 60, powder: 68 } },
      { period: 'FY2024', values: { crack: 68, powder: 64 } },
      { period: 'FY2025', values: { crack: 70, powder: 68 } },
    ],
    sources: [USSC],
    themeId: 'drug_policy_state',
    themeQuestionId: 'Q6',
  },
  costBurdenComparison: {
    id: 'housing-chas-cost-burden-cook',
    title: 'Cost-burdened households, Black vs White',
    caption:
      'Nearly half of Black non-Hispanic households in suburban Cook County (44.6%, vs. 31.3% of White non-Hispanic households) paid more than 30% of their income on housing in 2016 to 2020, squeezing what families can save toward homeownership or emergencies (HUD CHAS Table 20 in the Cook County Consolidated Plan; place-specific context rather than a national average).',
    geographyLabel: 'Suburban Cook County, Illinois',
    referencePeriod: '2016 to 2020 ACS',
    primary: { label: 'Black non-Hispanic householders', value: 44.6, unit: 'percent' },
    comparison: { label: 'White non-Hispanic householders', value: 31.3, unit: 'percent' },
    ratioLabel: 'Black minus White burden gap',
    ratioValue: 13.3,
    sources: [HUD_CHAS],
    themeId: 'redlining',
    themeQuestionId: 'Q4',
  },
  maternalMortality: {
    id: 'health-nchs-maternal-mortality-nation',
    title: 'Maternal mortality rate, 2018 to 2024',
    caption:
      'Black non-Hispanic mothers died during pregnancy or within 42 days of pregnancy at roughly 2.5 to 3.5 times the White non-Hispanic rate in every reported year from 2018 through 2024 (44.8 vs. 14.2 deaths per 100,000 live births in 2024, or 3.2x, down from a 2021 peak of 69.9). Single-race non-Hispanic groups from CDC/NCHS National Vital Statistics System Health E-Stats (2024 release, March 2026); NCHS restarted the national series in 2018 after all states adopted the 2003 death-certificate pregnancy checkbox, which raised measured rates relative to earlier decades.',
    geographyLabel: 'United States',
    unit: 'per_100k',
    yAxisLabel: 'Deaths per 100,000 live births',
    series: [
      { id: 'black', label: 'Black', fill: 'var(--ds-viz-1)' },
      { id: 'white_nh', label: 'White', fill: 'var(--ds-viz-2)' },
    ],
    points: [
      { period: '2018', values: { black: 37.3, white_nh: 14.9 } },
      { period: '2019', values: { black: 44.0, white_nh: 17.9 } },
      { period: '2020', values: { black: 55.3, white_nh: 19.1 } },
      { period: '2021', values: { black: 69.9, white_nh: 26.6 } },
      { period: '2022', values: { black: 49.5, white_nh: 19.0 } },
      { period: '2023', values: { black: 50.3, white_nh: 14.5 } },
      { period: '2024', values: { black: 44.8, white_nh: 14.2 } },
    ],
    sources: [NCHS_MATERNAL_MORTALITY],
  },
  blackFarmOperators: {
    id: 'wealth-usda-black-farm-operators-nation',
    title: 'Black farm operators and producers, 1900 to 2022',
    caption:
      'From 1900 to 1997, USDA Census of Agriculture counts principal Black farm operators (one per farm, including both owners and tenants; in 1920, about three-quarters of the 925,708 operators were tenants and sharecroppers rather than landowners). Total U.S. farms also declined roughly 70% after 1920 (6.45 million to 1.91 million in 1997), while the Black share of U.S. farms fell from 14.4% to 1.0%. A 1974 farm definition change lowered small-farm counts from 1978 onward. From 2002 onward, USDA expanded counts to multiple operators/producers per farm; 2022 shows 41,807 Black-alone producers (1.2% of U.S. producers; 46,738 alone or in combination, 1.4%, operating 32,653 alone-or-in-combination farms or 1.7% of U.S. farms).',
    geographyLabel: 'United States',
    unit: 'count',
    yAxisLabel: 'Operators or producers',
    series: [
      {
        id: 'black',
        label: 'Black operators / producers',
        fill: 'var(--ds-viz-1)',
        tone: 'hi',
      },
    ],
    points: [
      { period: '1900', values: { black: 746_717 } },
      { period: '1910', values: { black: 893_370 } },
      { period: '1920', values: { black: 925_708 } },
      { period: '1930', values: { black: 882_850 } },
      { period: '1940', values: { black: 681_790 } },
      { period: '1950', values: { black: 559_980 } },
      { period: '1959', values: { black: 272_541 } },
      { period: '1969', values: { black: 87_393 } },
      { period: '1978', values: { black: 37_351 } },
      { period: '1982', values: { black: 33_250 } },
      { period: '1997', values: { black: 18_451 } },
      { period: '2002', values: { black: 37_791 } },
      { period: '2007', values: { black: 41_024 } },
      { period: '2012', values: { black: 44_629 } },
      { period: '2017', values: { black: 45_508 } },
      { period: '2022', values: { black: 41_807 } },
    ],
    sources: [USDA_CENSUS_AGRICULTURE],
    themeId: 'wealth_gap',
  },
  highSchoolCompletion: {
    id: 'education-nces-high-school-nation',
    title: 'High school completion (ages 25+), 1940 to 2023',
    caption:
      'Shut out of funded public high schools across much of the Jim Crow South in 1940, Black adults age 25 and over climbed from 7.7% high school completion to 91.3% by 2023, shrinking an 18.4-point gap with White adults down to 4.2 points once legal exclusion fell (NCES Digest Table 104.10 from Census Decennial and CPS data). Through 2002, Black and White categories include persons of Hispanic origin; from 2003 onward, categories exclude Hispanic origin.',
    geographyLabel: 'United States',
    unit: 'percent',
    yAxisLabel: 'Percent of adults 25+',
    series: [
      { id: 'black', label: 'Black', fill: 'var(--ds-viz-1)' },
      { id: 'white', label: 'White', fill: 'var(--ds-viz-2)' },
    ],
    points: [
      { period: '1940', values: { black: 7.7, white: 26.1 } },
      { period: '1950', values: { black: 13.7, white: 36.4 } },
      { period: '1960', values: { black: 21.7, white: 43.2 } },
      { period: '1970', values: { black: 36.1, white: 57.4 } },
      { period: '1975', values: { black: 42.6, white: 65.8 } },
      { period: '1980', values: { black: 51.4, white: 71.9 } },
      { period: '1985', values: { black: 59.9, white: 77.5 } },
      { period: '1986', values: { black: 62.5, white: 78.2 } },
      { period: '1987', values: { black: 63.6, white: 79.0 } },
      { period: '1988', values: { black: 63.5, white: 79.8 } },
      { period: '1989', values: { black: 64.7, white: 80.7 } },
      { period: '1990', values: { black: 66.2, white: 81.4 } },
      { period: '1991', values: { black: 66.8, white: 82.4 } },
      { period: '1992', values: { black: 67.7, white: 83.4 } },
      { period: '1993', values: { black: 70.5, white: 84.1 } },
      { period: '1994', values: { black: 73.0, white: 84.9 } },
      { period: '1995', values: { black: 73.8, white: 85.9 } },
      { period: '1996', values: { black: 74.6, white: 86.0 } },
      { period: '1997', values: { black: 75.3, white: 86.3 } },
      { period: '1998', values: { black: 76.4, white: 87.1 } },
      { period: '1999', values: { black: 77.4, white: 87.7 } },
      { period: '2000', values: { black: 78.9, white: 88.4 } },
      { period: '2001', values: { black: 79.5, white: 88.7 } },
      { period: '2002', values: { black: 79.2, white: 88.7 } },
      { period: '2003', values: { black: 80.3, white: 89.4 } },
      { period: '2004', values: { black: 81.1, white: 90.0 } },
      { period: '2005', values: { black: 81.4, white: 90.1 } },
      { period: '2006', values: { black: 81.2, white: 90.5 } },
      { period: '2007', values: { black: 82.8, white: 90.6 } },
      { period: '2008', values: { black: 83.3, white: 91.5 } },
      { period: '2009', values: { black: 84.2, white: 91.6 } },
      { period: '2010', values: { black: 84.6, white: 92.1 } },
      { period: '2011', values: { black: 84.8, white: 92.4 } },
      { period: '2012', values: { black: 85.7, white: 92.5 } },
      { period: '2013', values: { black: 85.9, white: 92.9 } },
      { period: '2014', values: { black: 86.7, white: 93.1 } },
      { period: '2015', values: { black: 87.7, white: 93.3 } },
      { period: '2016', values: { black: 87.7, white: 93.8 } },
      { period: '2017', values: { black: 88.1, white: 94.1 } },
      { period: '2018', values: { black: 88.6, white: 94.3 } },
      { period: '2019', values: { black: 88.8, white: 94.6 } },
      { period: '2020', values: { black: 90.0, white: 95.1 } },
      { period: '2021', values: { black: 90.8, white: 95.1 } },
      { period: '2022', values: { black: 90.5, white: 95.2 } },
      { period: '2023', values: { black: 91.3, white: 95.5 } },
    ],
    sources: [NCES_DIGEST_104_10],
  },
  bachelorsAttainment: {
    id: 'education-nces-bachelors-nation',
    title: "Bachelor's degree or higher (ages 25+), 1940 to 2023",
    caption:
      'Four-year college attainment among Black adults age 25 and over rose more than twentyfold from 1.3% in 1940 to 29.0% in 2023 across HBCU expansion, Title VI enforcement and federal aid, though a 13.3-point gap with White adults (42.3%) persists (NCES Digest Table 104.10). Prior to 1992, Census recorded 4 or more years of college rather than degree attainment; from 2003 onward, Black and White categories exclude Hispanic origin.',
    geographyLabel: 'United States',
    unit: 'percent',
    yAxisLabel: 'Percent of adults 25+',
    series: [
      { id: 'black', label: 'Black', fill: 'var(--ds-viz-1)' },
      { id: 'white', label: 'White', fill: 'var(--ds-viz-2)' },
    ],
    points: [
      { period: '1940', values: { black: 1.3, white: 4.9 } },
      { period: '1950', values: { black: 2.2, white: 6.6 } },
      { period: '1960', values: { black: 3.5, white: 8.1 } },
      { period: '1970', values: { black: 6.1, white: 11.6 } },
      { period: '1975', values: { black: 6.4, white: 14.9 } },
      { period: '1980', values: { black: 7.9, white: 18.4 } },
      { period: '1985', values: { black: 11.1, white: 20.8 } },
      { period: '1986', values: { black: 10.9, white: 20.9 } },
      { period: '1987', values: { black: 10.8, white: 21.4 } },
      { period: '1988', values: { black: 11.2, white: 21.8 } },
      { period: '1989', values: { black: 11.7, white: 22.8 } },
      { period: '1990', values: { black: 11.3, white: 23.1 } },
      { period: '1991', values: { black: 11.5, white: 23.3 } },
      { period: '1992', values: { black: 11.9, white: 23.2 } },
      { period: '1993', values: { black: 12.2, white: 23.8 } },
      { period: '1994', values: { black: 12.9, white: 24.3 } },
      { period: '1995', values: { black: 13.3, white: 25.4 } },
      { period: '1996', values: { black: 13.8, white: 25.9 } },
      { period: '1997', values: { black: 13.3, white: 26.2 } },
      { period: '1998', values: { black: 14.8, white: 26.6 } },
      { period: '1999', values: { black: 15.5, white: 27.7 } },
      { period: '2000', values: { black: 16.6, white: 28.1 } },
      { period: '2001', values: { black: 16.1, white: 28.6 } },
      { period: '2002', values: { black: 17.2, white: 29.4 } },
      { period: '2003', values: { black: 17.4, white: 30.0 } },
      { period: '2004', values: { black: 17.7, white: 30.6 } },
      { period: '2005', values: { black: 17.6, white: 30.6 } },
      { period: '2006', values: { black: 18.6, white: 31.0 } },
      { period: '2007', values: { black: 18.7, white: 31.8 } },
      { period: '2008', values: { black: 19.7, white: 32.6 } },
      { period: '2009', values: { black: 19.4, white: 32.9 } },
      { period: '2010', values: { black: 20.0, white: 33.2 } },
      { period: '2011', values: { black: 20.2, white: 34.0 } },
      { period: '2012', values: { black: 21.4, white: 34.5 } },
      { period: '2013', values: { black: 22.0, white: 35.2 } },
      { period: '2014', values: { black: 22.8, white: 35.6 } },
      { period: '2015', values: { black: 22.9, white: 36.2 } },
      { period: '2016', values: { black: 23.5, white: 37.3 } },
      { period: '2017', values: { black: 24.3, white: 38.1 } },
      { period: '2018', values: { black: 25.6, white: 38.8 } },
      { period: '2019', values: { black: 26.3, white: 40.1 } },
      { period: '2020', values: { black: 27.9, white: 41.3 } },
      { period: '2021', values: { black: 28.3, white: 41.9 } },
      { period: '2022', values: { black: 27.9, white: 41.8 } },
      { period: '2023', values: { black: 29.0, white: 42.3 } },
    ],
    sources: [NCES_DIGEST_104_10],
  },
  blackMembersOfCongress: {
    id: 'vote-house-black-members-congress-nation',
    title: 'Black Members of Congress by Congress, 1869 to 2025',
    caption:
      'Reconstruction voters sent Black lawmakers to Congress by 1870 (peaking at 8 in 1875) before Southern disfranchisement constitutions forced a 28-year zero-seat drought across the 57th through 70th Congresses (1901 to 1929), followed by recovery through Great Migration urban districts and the 1965 Voting Rights Act to 71 members in 2025. Plotted by two-year Congress start year (41st through 119th) from the U.S. House Office of the Historian; counts include non-voting delegates and partial-term service, and also show zero members in the 50th Congress (1887 to 1889).',
    geographyLabel: 'United States',
    unit: 'count',
    yAxisLabel: 'Members serving',
    series: [
      { id: 'total', label: 'Black Members of Congress', fill: 'var(--ds-viz-1)', tone: 'hi' },
    ],
    points: [
      { period: '1869', values: { total: 3 } },
      { period: '1871', values: { total: 5 } },
      { period: '1873', values: { total: 7 } },
      { period: '1875', values: { total: 8 } },
      { period: '1877', values: { total: 4 } },
      { period: '1879', values: { total: 1 } },
      { period: '1881', values: { total: 2 } },
      { period: '1883', values: { total: 2 } },
      { period: '1885', values: { total: 2 } },
      { period: '1887', values: { total: 0 } },
      { period: '1889', values: { total: 3 } },
      { period: '1891', values: { total: 1 } },
      { period: '1893', values: { total: 1 } },
      { period: '1895', values: { total: 1 } },
      { period: '1897', values: { total: 1 } },
      { period: '1899', values: { total: 1 } },
      { period: '1901', values: { total: 0 } },
      { period: '1903', values: { total: 0 } },
      { period: '1905', values: { total: 0 } },
      { period: '1907', values: { total: 0 } },
      { period: '1909', values: { total: 0 } },
      { period: '1911', values: { total: 0 } },
      { period: '1913', values: { total: 0 } },
      { period: '1915', values: { total: 0 } },
      { period: '1917', values: { total: 0 } },
      { period: '1919', values: { total: 0 } },
      { period: '1921', values: { total: 0 } },
      { period: '1923', values: { total: 0 } },
      { period: '1925', values: { total: 0 } },
      { period: '1927', values: { total: 0 } },
      { period: '1929', values: { total: 1 } },
      { period: '1931', values: { total: 1 } },
      { period: '1933', values: { total: 1 } },
      { period: '1935', values: { total: 1 } },
      { period: '1937', values: { total: 1 } },
      { period: '1939', values: { total: 1 } },
      { period: '1941', values: { total: 1 } },
      { period: '1943', values: { total: 1 } },
      { period: '1945', values: { total: 2 } },
      { period: '1947', values: { total: 2 } },
      { period: '1949', values: { total: 2 } },
      { period: '1951', values: { total: 2 } },
      { period: '1953', values: { total: 2 } },
      { period: '1955', values: { total: 3 } },
      { period: '1957', values: { total: 4 } },
      { period: '1959', values: { total: 4 } },
      { period: '1961', values: { total: 4 } },
      { period: '1963', values: { total: 5 } },
      { period: '1965', values: { total: 6 } },
      { period: '1967', values: { total: 6 } },
      { period: '1969', values: { total: 11 } },
      { period: '1971', values: { total: 14 } },
      { period: '1973', values: { total: 17 } },
      { period: '1975', values: { total: 18 } },
      { period: '1977', values: { total: 18 } },
      { period: '1979', values: { total: 18 } },
      { period: '1981', values: { total: 19 } },
      { period: '1983', values: { total: 22 } },
      { period: '1985', values: { total: 21 } },
      { period: '1987', values: { total: 23 } },
      { period: '1989', values: { total: 25 } },
      { period: '1991', values: { total: 28 } },
      { period: '1993', values: { total: 41 } },
      { period: '1995', values: { total: 44 } },
      { period: '1997', values: { total: 42 } },
      { period: '1999', values: { total: 39 } },
      { period: '2001', values: { total: 39 } },
      { period: '2003', values: { total: 40 } },
      { period: '2005', values: { total: 43 } },
      { period: '2007', values: { total: 47 } },
      { period: '2009', values: { total: 42 } },
      { period: '2011', values: { total: 45 } },
      { period: '2013', values: { total: 47 } },
      { period: '2015', values: { total: 49 } },
      { period: '2017', values: { total: 53 } },
      { period: '2019', values: { total: 60 } },
      { period: '2021', values: { total: 67 } },
      { period: '2023', values: { total: 68 } },
      { period: '2025', values: { total: 71 } },
    ],
    sources: [HOUSE_HISTORIAN_BAIC],
  },
};

function sourceFromObservation(row: DataPageObservationRow): DataPageSourceRef {
  return { label: row.source, url: row.sourceUrl };
}

function mergeSources(
  base: readonly DataPageSourceRef[],
  extra: readonly DataPageSourceRef[],
): readonly DataPageSourceRef[] {
  const seen = new Set<string>();
  const out: DataPageSourceRef[] = [];
  for (const ref of [...base, ...extra]) {
    const key = ref.url.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(ref);
  }
  return out;
}

/**
 * Latest reference period present in BOTH metrics of a race pair. Warehouse rows
 * arrive in arbitrary period order; taking the first match silently rendered the
 * oldest survey wave (e.g. SCF 1989) as the "at a glance" number.
 */
function latestPairedObservations(
  rows: readonly DataPageObservationRow[],
  primaryMetricId: string,
  comparisonMetricId: string,
  jurisdictionId: string,
  pinnedPeriod?: string,
): { primary: DataPageObservationRow; comparison: DataPageObservationRow } | undefined {
  const primaryRows = observationsByMetric(rows, primaryMetricId, jurisdictionId);
  const comparisonRows = observationsByMetric(rows, comparisonMetricId, jurisdictionId);
  for (let index = primaryRows.length - 1; index >= 0; index -= 1) {
    const candidate = primaryRows[index];
    if (candidate === undefined) continue;
    if (pinnedPeriod !== undefined && candidate.referencePeriod !== pinnedPeriod) continue;
    const match = comparisonRows.find((row) => row.referencePeriod === candidate.referencePeriod);
    if (match) {
      return { primary: candidate, comparison: match };
    }
  }
  return undefined;
}

function observationsByMetric(
  rows: readonly DataPageObservationRow[],
  metricId: string,
  jurisdictionId?: string,
): readonly DataPageObservationRow[] {
  return rows
    .filter(
      (row) =>
        row.metricId === metricId &&
        (jurisdictionId === undefined || row.jurisdictionId === jurisdictionId),
    )
    .sort((a, b) => a.referencePeriod.localeCompare(b.referencePeriod));
}

const NATION = 'nation:US';
const VIZ = ['var(--ds-viz-1)', 'var(--ds-viz-2)', 'var(--ds-viz-2)'] as const;

type LineDef = { readonly id: string; readonly label: string; readonly metricId: string };

/**
 * One chart-ready series from national warehouse rows, one line per metric. A line with no rows is
 * left out, and with fewer than two lines (one, for a single-line spec) there is no figure. A
 * period one line lacks stays absent from that line's values, never zero. `fillYears` adds an empty
 * point for every year between the first and last published, so the chart can say where the
 * source printed nothing.
 */
function buildNationalSeries(
  rows: readonly DataPageObservationRow[],
  spec: {
    readonly id: string;
    readonly title: string;
    readonly caption: string;
    readonly geographyLabel: string;
    readonly unit: DataPageValueUnit;
    readonly yAxisLabel: string;
    readonly defs: readonly LineDef[];
    readonly sources?: readonly DataPageSourceRef[];
    readonly fillYears?: boolean;
    readonly themeId?: ThemeImpactThemeId;
    readonly themeQuestionId?: string;
  },
): DataPageGroupedBarSeries | undefined {
  const lines = spec.defs.map((def, index) => ({
    def,
    index,
    rows: observationsByMetric(rows, def.metricId, NATION),
  }));
  const present = lines.filter((line) => line.rows.length > 0);
  if (present.length < Math.min(2, spec.defs.length)) return undefined;
  let periods = [
    ...new Set(present.flatMap((line) => line.rows.map((row) => row.referencePeriod))),
  ].sort();
  if (spec.fillYears && periods.every((period) => /^\d{4}$/.test(period))) {
    const first = Number(periods[0]);
    const last = Number(periods.at(-1));
    periods = Array.from({ length: last - first + 1 }, (_, at) => String(first + at));
  }
  return {
    id: spec.id,
    title: spec.title,
    caption: spec.caption,
    geographyLabel: spec.geographyLabel,
    unit: spec.unit,
    yAxisLabel: spec.yAxisLabel,
    series: present.map((line) => ({
      id: line.def.id,
      label: line.def.label,
      fill: VIZ[line.index] ?? VIZ[1],
    })),
    points: periods.map((period) => ({
      period,
      values: Object.fromEntries(
        present.flatMap((line) => {
          const row = line.rows.find((entry) => entry.referencePeriod === period);
          return row ? [[line.def.id, row.estimate]] : [];
        }),
      ),
    })),
    sources: mergeSources(
      spec.sources ?? [],
      present.flatMap((line) => line.rows).map(sourceFromObservation),
    ),
    ...(spec.themeId ? { themeId: spec.themeId } : {}),
    ...(spec.themeQuestionId ? { themeQuestionId: spec.themeQuestionId } : {}),
  };
}

/** The ten Southern states of the Commission's 1968 registration table, by FIPS code. */
const USCCR_STATES: readonly (readonly [string, string])[] = [
  ['01', 'Alabama'],
  ['05', 'Arkansas'],
  ['12', 'Florida'],
  ['13', 'Georgia'],
  ['22', 'Louisiana'],
  ['28', 'Mississippi'],
  ['37', 'North Carolina'],
  ['45', 'South Carolina'],
  ['47', 'Tennessee'],
  ['51', 'Virginia'],
];

export const WAREHOUSE_SERIES_CAPTIONS = {
  imprisonmentRatesTrend:
    'Sentenced prisoners under state or federal jurisdiction per 100,000 adult U.S. residents in each group, as the Bureau of Justice Statistics printed them. Adult Black imprisonment fell by a third from 2013 to 2023 (1,818 to 1,218 per 100,000), yet stayed 5.3 times the White adult rate (231 per 100,000), leaving about 1 in every 82 Black adults under state or federal prison jurisdiction at year-end 2023 (about 88% under state authorities). Black and White exclude people of Hispanic origin; Hispanic may be of any race; people held in local jails are counted separately.',
  jailRatesTrend:
    'Local county and city jails hold people awaiting trial as well as short-term sentences, and detained Black residents at roughly 3 to 4 times the White rate across 2015 to 2024. People held in local jails at midyear per 100,000 U.S. residents of all ages in each group, as the Bureau of Justice Statistics printed them (Black and White exclude Hispanic origin). Most years are survey estimates; jails are counted apart from prisons on an all-ages base so rates do not add to adult prison rates, and 2014 is omitted because two BJS editions print it differently.',
  prisonAdmissionsShare:
    'Across six decades spanning the Great Migration and post-1970 sentencing shifts, the Black share of annual admissions to state and federal prisons more than doubled from about one-fifth in 1926 to over two-fifths by 1986, roughly three to four times the Black share of the U.S. population. From Table 2 of the Bureau of Justice Statistics historical report (annual new court commitments where available, not total prison stock; 1980 to 1982 use a broader admissions count, 1970 groups Black with other races, and years without race figures stay empty).',
  lifeExpectancy:
    'Sanitation, antibiotics, hospital desegregation and reduced infant deaths lifted Black life expectancy by more than 40 years after 1900 and cut a 14.6-year survival gap with White newborns down to roughly 4 to 6 years, though COVID-19 sharply widened the gap again in 2020 and 2021. Years a newborn would live at the death rates of that year from the National Center for Health Statistics; before 1970 the Black line tracks all nonwhite residents, from 2018 both lines are single-race non-Hispanic, pre-1929 figures cover death-registration states only, and space between decennial points before 2015 is not measured.',
  infantMortality:
    'Even as infant deaths plunged more than 90% over the past century, Black babies died before their first birthday at roughly twice the White rate from the late twentieth century through 2024. Deaths before age one per 1,000 live births from the National Center for Health Statistics; before 1933 figures cover birth-registration states only, race shifts from child to mother in 1980, both groups include Hispanic origin, and from 2017 each group counts single-race mothers.',
  unemploymentRates:
    'Across every recession and expansion since monthly Black tracking began in 1972, Black workers faced roughly twice the unemployment rate of White workers, rising first in downturns and recovering last. Annual average unemployment rate, age 16 and over, from the Bureau of Labor Statistics Current Population Survey; both Black and White series include Hispanic origin, and the 2025 average covers eleven months because the October survey was omitted during the federal shutdown.',
  povertyRates:
    "More than half of Black Americans (55.1%) lived below the official poverty line in 1959 before falling below 20% in the 2020s alongside post-1964 labor-market openings and federal antipoverty programs, though Black poverty remains more than double the White non-Hispanic rate. From the Census Bureau’s historical poverty tables; Census did not publish Black poverty rates for 1960 to 1965 (left hatched as not published), White non-Hispanic begins in 1973, and the Black column shifts to 'Black alone' in 2002.",
  medianHouseholdIncome:
    "Real Black median household income grew substantially since 1967, yet moved only from roughly 57 cents to a little over 60 cents per dollar of White non-Hispanic household income across half a century. Median household income in 2025 dollars from Census Bureau historical income table H-5; White non-Hispanic is published from 1972, and the Black column shifts from 'Black' to 'Black alone' in 2002.",
  presidentialTurnout:
    'Black citizen turnout closed most of the presidential voting gap after 1980 and surpassed White non-Hispanic turnout nationwide in 2012 before widening again across the 2016 to 2024 cycles. Self-reported share of voting-age citizens voting in each presidential election from Census CPS Table A-1 (and Table 4b for 2024); citizen race columns start in 1980, citizenship wording changed in 1996, and race categories changed in 2003.',
  southernRegistration:
    "After literacy tests, poll taxes and violent intimidation held Black voter registration in states like Mississippi near 6.7%, federal examiners and poll-tax bars under the 1965 Voting Rights Act lifted nonwhite registration across the Deep South within two years. Percent of the voting-age nonwhite population registered, as the U.S. Commission on Civil Rights reported it in 1968. The 'before' figures date from 1962 to 1964 and the 'after' figures from 1966 to 1967, depending on the state; several 'after' figures are Voter Education Project estimates, and the report calls all of them estimates of uneven accuracy. Mississippi's 'after' figure assigns registrants of unknown race by formula; unadjusted, the report gives 41.1 percent. The table also lists Texas, which was not covered by Section 5 of the 1965 Act until 1975 and is left out here.",
} as const;

/** Overlay live warehouse observations onto the fixture bundle when present. */
export function mergeDataPageIndicatorBundle(
  base: DataPageIndicatorBundle,
  rows: readonly DataPageObservationRow[],
): DataPageIndicatorBundle {
  if (rows.length === 0) {
    return base;
  }

  let wealth = base.wealthComparison;
  const scfPair = latestPairedObservations(
    rows,
    'scf-median-wealth-black-nation',
    'scf-median-wealth-white-nation',
    'nation:US',
  );
  if (scfPair) {
    const ratioValue =
      scfPair.primary.estimate > 0
        ? Math.round((scfPair.comparison.estimate / scfPair.primary.estimate) * 10) / 10
        : undefined;
    wealth = {
      ...wealth,
      referencePeriod: scfPair.primary.referencePeriod,
      primary: { ...wealth.primary, value: scfPair.primary.estimate },
      comparison: { ...wealth.comparison, value: scfPair.comparison.estimate },
      ...(ratioValue !== undefined ? { ratioValue } : {}),
      sources: mergeSources(wealth.sources, [
        sourceFromObservation(scfPair.primary),
        sourceFromObservation(scfPair.comparison),
      ]),
    };
  }

  let wealthTrend = base.wealthTrend;
  if (wealthTrend) {
    const scfBlackAll = observationsByMetric(rows, 'scf-median-wealth-black-nation', 'nation:US');
    const scfWhiteAll = observationsByMetric(rows, 'scf-median-wealth-white-nation', 'nation:US');
    if (scfBlackAll.length > 0 && scfWhiteAll.length > 0) {
      const whiteByPeriod = new Map(scfWhiteAll.map((row) => [row.referencePeriod, row]));
      const points = scfBlackAll
        .filter((row) => whiteByPeriod.has(row.referencePeriod))
        .map((row) => ({
          period: row.referencePeriod,
          values: {
            black: row.estimate,
            white: whiteByPeriod.get(row.referencePeriod)?.estimate ?? 0,
          },
        }));
      if (points.length > 0) {
        wealthTrend = {
          ...wealthTrend,
          points,
          sources: mergeSources(
            wealthTrend.sources,
            [...scfBlackAll, ...scfWhiteAll].map(sourceFromObservation),
          ),
        };
      }
    }
  }

  let wealthRatioLongArc = base.wealthRatioLongArc;
  if (wealthRatioLongArc) {
    const dkksRatioRows = observationsByMetric(
      rows,
      'dkks-wealth-ratio-white-black-nation',
      'nation:US',
    );
    if (dkksRatioRows.length > 0) {
      wealthRatioLongArc = {
        ...wealthRatioLongArc,
        points: dkksRatioRows.map((row) => ({
          period: row.referencePeriod,
          values: { ratio: row.estimate },
        })),
        sources: mergeSources(wealthRatioLongArc.sources, dkksRatioRows.map(sourceFromObservation)),
      };
    }
  }

  // BJS 2010 to 2012 rows come from a different table on an all-ages population base; drawn
  // beside 2013 to 2023 (per 100,000 adults) they would show a false jump, so only 2013 on is used.
  const bjsRows = rows.filter(
    (row) =>
      !row.metricId.startsWith('bjs-imprisonment-rate-') || Number(row.referencePeriod) >= 2013,
  );

  let imprisonment = base.imprisonmentComparison;
  const bjsPair = latestPairedObservations(
    bjsRows,
    'bjs-imprisonment-rate-black-nation',
    'bjs-imprisonment-rate-white-nation',
    NATION,
  );
  if (bjsPair) {
    const ratioValue =
      bjsPair.comparison.estimate > 0
        ? Math.round((bjsPair.primary.estimate / bjsPair.comparison.estimate) * 10) / 10
        : undefined;
    imprisonment = {
      ...imprisonment,
      referencePeriod: bjsPair.primary.referencePeriod,
      primary: { ...imprisonment.primary, value: bjsPair.primary.estimate },
      comparison: { ...imprisonment.comparison, value: bjsPair.comparison.estimate },
      ...(ratioValue !== undefined ? { ratioValue } : {}),
      sources: mergeSources(imprisonment.sources, [
        sourceFromObservation(bjsPair.primary),
        sourceFromObservation(bjsPair.comparison),
      ]),
    };
  }

  let cookHomeownership = base.cookHomeownership;
  const blackHo = observationsByMetric(
    rows,
    'nhgis-homeownership-rate-black-county',
    'county:17031',
  );
  const whiteHo = observationsByMetric(
    rows,
    'nhgis-homeownership-rate-white-county',
    'county:17031',
  );
  // The decennial NHGIS series ends in 2010. Its ACS successor is a different survey design
  // and, for the White comparison, a Non-Hispanic definition, so the point is tagged "(ACS)"
  // and appended rather than blended into the decennial trend.
  const blackHoAcs = observationsByMetric(
    rows,
    'acs-homeownership-rate-black-county',
    'county:17031',
  );
  const whiteHoAcs = observationsByMetric(
    rows,
    'acs-homeownership-rate-white_nh-county',
    'county:17031',
  );
  if (blackHo.length > 0 && whiteHo.length > 0) {
    const whiteByPeriod = new Map(whiteHo.map((row) => [row.referencePeriod, row]));
    const blackByPeriod = new Map(blackHo.map((row) => [row.referencePeriod, row]));
    const periods = [...blackByPeriod.keys()].filter((period) => whiteByPeriod.has(period)).sort();
    const decennialPoints = periods.map((period) => ({
      period,
      values: {
        black: blackByPeriod.get(period)!.estimate,
        white: whiteByPeriod.get(period)!.estimate,
      },
    }));
    const latestBlackAcs = blackHoAcs.at(-1);
    const latestWhiteAcs = whiteHoAcs.at(-1);
    const acsPoint =
      latestBlackAcs &&
      latestWhiteAcs &&
      latestBlackAcs.referencePeriod === latestWhiteAcs.referencePeriod
        ? [
            {
              period: `${latestBlackAcs.referencePeriod} (ACS)`,
              values: { black: latestBlackAcs.estimate, white: latestWhiteAcs.estimate },
            },
          ]
        : [];
    cookHomeownership = {
      ...cookHomeownership,
      points: [...decennialPoints, ...acsPoint],
      sources: mergeSources(
        cookHomeownership.sources,
        [
          ...blackHo,
          ...whiteHo,
          ...(acsPoint.length > 0 ? [latestBlackAcs!, latestWhiteAcs!] : []),
        ].map(sourceFromObservation),
      ),
    };
  }

  let nationalHomeownershipLongArc = base.nationalHomeownershipLongArc;
  if (nationalHomeownershipLongArc) {
    const decBlack = observationsByMetric(
      rows,
      'census-decennial-homeownership-black-nation',
      'nation:US',
    );
    const decWhiteNh = observationsByMetric(
      rows,
      'census-decennial-homeownership-white_nh-nation',
      'nation:US',
    );
    const hvsBlackNation = observationsByMetric(
      rows,
      'hvs-homeownership-rate-black-nation',
      'nation:US',
    );
    const hvsWhiteNhNation = observationsByMetric(
      rows,
      'hvs-homeownership-rate-white_nh-nation',
      'nation:US',
    );
    const decPeriods = [...new Set(decBlack.map((row) => row.referencePeriod))]
      .filter(
        (period) =>
          period !== '1910' &&
          period !== '1920' &&
          decWhiteNh.some((row) => row.referencePeriod === period),
      )
      .sort();
    const decPoints = decPeriods.map((period) => ({
      period,
      values: {
        black: decBlack.find((row) => row.referencePeriod === period)!.estimate,
        white_nh: decWhiteNh.find((row) => row.referencePeriod === period)!.estimate,
      },
    }));
    const hvsPeriods = [...new Set(hvsBlackNation.map((row) => row.referencePeriod))]
      .filter((period) => hvsWhiteNhNation.some((row) => row.referencePeriod === period))
      .sort();
    const hvsPoints = hvsPeriods.map((period) => ({
      period,
      values: {
        black: hvsBlackNation.find((row) => row.referencePeriod === period)!.estimate,
        white_nh: hvsWhiteNhNation.find((row) => row.referencePeriod === period)!.estimate,
      },
    }));
    // Require the verified CPS/HVS Table 22 rows before overriding the fixture spine so legacy
    // pre-audit decennial/synthetic ACS rows in Postgres cannot overwrite verified Table 22 data.
    const points = hvsPoints.length > 0 ? [...decPoints, ...hvsPoints] : [];
    if (points.length > 0) {
      nationalHomeownershipLongArc = {
        ...nationalHomeownershipLongArc,
        points,
        sources: mergeSources(
          nationalHomeownershipLongArc.sources,
          [...decBlack, ...decWhiteNh, ...hvsBlackNation, ...hvsWhiteNhNation].map(
            sourceFromObservation,
          ),
        ),
      };
    }
  }

  let hmdaDenialRates = base.hmdaDenialRates;
  // National CFPB Table 4A series; keep the national fixture rather than falling back to Cook County.
  const hmdaNation = buildNationalSeries(rows, {
    id: 'credit-hmda-denial-nation',
    title: 'Mortgage denial rate by applicant race, United States',
    caption:
      'Share of home-purchase mortgage applications denied, as the Consumer Financial Protection Bureau printed it from Home Mortgage Disclosure Act data (Table 4A, closed-end first-lien site-built principal-residence loans). In every reported year from 2018 through 2023, lenders denied Black homebuyers at more than twice the White non-Hispanic rate (17.1% vs. 6.8% in 2023), reflecting persistent disparities in mortgage approval outcomes. Denied applications are divided by all applications except those withdrawn or closed as incomplete; rates are not adjusted for income, credit score or loan size.',
    geographyLabel: 'United States',
    unit: 'percent',
    yAxisLabel: 'Denial rate',
    defs: [
      { id: 'black', label: 'Black applicants', metricId: 'cfpb-hmda-denial-rate-black-nation' },
      {
        id: 'white',
        label: 'White non-Hispanic applicants',
        metricId: 'cfpb-hmda-denial-rate-white-nh-nation',
      },
    ],
  });
  if (hmdaNation) {
    hmdaDenialRates = {
      ...hmdaDenialRates,
      ...hmdaNation,
      // The label is the series' own; the link is the row's, never invented here.
      sources: [
        {
          label: CFPB_HMDA_2023_TABLE_4A.label,
          url: hmdaNation.sources[0]?.url ?? CFPB_HMDA_2023_TABLE_4A.url,
        },
        // The edition before states the 2022 rates in its text (16.8 and 6.7 percent).
        CFPB_HMDA_2022_REPORT,
      ].filter((source) => source.url !== ''),
    };
  }

  let federalDrugSentences = base.federalDrugSentences;
  const crackSentences = observationsByMetric(
    rows,
    'ussc-average-sentence-months-crack-nation',
    'nation:US',
  );
  const powderSentences = observationsByMetric(
    rows,
    'ussc-average-sentence-months-powder-nation',
    'nation:US',
  );
  if (crackSentences.length > 0 && powderSentences.length > 0) {
    const crackPeriods = new Set(crackSentences.map((row) => row.referencePeriod));
    const sharedPeriods = powderSentences
      .map((row) => row.referencePeriod)
      .filter((period) => crackPeriods.has(period))
      .sort();
    if (sharedPeriods.length > 0) {
      federalDrugSentences = {
        ...federalDrugSentences,
        points: sharedPeriods.map((period) => ({
          period: period.startsWith('FY') ? period : `FY${period}`,
          values: {
            crack: crackSentences.find((row) => row.referencePeriod === period)?.estimate ?? 0,
            powder: powderSentences.find((row) => row.referencePeriod === period)?.estimate ?? 0,
          },
        })),
        sources: mergeSources(
          federalDrugSentences.sources,
          [...crackSentences, ...powderSentences].map(sourceFromObservation),
        ),
      };
    }
  }

  let costBurdenComparison = base.costBurdenComparison;
  // Pinned: the 2016-2020 vintage is the suburban-Cook Table 20 tabulation the card's
  // caption describes (and carries verifiable household counts). The 2017-2021 rows in
  // the warehouse are a different universe (all Cook County, CHAS Table 9); do not mix.
  const chasPair = latestPairedObservations(
    rows,
    'hud-chas-cost-burden-black-county',
    'hud-chas-cost-burden-white-county',
    'county:17031',
    '2016-2020',
  );
  if (chasPair) {
    costBurdenComparison = {
      ...costBurdenComparison,
      primary: { ...costBurdenComparison.primary, value: chasPair.primary.estimate },
      comparison: { ...costBurdenComparison.comparison, value: chasPair.comparison.estimate },
      ratioValue: Math.round((chasPair.primary.estimate - chasPair.comparison.estimate) * 10) / 10,
      sources: mergeSources(costBurdenComparison.sources, [
        sourceFromObservation(chasPair.primary),
        sourceFromObservation(chasPair.comparison),
      ]),
    };
  }

  const imprisonmentRatesTrend = buildNationalSeries(bjsRows, {
    id: 'justice-bjs-imprisonment-trend-nation',
    title: 'Imprisonment rates, 2013 to 2023',
    caption: WAREHOUSE_SERIES_CAPTIONS.imprisonmentRatesTrend,
    geographyLabel: 'United States',
    unit: 'per_100k',
    yAxisLabel: 'Prisoners per 100,000 adults',
    defs: [
      { id: 'black', label: 'Black', metricId: 'bjs-imprisonment-rate-black-nation' },
      { id: 'white', label: 'White', metricId: 'bjs-imprisonment-rate-white-nation' },
      { id: 'hispanic', label: 'Hispanic', metricId: 'bjs-imprisonment-rate-hispanic-nation' },
    ],
    sources: [BJS_PRISONERS_TABLE_6, BJS_NPS],
  });
  const jailRatesTrend = buildNationalSeries(rows, {
    id: 'justice-bjs-jail-trend-nation',
    title: 'Jail incarceration rates, 2015 to 2024',
    caption: WAREHOUSE_SERIES_CAPTIONS.jailRatesTrend,
    geographyLabel: 'United States',
    unit: 'per_100k',
    yAxisLabel: 'Held in jail per 100,000 residents',
    defs: [
      { id: 'black', label: 'Black', metricId: 'bjs-jail-rate-black-nation' },
      { id: 'white', label: 'White', metricId: 'bjs-jail-rate-white-nation' },
      { id: 'hispanic', label: 'Hispanic', metricId: 'bjs-jail-rate-hispanic-nation' },
    ],
    sources: [BJS_JAIL_TABLE_10, BJS_JAIL_2023_TABLE_8],
  });
  const prisonAdmissionsShare = buildNationalSeries(rows, {
    id: 'justice-bjs-admissions-share-nation',
    title: 'Black share of prison admissions, 1926 to 1986',
    caption: WAREHOUSE_SERIES_CAPTIONS.prisonAdmissionsShare,
    geographyLabel: 'United States',
    unit: 'percent',
    yAxisLabel: 'Share of admissions',
    defs: [
      {
        id: 'black',
        label: 'Black share of admissions',
        metricId: 'bjs-admissions-share-black-nation',
      },
    ],
    sources: [BJS_ADMISSIONS_1926_86],
    fillYears: true,
  });
  const lifeExpectancy = buildNationalSeries(rows, {
    id: 'health-nchs-life-expectancy-nation',
    title: 'Life expectancy at birth, 1900 to 2024',
    caption: WAREHOUSE_SERIES_CAPTIONS.lifeExpectancy,
    geographyLabel: 'United States',
    unit: 'years',
    yAxisLabel: 'Years',
    defs: [
      { id: 'black', label: 'Black', metricId: 'nchs-life-expectancy-birth-black-nation' },
      { id: 'white', label: 'White', metricId: 'nchs-life-expectancy-birth-white-nation' },
    ],
  });
  const infantMortality = buildNationalSeries(rows, {
    id: 'health-nchs-infant-mortality-nation',
    title: 'Infant mortality, 1915 to 2024',
    caption: WAREHOUSE_SERIES_CAPTIONS.infantMortality,
    geographyLabel: 'United States',
    unit: 'per_1k',
    yAxisLabel: 'Deaths per 1,000 live births',
    defs: [
      { id: 'black', label: 'Black', metricId: 'nchs-infant-mortality-black-nation' },
      { id: 'white', label: 'White', metricId: 'nchs-infant-mortality-white-nation' },
    ],
  });
  // BLS prints the White rate from 1954 and the Black rate from 1972; the figure starts where both do.
  const unemploymentRates = buildNationalSeries(
    rows.filter((row) => Number(row.referencePeriod) >= 1972),
    {
      id: 'work-bls-unemployment-nation',
      title: 'Unemployment rate, 1972 to 2025',
      caption: WAREHOUSE_SERIES_CAPTIONS.unemploymentRates,
      geographyLabel: 'United States',
      unit: 'percent',
      yAxisLabel: 'Unemployment rate',
      defs: [
        { id: 'black', label: 'Black', metricId: 'bls-unemployment-rate-black-nation' },
        { id: 'white', label: 'White', metricId: 'bls-unemployment-rate-white-nation' },
      ],
    },
  );
  const povertyRates = buildNationalSeries(rows, {
    id: 'work-census-poverty-nation',
    title: 'Poverty rate, 1959 to 2025',
    caption: WAREHOUSE_SERIES_CAPTIONS.povertyRates,
    geographyLabel: 'United States',
    unit: 'percent',
    yAxisLabel: 'Poverty rate',
    defs: [
      { id: 'black', label: 'Black', metricId: 'census-p2-poverty-rate-black-nation' },
      {
        id: 'white',
        label: 'White non-Hispanic',
        metricId: 'census-p2-poverty-rate-white-nh-nation',
      },
    ],
    sources: [CENSUS_POVERTY_TABLE_2],
    fillYears: true,
  });
  const medianHouseholdIncome = buildNationalSeries(rows, {
    id: 'work-census-median-income-nation',
    title: 'Median household income, 1967 to 2025',
    caption: WAREHOUSE_SERIES_CAPTIONS.medianHouseholdIncome,
    geographyLabel: 'United States',
    unit: 'usd',
    yAxisLabel: 'Median household income (2025 dollars)',
    defs: [
      { id: 'black', label: 'Black', metricId: 'census-h5-median-hh-income-black-nation' },
      {
        id: 'white',
        label: 'White non-Hispanic',
        metricId: 'census-h5-median-hh-income-white-nh-nation',
      },
    ],
    sources: [CENSUS_INCOME_TABLE_H5],
  });
  // Table A-1 counts voters against all adults and against citizens. Its citizen columns by race
  // start in 1980; the stored Black rows before that are the all-adults column, a different base.
  const presidentialTurnout = buildNationalSeries(
    rows.filter((row) => Number(row.referencePeriod) >= 1980),
    {
      id: 'vote-cps-turnout-nation',
      title: 'Turnout in presidential elections, 1980 to 2024',
      caption: WAREHOUSE_SERIES_CAPTIONS.presidentialTurnout,
      geographyLabel: 'United States',
      unit: 'percent',
      yAxisLabel: 'Reported voting',
      defs: [
        { id: 'black', label: 'Black', metricId: 'cps-a1-turnout-black-nation' },
        { id: 'white_nh', label: 'White non-Hispanic', metricId: 'cps-a1-turnout-white-nation' },
      ],
      sources: [
        CENSUS_VOTING_TABLE_A1,
        // Named only when a row came from it, so a series that stops at 2020 does not cite it.
        ...(rows.some((row) => row.sourceUrl === CENSUS_VOTING_2024_TABLE_4B.url)
          ? [CENSUS_VOTING_2024_TABLE_4B]
          : []),
      ],
    },
  );

  // Two rows a state: the earlier period is before the Voting Rights Act, the later after. A state
  // without exactly two rows is left out rather than paired by guess.
  const registrationPairs = USCCR_STATES.flatMap(([fips, name]) => {
    const pair = observationsByMetric(rows, 'usccr-black-registration-rate-state', `state:${fips}`);
    return pair.length === 2 ? [{ name, before: pair[0]!, after: pair[1]! }] : [];
  }).sort((a, b) => a.before.estimate - b.before.estimate);
  const southernRegistration: DataPageGroupedBarSeries | undefined =
    registrationPairs.length === 0
      ? undefined
      : {
          id: 'vote-usccr-registration-south',
          title: 'Registration before and after the Voting Rights Act, ten Southern states',
          caption: WAREHOUSE_SERIES_CAPTIONS.southernRegistration,
          geographyLabel: 'Ten Southern states',
          unit: 'percent',
          yAxisLabel: 'Registered, percent of voting-age nonwhite population',
          series: [
            { id: 'before', label: 'Before the Act', fill: VIZ[1], tone: 'lo' },
            { id: 'after', label: 'After the Act', fill: VIZ[0], tone: 'hi' },
          ],
          points: registrationPairs.map((pair) => ({
            period: pair.name,
            values: { before: pair.before.estimate, after: pair.after.estimate },
          })),
          sources: [
            {
              label: 'U.S. Commission on Civil Rights, Political Participation (1968), pp. 12-13',
              url: registrationPairs[0]!.before.sourceUrl,
            },
            // A second scan of the same report, read cell by cell against the first.
            {
              label: 'The same report at the Thurgood Marshall Law Library, University of Maryland',
              url: 'https://www2.law.umaryland.edu/marshall/usccr/documents/cr12p753.pdf',
            },
          ],
        };

  const optional = {
    imprisonmentRatesTrend,
    jailRatesTrend,
    prisonAdmissionsShare,
    lifeExpectancy,
    infantMortality,
    unemploymentRates,
    povertyRates,
    medianHouseholdIncome,
    presidentialTurnout,
    southernRegistration,
  };

  return {
    ...base,
    ...Object.fromEntries(Object.entries(optional).filter(([, series]) => series !== undefined)),
    bundleSchemaVersion: DATA_PAGE_INDICATOR_BUNDLE_SCHEMA_VERSION,
    wealthComparison: wealth,
    ...(wealthTrend !== undefined ? { wealthTrend } : {}),
    ...(wealthRatioLongArc !== undefined ? { wealthRatioLongArc } : {}),
    imprisonmentComparison: imprisonment,
    cookHomeownership,
    ...(nationalHomeownershipLongArc !== undefined ? { nationalHomeownershipLongArc } : {}),
    hmdaDenialRates,
    federalDrugSentences,
    costBurdenComparison,
    servedFrom: 'postgres',
    generatedAt: new Date().toISOString(),
  };
}

/** Canonical metric IDs queried from `reference.statistical_observations` to build `/data` series. */
export const DATA_PAGE_METRIC_IDS = [
  'scf-median-wealth-black-nation',
  'scf-median-wealth-white-nation',
  'bjs-imprisonment-rate-black-nation',
  'bjs-imprisonment-rate-white-nation',
  'bjs-imprisonment-rate-hispanic-nation',
  'bjs-admissions-share-black-nation',
  'bjs-jail-rate-black-nation',
  'bjs-jail-rate-white-nation',
  'bjs-jail-rate-hispanic-nation',
  'cfpb-hmda-denial-rate-black-nation',
  'cfpb-hmda-denial-rate-white-nh-nation',
  'nchs-life-expectancy-birth-black-nation',
  'nchs-life-expectancy-birth-white-nation',
  'nchs-infant-mortality-black-nation',
  'nchs-infant-mortality-white-nation',
  'bls-unemployment-rate-black-nation',
  'bls-unemployment-rate-white-nation',
  'census-p2-poverty-rate-black-nation',
  'census-p2-poverty-rate-white-nh-nation',
  'census-h5-median-hh-income-black-nation',
  'census-h5-median-hh-income-white-nh-nation',
  'cps-a1-turnout-black-nation',
  'cps-a1-turnout-white-nation',
  'usccr-black-registration-rate-state',
  'nhgis-homeownership-rate-black-county',
  'nhgis-homeownership-rate-white-county',
  'acs-homeownership-rate-black-county',
  'acs-homeownership-rate-white_nh-county',
  'ussc-average-sentence-months-crack-nation',
  'ussc-average-sentence-months-powder-nation',
  'hud-chas-cost-burden-black-county',
  'hud-chas-cost-burden-white-county',
  'dkks-wealth-ratio-white-black-nation',
  'census-decennial-homeownership-black-nation',
  'census-decennial-homeownership-white_nh-nation',
  'hvs-homeownership-rate-black-nation',
  'hvs-homeownership-rate-white_nh-nation',
] as const;

export function isDataPageIndicatorBundle(value: unknown): value is DataPageIndicatorBundle {
  if (value === null || typeof value !== 'object') return false;
  const candidate = value as DataPageIndicatorBundle;
  return (
    candidate.bundleSchemaVersion === DATA_PAGE_INDICATOR_BUNDLE_SCHEMA_VERSION &&
    typeof candidate.generatedAt === 'string' &&
    candidate.wealthComparison !== undefined &&
    candidate.cookHomeownership !== undefined &&
    Array.isArray(candidate.cookHomeownership.points)
  );
}

/**
 * Overlays the current code-reviewed series captions onto a pre-materialized indicator bundle
 * so editorial and methodological framing updates apply immediately without forcing cold
 * observations scans or discarding the snapshot's build date and verified data points.
 */
export function applyCanonicalDataPageCaptions(
  bundle: DataPageIndicatorBundle,
): DataPageIndicatorBundle {
  const fixture = DATA_PAGE_INDICATOR_FIXTURE_BUNDLE;
  const withCaption = <T extends { readonly caption: string } | undefined>(
    series: T,
    caption: string | undefined,
  ): T => (series && caption ? ({ ...series, caption } as T) : series);

  return {
    ...bundle,
    wealthComparison: withCaption(bundle.wealthComparison, fixture.wealthComparison.caption),
    ...(bundle.wealthTrend
      ? { wealthTrend: withCaption(bundle.wealthTrend, fixture.wealthTrend?.caption) }
      : {}),
    ...(bundle.wealthRatioLongArc
      ? {
          wealthRatioLongArc: withCaption(
            bundle.wealthRatioLongArc,
            fixture.wealthRatioLongArc?.caption,
          ),
        }
      : {}),
    imprisonmentComparison: withCaption(
      bundle.imprisonmentComparison,
      fixture.imprisonmentComparison.caption,
    ),
    cookHomeownership: withCaption(bundle.cookHomeownership, fixture.cookHomeownership.caption),
    ...(bundle.nationalHomeownershipLongArc
      ? {
          nationalHomeownershipLongArc: withCaption(
            bundle.nationalHomeownershipLongArc,
            fixture.nationalHomeownershipLongArc?.caption,
          ),
        }
      : {}),
    hmdaDenialRates: withCaption(bundle.hmdaDenialRates, fixture.hmdaDenialRates.caption),
    federalDrugSentences: withCaption(
      bundle.federalDrugSentences,
      fixture.federalDrugSentences.caption,
    ),
    costBurdenComparison: withCaption(
      bundle.costBurdenComparison,
      fixture.costBurdenComparison.caption,
    ),
    ...(bundle.imprisonmentRatesTrend
      ? {
          imprisonmentRatesTrend: withCaption(
            bundle.imprisonmentRatesTrend,
            WAREHOUSE_SERIES_CAPTIONS.imprisonmentRatesTrend,
          ),
        }
      : {}),
    ...(bundle.jailRatesTrend
      ? {
          jailRatesTrend: withCaption(
            bundle.jailRatesTrend,
            WAREHOUSE_SERIES_CAPTIONS.jailRatesTrend,
          ),
        }
      : {}),
    ...(bundle.prisonAdmissionsShare
      ? {
          prisonAdmissionsShare: withCaption(
            bundle.prisonAdmissionsShare,
            WAREHOUSE_SERIES_CAPTIONS.prisonAdmissionsShare,
          ),
        }
      : {}),
    ...(bundle.lifeExpectancy
      ? {
          lifeExpectancy: withCaption(
            bundle.lifeExpectancy,
            WAREHOUSE_SERIES_CAPTIONS.lifeExpectancy,
          ),
        }
      : {}),
    ...(bundle.infantMortality
      ? {
          infantMortality: withCaption(
            bundle.infantMortality,
            WAREHOUSE_SERIES_CAPTIONS.infantMortality,
          ),
        }
      : {}),
    ...(bundle.unemploymentRates
      ? {
          unemploymentRates: withCaption(
            bundle.unemploymentRates,
            WAREHOUSE_SERIES_CAPTIONS.unemploymentRates,
          ),
        }
      : {}),
    ...(bundle.povertyRates
      ? {
          povertyRates: withCaption(bundle.povertyRates, WAREHOUSE_SERIES_CAPTIONS.povertyRates),
        }
      : {}),
    ...(bundle.medianHouseholdIncome
      ? {
          medianHouseholdIncome: withCaption(
            bundle.medianHouseholdIncome,
            WAREHOUSE_SERIES_CAPTIONS.medianHouseholdIncome,
          ),
        }
      : {}),
    ...(bundle.presidentialTurnout
      ? {
          presidentialTurnout: withCaption(
            bundle.presidentialTurnout,
            WAREHOUSE_SERIES_CAPTIONS.presidentialTurnout,
          ),
        }
      : {}),
    ...(bundle.southernRegistration
      ? {
          southernRegistration: withCaption(
            bundle.southernRegistration,
            WAREHOUSE_SERIES_CAPTIONS.southernRegistration,
          ),
        }
      : {}),
    ...(bundle.maternalMortality
      ? {
          maternalMortality: withCaption(
            bundle.maternalMortality,
            fixture.maternalMortality?.caption,
          ),
        }
      : {}),
    ...(bundle.blackFarmOperators
      ? {
          blackFarmOperators: withCaption(
            bundle.blackFarmOperators,
            fixture.blackFarmOperators?.caption,
          ),
        }
      : {}),
    ...(bundle.highSchoolCompletion
      ? {
          highSchoolCompletion: withCaption(
            bundle.highSchoolCompletion,
            fixture.highSchoolCompletion?.caption,
          ),
        }
      : {}),
    ...(bundle.bachelorsAttainment
      ? {
          bachelorsAttainment: withCaption(
            bundle.bachelorsAttainment,
            fixture.bachelorsAttainment?.caption,
          ),
        }
      : {}),
    ...(bundle.blackMembersOfCongress
      ? {
          blackMembersOfCongress: withCaption(
            bundle.blackMembersOfCongress,
            fixture.blackMembersOfCongress?.caption,
          ),
        }
      : {}),
  };
}
