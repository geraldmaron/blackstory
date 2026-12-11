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
  'usd' | 'percent' | 'per_100k' | 'per_1k' | 'months' | 'years' | 'ratio';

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

export type DataPageIndicatorBundle = {
  readonly wealthComparison: DataPageRacePairSeries;
  readonly wealthTrend?: DataPageGroupedBarSeries;
  /** Per-capita wealth ratio, benchmark years 1860 to 2019 (Derenoncourt et al., QJE 2024). */
  readonly wealthRatioLongArc?: DataPageGroupedBarSeries;
  readonly imprisonmentComparison: DataPageRacePairSeries;
  readonly cookHomeownership: DataPageGroupedBarSeries;
  /** National homeownership by race, decennial 1900-2000 plus ACS 1-year 2005-2024. */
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
  url: 'https://bjs.ojp.gov/data-collection/nps',
} as const;

const BJS_PRISONERS_TABLE_6 = {
  label:
    'Bureau of Justice Statistics, Prisoners in 2023 – Statistical Tables (NCJ 310197), Table 6',
  url: 'https://bjs.ojp.gov/document/p23st.zip',
} as const;

const BJS_JAIL_TABLE_10 = {
  label: 'Bureau of Justice Statistics, Jail Inmates, 2024 (NCJ 311504), Table 10',
  url: 'https://bjs.ojp.gov/document/ji24st.zip',
} as const;

// The edition before, whose 2015 to 2020 cells match Table 10 exactly.
const BJS_JAIL_2023_TABLE_8 = {
  label:
    'Bureau of Justice Statistics, Jail Inmates in 2023 – Statistical Tables (NCJ 309965), Table 8',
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
  url: 'https://www.nhgis.org/citing-nhgis',
} as const;

const ACS = {
  label: 'U.S. Census Bureau, American Community Survey 5-Year Estimates',
  url: 'https://www.census.gov/programs-surveys/acs',
} as const;

const HMDA = {
  label: 'FFIEC Home Mortgage Disclosure Act Data Browser',
  url: 'https://ffiec.cfpb.gov/data-browser/',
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
  label: 'U.S. Census Bureau, Historical Census of Housing Tables',
  url: 'https://www.census.gov/topics/housing/homeownership/data/historical.html',
} as const;

/** Verified against the published reference figures via domain mappers (2026-07-22). */
export const DATA_PAGE_INDICATOR_FIXTURE_BUNDLE: DataPageIndicatorBundle = {
  generatedAt: '2026-07-22T00:00:00.000Z',
  servedFrom: 'fixture',
  wealthComparison: {
    id: 'wealth-scf-median-nation',
    title: 'Median family net worth, Black vs White',
    caption:
      'National median family net worth from the Survey of Consumer Finances, latest survey wave, in 2025 dollars. Wealth is measured at a point in time, not income, and reflects decades of policy and market context. The medians come from the Fed’s public data file. Its printed report for the 2025 survey gives $36,800 and $332,100.',
    geographyLabel: 'United States',
    referencePeriod: '2025',
    primary: { label: 'Black families', value: 36_420, unit: 'usd' },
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
      { id: 'black', label: 'Black families', fill: 'var(--ds-viz-1)' },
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
      'Derenoncourt, Kim, Kuhn and Schularick estimate per-capita wealth back to the Civil War ' +
      'from census counts, state tax records and survey waves, not the household survey behind ' +
      'the wealth gap figures above. Points are the benchmark years the authors published, not ' +
      'an annual series, so the space between two points is not itself measured. Pre-1950 ' +
      'points use the authors’ own proxy of "non-Black" wealth for "White" wealth (their ' +
      'appendix explains why).',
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
      'Sentenced prisoners under state or federal jurisdiction per 100,000 adult U.S. residents in each group, as the Bureau of Justice Statistics printed them. Black and White exclude people of Hispanic origin. People held in local jails are not counted.',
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
      'Decennial Census county tenure tables (1990-2010): owner-occupied units divided by occupied units for Black alone and White alone householders. The final bar swaps in the 2020-2024 American Community Survey 5-year estimate, a different survey design that also narrows the White figure to non-Hispanic White householders, so read it as a separate estimate, not a continuation of the decennial series.',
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
    title: 'Homeownership by householder race, United States, 1900 to 2024',
    caption:
      'Census Bureau historical tables report the national decennial rate every ten years ' +
      'through 2000; the American Community Survey reports it every year from 2005 (no ' +
      'standard one-year estimate was published for 2020). Both spans use the same race ' +
      'definitions, Black alone and White alone Non-Hispanic, so the national gap runs ' +
      'continuously across the change in how often it is measured.',
    geographyLabel: 'United States',
    unit: 'percent',
    yAxisLabel: 'Homeownership rate',
    series: [
      { id: 'black', label: 'Black householder', fill: 'var(--ds-viz-1)' },
      { id: 'white_nh', label: 'White Non-Hispanic householder', fill: 'var(--ds-viz-2)' },
    ],
    points: [
      { period: '1900', values: { black: 21.3, white_nh: 48.5 } },
      { period: '1910', values: { black: 22.5, white_nh: 51 } },
      { period: '1920', values: { black: 23.4, white_nh: 52.1 } },
      { period: '1930', values: { black: 23.1, white_nh: 52.7 } },
      { period: '1940', values: { black: 22.8, white_nh: 45.7 } },
      { period: '1950', values: { black: 34.9, white_nh: 55.1 } },
      { period: '1960', values: { black: 38.4, white_nh: 64.9 } },
      { period: '1970', values: { black: 42, white_nh: 65.3 } },
      { period: '1980', values: { black: 44.4, white_nh: 67.8 } },
      { period: '1990', values: { black: 43.3, white_nh: 69.6 } },
      { period: '2000', values: { black: 46.3, white_nh: 73.1 } },
      { period: '2005', values: { black: 49.3, white_nh: 74.8 } },
      { period: '2006', values: { black: 48.9, white_nh: 75.1 } },
      { period: '2007', values: { black: 48.3, white_nh: 75 } },
      { period: '2008', values: { black: 47.2, white_nh: 74.3 } },
      { period: '2009', values: { black: 46.5, white_nh: 73.8 } },
      { period: '2010', values: { black: 45.8, white_nh: 73 } },
      { period: '2011', values: { black: 45.4, white_nh: 72.9 } },
      { period: '2012', values: { black: 45.1, white_nh: 72.8 } },
      { period: '2013', values: { black: 45.3, white_nh: 72.9 } },
      { period: '2014', values: { black: 45.7, white_nh: 73.2 } },
      { period: '2015', values: { black: 46.1, white_nh: 73.4 } },
      { period: '2016', values: { black: 46.4, white_nh: 73.6 } },
      { period: '2017', values: { black: 46.3, white_nh: 73.7 } },
      { period: '2018', values: { black: 46, white_nh: 73.8 } },
      { period: '2019', values: { black: 45.9, white_nh: 73.9 } },
      { period: '2021', values: { black: 46.3, white_nh: 74.3 } },
      { period: '2022', values: { black: 45.8, white_nh: 74.4 } },
      { period: '2023', values: { black: 45.6, white_nh: 74.2 } },
      { period: '2024', values: { black: 45.4, white_nh: 74 } },
    ],
    sources: [CENSUS_HISTORICAL_HOUSING, ACS],
    themeId: 'redlining',
    themeQuestionId: 'Q3',
  },
  hmdaDenialRates: {
    id: 'credit-hmda-denial-cook',
    title: 'Mortgage denial rate by applicant race, Cook County',
    caption:
      'Share of home mortgage applications denied: denials divided by originations, approvals not accepted, and denials (HMDA actions taken 1 to 3), all loan purposes, for Black and White applicants. County aggregates, not individual lending decisions.',
    geographyLabel: 'Cook County, Illinois',
    unit: 'percent',
    yAxisLabel: 'Denial rate',
    series: [
      { id: 'black', label: 'Black applicants', fill: 'var(--ds-viz-1)' },
      { id: 'white', label: 'White applicants', fill: 'var(--ds-viz-2)' },
    ],
    points: [
      { period: '2018', values: { black: 41.5, white: 22.8 } },
      { period: '2019', values: { black: 37.1, white: 18.3 } },
      { period: '2020', values: { black: 29.1, white: 12.7 } },
      { period: '2021', values: { black: 29.1, white: 12.4 } },
      { period: '2022', values: { black: 35.1, white: 18.5 } },
      { period: '2023', values: { black: 39, white: 22.1 } },
    ],
    sources: [HMDA],
    themeId: 'redlining',
    themeQuestionId: 'Q3',
  },
  federalDrugSentences: {
    id: 'justice-ussc-crack-powder-nation',
    title: 'Federal cocaine trafficking sentences, crack vs powder',
    caption:
      'Average sentence in months for federal crack and powder cocaine trafficking, from U.S. Sentencing Commission Quick Facts. The Anti-Drug Abuse Act of 1986 set a 100-to-1 weight ratio between powder and crack. The Fair Sentencing Act of 2010 cut it to 18-to-1.',
    geographyLabel: 'United States (federal)',
    unit: 'months',
    yAxisLabel: 'Average sentence (months)',
    series: [
      { id: 'crack', label: 'Crack cocaine', fill: 'var(--ds-viz-1)' },
      { id: 'powder', label: 'Powder cocaine', fill: 'var(--ds-viz-2)' },
    ],
    points: [
      { period: 'FY2016', values: { crack: 79, powder: 70 } },
      { period: 'FY2020', values: { crack: 74, powder: 66 } },
      { period: 'FY2023', values: { crack: 60, powder: 68 } },
    ],
    sources: [USSC],
    themeId: 'drug_policy_state',
    themeQuestionId: 'Q6',
  },
  costBurdenComparison: {
    id: 'housing-chas-cost-burden-cook',
    title: 'Cost-burdened households, Black vs White',
    caption:
      'Share of occupied households paying more than 30% of income on housing (HUD CHAS Table 20, suburban Cook jurisdiction in the Consolidated Plan). Place-specific affordability context, not a national average.',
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
    const periods = [...new Set(blackHo.map((row) => row.referencePeriod))].sort();
    const decennialPoints = periods.map((period) => ({
      period,
      values: {
        black: blackHo.find((row) => row.referencePeriod === period)?.estimate ?? 0,
        white: whiteHo.find((row) => row.referencePeriod === period)?.estimate ?? 0,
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
    const acsBlackNation = observationsByMetric(
      rows,
      'acs-homeownership-rate-black-nation',
      'nation:US',
    );
    const acsWhiteNhNation = observationsByMetric(
      rows,
      'acs-homeownership-rate-white_nh-nation',
      'nation:US',
    );
    const decPeriods = [...new Set(decBlack.map((row) => row.referencePeriod))]
      .filter((period) => decWhiteNh.some((row) => row.referencePeriod === period))
      .sort();
    const decPoints = decPeriods.map((period) => ({
      period,
      values: {
        black: decBlack.find((row) => row.referencePeriod === period)!.estimate,
        white_nh: decWhiteNh.find((row) => row.referencePeriod === period)!.estimate,
      },
    }));
    const acsPeriods = [...new Set(acsBlackNation.map((row) => row.referencePeriod))]
      .filter((period) => acsWhiteNhNation.some((row) => row.referencePeriod === period))
      .sort();
    const acsPoints = acsPeriods.map((period) => ({
      period,
      values: {
        black: acsBlackNation.find((row) => row.referencePeriod === period)!.estimate,
        white_nh: acsWhiteNhNation.find((row) => row.referencePeriod === period)!.estimate,
      },
    }));
    const points = [...decPoints, ...acsPoints];
    if (points.length > 0) {
      nationalHomeownershipLongArc = {
        ...nationalHomeownershipLongArc,
        points,
        sources: mergeSources(
          nationalHomeownershipLongArc.sources,
          [...decBlack, ...decWhiteNh, ...acsBlackNation, ...acsWhiteNhNation].map(
            sourceFromObservation,
          ),
        ),
      };
    }
  }

  let hmdaDenialRates = base.hmdaDenialRates;
  const hmdaBlack = observationsByMetric(rows, 'hmda-denial-rate-black-county', 'county:17031');
  const hmdaWhite = observationsByMetric(rows, 'hmda-denial-rate-white-county', 'county:17031');
  if (hmdaBlack.length > 0 && hmdaWhite.length > 0) {
    const periods = [...new Set(hmdaBlack.map((row) => row.referencePeriod))].sort();
    hmdaDenialRates = {
      ...hmdaDenialRates,
      points: periods.map((period) => ({
        period,
        values: {
          black: hmdaBlack.find((row) => row.referencePeriod === period)?.estimate ?? 0,
          white: hmdaWhite.find((row) => row.referencePeriod === period)?.estimate ?? 0,
        },
      })),
      sources: mergeSources(
        hmdaDenialRates.sources,
        [...hmdaBlack, ...hmdaWhite].map(sourceFromObservation),
      ),
    };
  }

  // The national CFPB series replaces the Cook County figure when the warehouse holds both groups.
  const hmdaNation = buildNationalSeries(rows, {
    id: 'credit-hmda-denial-nation',
    title: 'Mortgage denial rate by applicant race, United States',
    caption:
      'Share of home-purchase mortgage applications denied, as the Consumer Financial Protection Bureau printed it from Home Mortgage Disclosure Act data. Denied applications are divided by all applications except those withdrawn or closed as incomplete. Rates are not adjusted for income, credit score or loan size.',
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
          label:
            'Consumer Financial Protection Bureau, Mortgage Market Activity and Trends (HMDA data points), Table 4A',
          url: hmdaNation.sources[0]?.url ?? '',
        },
        // The edition before states the 2022 rates in its text (16.8 and 6.7 percent).
        {
          label:
            'Consumer Financial Protection Bureau, Data Point: 2022 Mortgage Market Activity and Trends',
          url: 'https://files.consumerfinance.gov/f/documents/cfpb_data-point-mortgage-market-activity-trends_report_2023-09.pdf',
        },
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
    caption:
      'Sentenced prisoners under state or federal jurisdiction per 100,000 adult U.S. residents in each group, as the Bureau of Justice Statistics printed them. Black and White exclude people of Hispanic origin. Hispanic may be of any race. People held in local jails are not counted.',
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
    caption:
      'People held in local jails at midyear per 100,000 U.S. residents of all ages in each group, as the Bureau of Justice Statistics printed them. Black and White exclude people of Hispanic origin. Most years are survey estimates. Jails are counted apart from prisons, on a different population base, so these rates do not add to the prison rates. 2014 is left out because two editions of the table print it differently.',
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
    caption:
      'Share of people admitted to state and federal prisons during the year who were Black, from Table 2 of the Bureau of Justice Statistics historical report. Admissions in a year, not the population held. The report counts new court commitments where it has them; 1980 to 1982 use a broader count of admissions. The 1970 figure groups Black with other races. Years with no figures by race are left empty.',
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
    caption:
      'Years a newborn would live at the death rates of that year, from the National Center for Health Statistics. Before 1970 it published no figure for Black people alone, so the Black line through 1960 is its figure for everyone who was not White. From 2018 both lines are for non-Hispanic people of one race. Through 1928 the figures cover only the states that registered deaths. The figure draws one year a decade to 2010 and single years from 2015. The space between two of those years is not itself drawn from data.',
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
    caption:
      'Deaths before age one per 1,000 live births, from the National Center for Health Statistics. Before 1933 the figures cover only the states in the birth-registration area. Before 1980 the race recorded is the child’s, and from 1980 it is the mother’s. Both groups include people of Hispanic origin. From 2017 each group counts only mothers who reported one race.',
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
      caption:
        'Annual average unemployment rate, age 16 and over, from the Bureau of Labor Statistics Current Population Survey. The 2025 average covers eleven months, because the October survey was not taken during the federal shutdown.',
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
    caption:
      "Share of people below the official poverty threshold, from the Census Bureau’s historical poverty tables. White non-Hispanic is published from 1973. The Black column changes from 'Black' to 'Black alone' in 2002.",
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
  });
  const medianHouseholdIncome = buildNationalSeries(rows, {
    id: 'work-census-median-income-nation',
    title: 'Median household income, 1967 to 2025',
    caption:
      "Median household income in 2025 dollars, from Census Bureau historical income table H-5. White non-Hispanic is published from 1972. The Black column changes from 'Black' to 'Black alone' in 2002.",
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
      caption:
        'Share of voting-age citizens who reported voting in each presidential election, from the Census Bureau’s Current Population Survey table A-1, with 2024 from the bureau’s tables for that election. Self-reported. The table has no citizen figures by race before 1980, so the figure starts there. The Census Bureau cautions that citizenship was not asked the same way before 1996, and that race categories changed in 2003.',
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
          caption:
            "Percent of the voting-age nonwhite population registered, as the U.S. Commission on Civil Rights reported it in 1968. The 'before' figures date from 1962 to 1964 and the 'after' figures from 1966 to 1967, depending on the state; several 'after' figures are Voter Education Project estimates, and the report calls all of them estimates of uneven accuracy. Mississippi's 'after' figure assigns registrants of unknown race by formula; unadjusted, the report gives 41.1 percent. The table also lists Texas, which is left out here.",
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

export function isDataPageIndicatorBundle(value: unknown): value is DataPageIndicatorBundle {
  if (value === null || typeof value !== 'object') return false;
  const candidate = value as DataPageIndicatorBundle;
  return (
    typeof candidate.generatedAt === 'string' &&
    candidate.wealthComparison !== undefined &&
    candidate.cookHomeownership !== undefined &&
    Array.isArray(candidate.cookHomeownership.points)
  );
}
