/**
 * Verified Phase 1 indicator snapshot for mobile `/data` — values match
 * `DATA_PAGE_INDICATOR_FIXTURE_BUNDLE` in `@repo/domain` statistics (wealth 2026-12-10, the rest
 * 2026-07-22).
 * Bundled because mobile cannot import domain and api-public has no `/v1/data` yet.
 */
import type {
  DataCensusTimeline,
  DataIndicatorBundle,
  DataPageModel,
  Phase1CoverageSummary,
} from './types';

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

/**
 * The decennial counts behind web figure D-01, copied from the published
 * `nationalPopulationTimeline` snapshot on 2026-12-10. States and DC; no Puerto Rico.
 */
export const CENSUS_SHARE_TIMELINE: DataCensusTimeline = {
  id: 'census-black-share-nation',
  title: 'Black share of the U.S. population at each census',
  caption:
    'The Black share of the total U.S. population in each census. Bars start at zero. Numbers gives the share and the Black population counted. The 1870 census is a known Southern undercount. The census changed the category it counted under several times. From 2000 it counts “Black alone,” because people could mark more than one race, so shares on either side of the gap are not measured the same way.',
  geographyLabel: 'United States',
  definitionChangeYear: 2000,
  rows: [
    { year: 1790, blackPopulation: 757_208, totalPopulation: 3_929_214 },
    { year: 1800, blackPopulation: 1_002_037, totalPopulation: 5_308_483 },
    { year: 1810, blackPopulation: 1_377_808, totalPopulation: 7_239_881 },
    { year: 1820, blackPopulation: 1_771_656, totalPopulation: 9_638_453 },
    { year: 1830, blackPopulation: 2_328_642, totalPopulation: 12_860_702 },
    { year: 1840, blackPopulation: 2_873_648, totalPopulation: 17_063_353 },
    { year: 1850, blackPopulation: 3_638_808, totalPopulation: 23_191_876 },
    { year: 1860, blackPopulation: 4_441_830, totalPopulation: 31_443_321 },
    { year: 1870, blackPopulation: 4_880_009, totalPopulation: 38_558_371 },
    { year: 1880, blackPopulation: 6_580_793, totalPopulation: 50_155_783 },
    { year: 1890, blackPopulation: 7_488_676, totalPopulation: 62_947_714 },
    { year: 1900, blackPopulation: 8_833_994, totalPopulation: 75_994_575 },
    { year: 1910, blackPopulation: 9_827_763, totalPopulation: 91_972_266 },
    { year: 1920, blackPopulation: 10_463_131, totalPopulation: 105_710_620 },
    { year: 1930, blackPopulation: 11_891_143, totalPopulation: 122_775_046 },
    { year: 1940, blackPopulation: 12_865_518, totalPopulation: 131_669_275 },
    { year: 1950, blackPopulation: 15_042_286, totalPopulation: 150_697_361 },
    { year: 1960, blackPopulation: 18_871_831, totalPopulation: 179_323_175 },
    { year: 1970, blackPopulation: 22_580_289, totalPopulation: 203_211_926 },
    { year: 1980, blackPopulation: 26_495_025, totalPopulation: 226_545_805 },
    { year: 1990, blackPopulation: 29_986_060, totalPopulation: 248_709_873 },
    { year: 2000, blackPopulation: 34_658_190, totalPopulation: 281_421_906 },
    { year: 2010, blackPopulation: 38_929_319, totalPopulation: 308_745_538 },
    { year: 2020, blackPopulation: 41_104_200, totalPopulation: 331_449_281 },
  ],
  sources: [
    {
      label:
        'U.S. Census Bureau, Working Paper 56, Historical Census Statistics on Population Totals by Race, 1790 to 1990',
      url: 'https://www.census.gov/library/working-papers/2002/demo/POP-twps0056.html',
    },
    {
      label: 'U.S. Census Bureau, 2000 Census Summary File 1',
      url: 'https://www.census.gov/data/datasets/2000/dec/summary-file-1.html',
    },
    {
      label: 'U.S. Census Bureau, 2010 Census Summary File 1',
      url: 'https://www.census.gov/data/datasets/2010/dec/summary-file-1.html',
    },
    {
      label: 'U.S. Census Bureau, 2020 Census Redistricting Data (P.L. 94-171)',
      url: 'https://www.census.gov/data/datasets/2020/dec/pl-94171.html',
    },
  ],
};

export function getDataPageModel(): DataPageModel {
  return {
    indicators: DATA_INDICATOR_FIXTURE_BUNDLE,
    phase1: PHASE1_COVERAGE_SUMMARY,
    census: CENSUS_SHARE_TIMELINE,
  };
}
