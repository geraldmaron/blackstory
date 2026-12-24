/**
 * Verified indicator snapshot for mobile `/data`: values match
 * `DATA_PAGE_INDICATOR_FIXTURE_BUNDLE` in `@repo/domain` statistics (verified 2026-12-23).
 * Bundled because mobile cannot import domain and api-public has no `/v1/data` yet.
 */
import type { DataCensusTimeline, DataIndicatorBundle, DataPageModel } from './types';

const FEDERAL_RESERVE_SCF = {
  label: 'Board of Governors of the Federal Reserve System, Survey of Consumer Finances',
  url: 'https://www.federalreserve.gov/econres/scfindex.htm',
} as const;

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

const CENSUS_HISTORICAL_HOUSING = {
  label: 'U.S. Census Bureau, Historical Census of Housing Tables (1900 to 2000) via IPUMS NHGIS',
  url: 'https://www.census.gov/data/tables/2000/dec/coh-ownershipbyrace.html',
} as const;

const CENSUS_HVS_TABLE_22 = {
  label:
    'U.S. Census Bureau, Current Population Survey / Housing Vacancy Survey, Annual Statistics 2025, Table 22',
  url: 'https://www.census.gov/housing/hvs/files/annual25/ann25t_22.xlsx',
} as const;

const USSC = {
  label: 'United States Sentencing Commission Quick Facts',
  url: 'https://www.ussc.gov/research/quick-facts',
} as const;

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

/** Same figures web `/data` shows when serving fixtures. */
export const DATA_INDICATOR_FIXTURE_BUNDLE: DataIndicatorBundle = {
  generatedAt: '2026-12-23T00:00:00.000Z',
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
    sources: [BJS_NPS, BJS_PRISONERS_TABLE_6],
  },
  // Six benchmark years in the strip; all 32 primary-verified rows (1900-2025) in View table.
  nationalHomeownership: {
    id: 'housing-national-homeownership-nation',
    title: 'Homeownership by householder race, United States',
    caption:
      'Decennial Census volumes and 100-percent summary files via IPUMS NHGIS (1900, 1930 to 2000), followed by Census CPS/HVS Annual Table 22 (2003 to 2025). Definitions shift across the century: through 1970, White includes Hispanic householders, and 1960 Black (38.4%) is the published Nonwhite rate; from 1980, White excludes Hispanic householders; from 2000 (decennial) and 2003 (CPS/HVS), both groups reflect single-race ("alone") reporting. The 2025 average covers eleven months, excluding October 2025 during the federal funding lapse.',
    geographyLabel: 'United States',
    unit: 'percent',
    series: [
      { id: 'black', label: 'Black householder' },
      { id: 'white_nh', label: 'White / White non-Hispanic householder' },
    ],
    points: [
      { period: '1900', values: { black: 21.7, white_nh: 49.8 } },
      { period: '1940', values: { black: 22.8, white_nh: 45.7 } },
      { period: '1970', values: { black: 41.5, white_nh: 65.4 } },
      { period: '2000', values: { black: 46.3, white_nh: 72.4 } },
      { period: '2016', values: { black: 41.6, white_nh: 71.9 } },
      { period: '2025', values: { black: 44.7, white_nh: 74.3 } },
    ],
    tablePoints: [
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
  },
  federalDrugSentences: {
    id: 'justice-ussc-crack-powder-nation',
    title: 'Federal cocaine trafficking sentences, crack vs powder',
    caption:
      'Average sentence in months for federal crack and powder cocaine trafficking, from U.S. Sentencing Commission Quick Facts. The Anti-Drug Abuse Act of 1986 set a 100-to-1 weight ratio between powder and crack, and the Fair Sentencing Act of 2010 cut it to 18-to-1. Overall averages are not controlled for drug weight: the statutory ratio applies per gram, while federal powder cases typically involve larger weights than crack cases. In USSC Quick Facts, Black defendants accounted for 73% of federal crack trafficking cases in FY2025 (and 77% to 83% in reported years from FY2016 to FY2024; FY2019 share not transcribed).',
    geographyLabel: 'United States (federal)',
    unit: 'months',
    series: [
      { id: 'crack', label: 'Crack cocaine' },
      { id: 'powder', label: 'Powder cocaine' },
    ],
    points: [
      { period: 'FY2014', values: { crack: 87, powder: 73 } },
      { period: 'FY2016', values: { crack: 79, powder: 70 } },
      { period: 'FY2020', values: { crack: 74, powder: 66 } },
      { period: 'FY2023', values: { crack: 60, powder: 68 } },
      { period: 'FY2024', values: { crack: 68, powder: 64 } },
      { period: 'FY2025', values: { crack: 70, powder: 68 } },
    ],
    tablePoints: [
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
  },
  // Values copied from `reference.statistical_observations` on 2026-12-10.
  lifeExpectancy: {
    id: 'health-nchs-life-expectancy-nation',
    title: 'Life expectancy at birth, 1900 to 2024',
    caption:
      'Years a newborn would live at the death rates of that year, from the National Center for Health Statistics. Before 1970 it published no figure for Black people alone, so the Black figure through 1960 is the one for everyone who was not White. From 2018 both figures are for non-Hispanic people of one race. Through 1928 the figures cover only the states that registered deaths. Six benchmark years from the full agency series are shown.',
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
    caption:
      'Deaths before age one per 1,000 live births, from the National Center for Health Statistics. Before 1933 the figures cover only the states in the birth-registration area. Before 1980 the race recorded is the child’s, and from 1980 it is the mother’s. Both groups include people of Hispanic origin. From 2017 each group counts only mothers who reported one race. Six benchmark years from the full agency series are shown.',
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
    caption:
      'Annual average unemployment rate, age 16 and over, from the Bureau of Labor Statistics Current Population Survey. Both Black and White series include people of Hispanic origin (unlike the non-Hispanic White series in the poverty and income figures below). The 2025 average covers eleven months, because the October survey was not taken during the federal shutdown. Six benchmark years from the full agency series are shown.',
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
    caption:
      "Share of people below the official poverty threshold, from the Census Bureau’s historical poverty tables. The figure starts in 1973, the first year with a White non-Hispanic rate. The Black column changes from 'Black' to 'Black alone' in 2002. Six benchmark years from the full agency series are shown.",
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
    caption:
      "Median household income in 2025 dollars, from Census Bureau historical income table H-5. The figure starts in 1972, the first year with a White non-Hispanic median. The Black column changes from 'Black' to 'Black alone' in 2002. Six benchmark years from the full agency series are shown.",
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
    caption:
      'Share of voting-age citizens who reported voting in each presidential election, from the Census Bureau’s Current Population Survey table A-1, with 2024 from the bureau’s tables for that election. Self-reported. The table has no citizen figures by race before 1980, so the figure starts there. The Census Bureau cautions that citizenship was not asked the same way before 1996, and that race categories changed in 2003. Six benchmark elections are drawn above (including 2012, when Black turnout exceeded White non-Hispanic turnout); View table lists every election from 1980 to 2024.',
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
  // Values copied from reference.statistical_observations on 2026-12-10; sorted by the 'before' value.
  southernRegistration: {
    id: 'vote-usccr-registration-south',
    title: 'Registration before and after the Voting Rights Act, ten Southern states',
    caption:
      "Percent of the voting-age nonwhite population registered, as the U.S. Commission on Civil Rights reported it in 1968. The 'before' figures date from 1962 to 1964 and the 'after' figures from 1966 to 1967, depending on the state; several 'after' figures are Voter Education Project estimates, and the report calls all of them estimates of uneven accuracy. Mississippi's 'after' figure assigns registrants of unknown race by formula; unadjusted, the report gives 41.1 percent. The table also lists Texas, which was not covered by Section 5 of the 1965 Act until 1975 and is left out here.",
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
      url: 'https://www.census.gov/data/datasets/2020/dec/2020-census-redistricting-summary-file-dataset.html',
    },
  ],
};

export function getDataPageModel(): DataPageModel {
  return {
    indicators: DATA_INDICATOR_FIXTURE_BUNDLE,
    census: CENSUS_SHARE_TIMELINE,
  };
}
