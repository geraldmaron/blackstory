/**
 * Verified Phase 1 indicator snapshot for mobile `/data` — values match
 * `DATA_PAGE_INDICATOR_FIXTURE_BUNDLE` in `@repo/domain` statistics (wealth 2026-12-10, the rest
 * 2026-07-22).
 * Bundled because mobile cannot import domain and api-public has no `/v1/data` yet.
 */
import type { DataIndicatorBundle, DataPageModel, Phase1CoverageSummary } from './types';

const FEDERAL_RESERVE_SCF = {
  label: 'Board of Governors of the Federal Reserve System, Survey of Consumer Finances',
  url: 'https://www.federalreserve.gov/econres/scfindex.htm',
} as const;

const BJS_NPS = {
  label: 'Bureau of Justice Statistics, National Prisoner Statistics',
  url: 'https://bjs.ojp.gov/data-collection/nps',
} as const;

const CENSUS_HISTORICAL_HOUSING = {
  label: 'U.S. Census Bureau, Historical Census of Housing Tables',
  url: 'https://www.census.gov/topics/housing/homeownership/data/historical.html',
} as const;

const ACS = {
  label: 'U.S. Census Bureau, American Community Survey',
  url: 'https://www.census.gov/programs-surveys/acs',
} as const;

const USSC = {
  label: 'United States Sentencing Commission Quick Facts',
  url: 'https://www.ussc.gov/research/quick-facts',
} as const;

/** Same figures web `/data` shows when serving fixtures. */
export const DATA_INDICATOR_FIXTURE_BUNDLE: DataIndicatorBundle = {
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
    sources: [FEDERAL_RESERVE_SCF],
  },
  imprisonmentComparison: {
    id: 'justice-bjs-imprisonment-nation',
    title: 'Imprisonment rate, Black vs White adults',
    caption:
      'Sentenced prisoners under state or federal jurisdiction per 100,000 adult U.S. residents in each group, as the Bureau of Justice Statistics printed them. Black and White exclude people of Hispanic origin. People held in local jails are not counted.',
    geographyLabel: 'United States',
    referencePeriod: '2023',
    primary: { label: 'Black adults', value: 1218, unit: 'per_100k' },
    comparison: { label: 'White adults', value: 231, unit: 'per_100k' },
    ratioLabel: 'Black-to-White rate ratio',
    ratioValue: 5.3,
    sources: [BJS_NPS],
  },
  // Six of the years in the web figure `nationalHomeownershipLongArc`; the strip has room for no more.
  nationalHomeownership: {
    id: 'housing-national-homeownership-nation',
    title: 'Homeownership by householder race, United States',
    caption:
      'Census Bureau historical tables give the national rate every ten years through 2000. The American Community Survey gives it every year from 2005. Six of those years are shown. Both spans use the same race definitions, Black alone and White alone Non-Hispanic.',
    geographyLabel: 'United States',
    unit: 'percent',
    series: [
      { id: 'black', label: 'Black householder' },
      { id: 'white_nh', label: 'White Non-Hispanic householder' },
    ],
    points: [
      { period: '1900', values: { black: 21.3, white_nh: 48.5 } },
      { period: '1940', values: { black: 22.8, white_nh: 45.7 } },
      { period: '1970', values: { black: 42, white_nh: 65.3 } },
      { period: '2000', values: { black: 46.3, white_nh: 73.1 } },
      { period: '2010', values: { black: 45.8, white_nh: 73 } },
      { period: '2024', values: { black: 45.4, white_nh: 74 } },
    ],
    sources: [CENSUS_HISTORICAL_HOUSING, ACS],
  },
  federalDrugSentences: {
    id: 'justice-ussc-crack-powder-nation',
    title: 'Federal cocaine trafficking sentences, crack vs powder',
    caption:
      'Average sentence length in months for federal crack and powder cocaine trafficking offenses (USSC Quick Facts). The 100-to-1 powder–crack weight ratio era is history; gaps narrowed but did not vanish overnight.',
    geographyLabel: 'United States (federal)',
    unit: 'months',
    series: [
      { id: 'crack', label: 'Crack cocaine' },
      { id: 'powder', label: 'Powder cocaine' },
    ],
    points: [
      { period: 'FY2016', values: { crack: 79, powder: 70 } },
      { period: 'FY2020', values: { crack: 74, powder: 66 } },
      { period: 'FY2023', values: { crack: 60, powder: 68 } },
    ],
    sources: [USSC],
  },
};

/** Matches `summarizePhase1IndicatorCatalog()` in domain (32 curated metrics). */
export const PHASE1_COVERAGE_SUMMARY: Phase1CoverageSummary = {
  metricCount: 32,
  sampleObservationCount: 0,
  themes: ['demography', 'wealth', 'housing', 'education', 'justice', 'labor', 'environment'],
};

export function getDataPageModel(): DataPageModel {
  return {
    indicators: DATA_INDICATOR_FIXTURE_BUNDLE,
    phase1: PHASE1_COVERAGE_SUMMARY,
    censusTimelineAvailable: false,
  };
}
