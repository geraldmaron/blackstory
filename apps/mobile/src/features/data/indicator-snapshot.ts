/**
 * Verified indicator snapshot for mobile `/data`: core national series, Neo-voiced captions,
 * and v5 relational evidence exhibits are generated deterministically from `@repo/domain/statistics`
 * via `pnpm mobile:data` (`data-snapshot.generated.ts`). The seven warehouse-backed agency series
 * retain verified `reference.statistical_observations` benchmark rows paired with canonical
 * `@repo/domain` captions so mobile stays standalone while remaining reconciled with web `/data`.
 */
import {
  DOMAIN_DATA_INDICATORS,
  DOMAIN_RELATIONAL_EXHIBITS,
  DOMAIN_WAREHOUSE_CAPTIONS,
} from './data-snapshot.generated';
import type { DataCensusTimeline, DataIndicatorBundle, DataPageModel } from './types';

const NCHS_LIFE = {
  label: 'NCHS, Death rates and life expectancy at birth (data.cdc.gov dataset w9j2-ggv5)',
  url: 'https://data.cdc.gov/d/w9j2-ggv5',
} as const;

const NCHS_LIFE_TABLES_2024 = {
  label: 'NCHS, United States Life Tables, 2024. National Vital Statistics Reports vol 75 no 5',
  url: 'https://www.cdc.gov/nchs/data/nvsr/nvsr75/nvsr75-05.pdf',
} as const;

const NCHS_INFANT_DQS = {
  label:
    'NCHS Data Query System, infant mortality rates by race of mother, Linked Birth/Infant Death Data Set (data.cdc.gov dataset j7ym-uwqy)',
  url: 'https://data.cdc.gov/d/j7ym-uwqy',
} as const;

const NCHS_INFANT_HUS = {
  label:
    'NCHS, Health, United States 2019, infant mortality rates by race of mother, Linked Birth/Infant Death Data Set (data.cdc.gov dataset nfuu-hu6j)',
  url: 'https://data.cdc.gov/d/nfuu-hu6j',
} as const;

const NCHS_INFANT_1915 = {
  label:
    'NCHS, Infant Mortality Rates, by Race: United States, 1915-2013 (data.cdc.gov dataset ddsk-zebd)',
  url: 'https://data.cdc.gov/d/ddsk-zebd',
} as const;

const BLS_CPS = {
  label: 'Bureau of Labor Statistics (BLS) Current Population Survey (CPS)',
  url: 'https://www.bls.gov/cps/',
} as const;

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

const CENSUS_VOTING_2024_TABLE_4B = {
  label: 'U.S. Census Bureau, Voting and Registration in the Election of November 2024, Table 4b',
  url: 'https://www2.census.gov/programs-surveys/cps/tables/p20/587/vote04b_2024.xlsx',
} as const;

/** Same figures and canonical captions web `/data` serves (reconciled with v5 evidence spine). */
export const DATA_INDICATOR_FIXTURE_BUNDLE: DataIndicatorBundle = {
  bundleSchemaVersion: DOMAIN_DATA_INDICATORS.bundleSchemaVersion,
  generatedAt: DOMAIN_DATA_INDICATORS.generatedAt,
  servedFrom: 'fixture',
  wealthComparison: DOMAIN_DATA_INDICATORS.wealthComparison,
  wealthTrend: DOMAIN_DATA_INDICATORS.wealthTrend,
  wealthRatioLongArc: DOMAIN_DATA_INDICATORS.wealthRatioLongArc,
  imprisonmentComparison: DOMAIN_DATA_INDICATORS.imprisonmentComparison,
  nationalHomeownership: DOMAIN_DATA_INDICATORS.nationalHomeownership,
  hmdaDenialRates: DOMAIN_DATA_INDICATORS.hmdaDenialRates,
  federalDrugSentences: DOMAIN_DATA_INDICATORS.federalDrugSentences,
  maternalMortality: DOMAIN_DATA_INDICATORS.maternalMortality,
  blackFarmOperators: DOMAIN_DATA_INDICATORS.blackFarmOperators,
  highSchoolCompletion: DOMAIN_DATA_INDICATORS.highSchoolCompletion,
  bachelorsAttainment: DOMAIN_DATA_INDICATORS.bachelorsAttainment,
  blackMembersOfCongress: DOMAIN_DATA_INDICATORS.blackMembersOfCongress,
  // Values copied from `reference.statistical_observations`; captions synced from @repo/domain.
  lifeExpectancy: {
    id: 'health-nchs-life-expectancy-nation',
    title: 'Life expectancy at birth, 1900 to 2024',
    caption: DOMAIN_WAREHOUSE_CAPTIONS.lifeExpectancy,
    geographyLabel: 'United States',
    unit: 'years',
    series: [
      { id: 'black', label: 'Black' },
      { id: 'white', label: 'White' },
    ],
    points: [
      { period: '1900', values: { black: 33, white: 47.6 } },
      { period: '1930', values: { black: 48.1, white: 61.4 } },
      { period: '1950', values: { black: 60.8, white: 69.1 } },
      { period: '1980', values: { black: 68.1, white: 74.4 } },
      { period: '2000', values: { black: 71.8, white: 77.3 } },
      { period: '2024', values: { black: 74.8, white: 78.9 } },
    ],
    sources: [NCHS_LIFE, NCHS_LIFE_TABLES_2024],
  },
  infantMortality: {
    id: 'health-nchs-infant-mortality-nation',
    title: 'Infant mortality, 1915 to 2024',
    caption: DOMAIN_WAREHOUSE_CAPTIONS.infantMortality,
    geographyLabel: 'United States',
    unit: 'per_1k',
    series: [
      { id: 'black', label: 'Black' },
      { id: 'white', label: 'White' },
    ],
    points: [
      { period: '1915', values: { black: 195.2, white: 98.6 } },
      { period: '1940', values: { black: 72.9, white: 43.2 } },
      { period: '1960', values: { black: 44.3, white: 22.9 } },
      { period: '1980', values: { black: 22.2, white: 10.9 } },
      { period: '2000', values: { black: 14.1, white: 5.7 } },
      { period: '2024', values: { black: 10.5, white: 4.6 } },
    ],
    sources: [NCHS_INFANT_DQS, NCHS_INFANT_HUS, NCHS_INFANT_1915],
  },
  unemploymentRates: {
    id: 'work-bls-unemployment-nation',
    title: 'Unemployment rate, 1972 to 2025',
    caption: DOMAIN_WAREHOUSE_CAPTIONS.unemploymentRates,
    geographyLabel: 'United States',
    unit: 'percent',
    series: [
      { id: 'black', label: 'Black' },
      { id: 'white', label: 'White' },
    ],
    points: [
      { period: '1972', values: { black: 10.4, white: 5.05 } },
      { period: '1985', values: { black: 15.09, white: 6.2 } },
      { period: '1995', values: { black: 10.38, white: 4.88 } },
      { period: '2005', values: { black: 9.98, white: 4.37 } },
      { period: '2015', values: { black: 9.56, white: 4.58 } },
      { period: '2025', values: { black: 6.9, white: 3.73 } },
    ],
    sources: [BLS_CPS],
  },
  povertyRates: {
    id: 'work-census-poverty-nation',
    title: 'Poverty rate, 1973 to 2025',
    caption: DOMAIN_WAREHOUSE_CAPTIONS.povertyRates,
    geographyLabel: 'United States',
    unit: 'percent',
    series: [
      { id: 'black', label: 'Black' },
      { id: 'white', label: 'White non-Hispanic' },
    ],
    points: [
      { period: '1973', values: { black: 31.4, white: 7.5 } },
      { period: '1985', values: { black: 31.3, white: 9.7 } },
      { period: '1995', values: { black: 29.3, white: 8.5 } },
      { period: '2005', values: { black: 24.9, white: 8.3 } },
      { period: '2015', values: { black: 24.1, white: 9.1 } },
      { period: '2025', values: { black: 17.3, white: 7.5 } },
    ],
    sources: [CENSUS_POVERTY_TABLE_2],
  },
  medianHouseholdIncome: {
    id: 'work-census-median-income-nation',
    title: 'Median household income, 1972 to 2025',
    caption: DOMAIN_WAREHOUSE_CAPTIONS.medianHouseholdIncome,
    geographyLabel: 'United States',
    unit: 'usd',
    series: [
      { id: 'black', label: 'Black' },
      { id: 'white', label: 'White non-Hispanic' },
    ],
    points: [
      { period: '1972', values: { black: 38170, white: 66320 } },
      { period: '1985', values: { black: 39580, white: 68030 } },
      { period: '1995', values: { black: 44020, white: 73090 } },
      { period: '2005', values: { black: 48500, white: 79820 } },
      { period: '2015', values: { black: 48700, white: 83080 } },
      { period: '2025', values: { black: 59980, white: 96710 } },
    ],
    sources: [CENSUS_INCOME_TABLE_H5],
  },
  presidentialTurnout: {
    id: 'vote-cps-turnout-nation',
    title: 'Turnout in presidential elections, 1980 to 2024',
    caption: DOMAIN_WAREHOUSE_CAPTIONS.presidentialTurnout,
    geographyLabel: 'United States',
    unit: 'percent',
    series: [
      { id: 'black', label: 'Black' },
      { id: 'white_nh', label: 'White non-Hispanic' },
    ],
    points: [
      { period: '1980', values: { black: 53.9, white_nh: 66.2 } },
      { period: '1992', values: { black: 59.2, white_nh: 70.2 } },
      { period: '2008', values: { black: 64.7, white_nh: 66.1 } },
      { period: '2012', values: { black: 66.2, white_nh: 64.1 } },
      { period: '2020', values: { black: 62.6, white_nh: 70.9 } },
      { period: '2024', values: { black: 59.6, white_nh: 70.5 } },
    ],
    tablePoints: [
      { period: '1980', values: { black: 53.9, white_nh: 66.2 } },
      { period: '1984', values: { black: 60.6, white_nh: 66.4 } },
      { period: '1988', values: { black: 55, white_nh: 64.2 } },
      { period: '1992', values: { black: 59.2, white_nh: 70.2 } },
      { period: '1996', values: { black: 53, white_nh: 60.7 } },
      { period: '2000', values: { black: 56.8, white_nh: 61.8 } },
      { period: '2004', values: { black: 60, white_nh: 67.2 } },
      { period: '2008', values: { black: 64.7, white_nh: 66.1 } },
      { period: '2012', values: { black: 66.2, white_nh: 64.1 } },
      { period: '2016', values: { black: 59.4, white_nh: 65.3 } },
      { period: '2020', values: { black: 62.6, white_nh: 70.9 } },
      { period: '2024', values: { black: 59.6, white_nh: 70.5 } },
    ],
    sources: [CENSUS_VOTING_TABLE_A1, CENSUS_VOTING_2024_TABLE_4B],
  },
  // Values copied from reference.statistical_observations; sorted by the 'before' value.
  southernRegistration: {
    id: 'vote-usccr-registration-south',
    title: 'Registration before and after the Voting Rights Act, ten Southern states',
    caption: DOMAIN_WAREHOUSE_CAPTIONS.southernRegistration,
    geographyLabel: 'Ten Southern states',
    unit: 'percent',
    series: [
      { id: 'before', label: 'Before the Act' },
      { id: 'after', label: 'After the Act' },
    ],
    points: [
      { period: 'Mississippi', values: { before: 6.7, after: 59.8 } },
      { period: 'Alabama', values: { before: 19.3, after: 51.6 } },
      { period: 'Georgia', values: { before: 27.4, after: 52.6 } },
      { period: 'Louisiana', values: { before: 31.6, after: 58.9 } },
      { period: 'South Carolina', values: { before: 37.3, after: 51.2 } },
      { period: 'Virginia', values: { before: 38.3, after: 55.6 } },
      { period: 'Arkansas', values: { before: 40.4, after: 62.8 } },
      { period: 'North Carolina', values: { before: 46.8, after: 51.3 } },
      { period: 'Florida', values: { before: 51.2, after: 63.6 } },
      { period: 'Tennessee', values: { before: 69.5, after: 71.7 } },
    ],
    sources: [
      {
        label: 'U.S. Commission on Civil Rights, Political Participation (1968), pp. 12-13',
        url: 'https://www.crmvet.org/docs/ccr_voting_south_6805.pdf',
      },
      {
        label: 'The same report at the Thurgood Marshall Law Library, University of Maryland',
        url: 'https://www2.law.umaryland.edu/marshall/usccr/documents/cr12p753.pdf',
      },
    ],
  },
};

/**
 * The decennial counts behind web figure D-01, copied from the published
 * `nationalPopulationTimeline` snapshot. States and DC; no Puerto Rico.
 */
export const CENSUS_SHARE_TIMELINE: DataCensusTimeline = {
  id: 'census-black-share-nation',
  title: 'Black share of the U.S. population at each census',
  caption:
    'From 757,208 Black residents in 1790 (92% enslaved under the Three-Fifths clause) to 41.1 million Black-alone residents in 2020, across Emancipation, the Great Migration out of the Jim Crow South, and recent return migration. Bars start at zero. The 1870 census is a known Southern undercount. From 2000 it counts "Black alone," because people could mark more than one race, so shares on either side of the gap are not measured the same way.',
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
      url: 'https://www.census.gov/data/datasets/2020/dec/2020-census-redistricting-summary-file-dataset.html',
    },
  ],
};

export function getDataPageModel(): DataPageModel {
  return {
    indicators: DATA_INDICATOR_FIXTURE_BUNDLE,
    census: CENSUS_SHARE_TIMELINE,
    exhibits: DOMAIN_RELATIONAL_EXHIBITS,
  };
}
