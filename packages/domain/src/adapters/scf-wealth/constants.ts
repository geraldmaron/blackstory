/**
 * Survey of Consumer Finances (SCF) Phase 1 national wealth ingest constants —
 * published bulletin / FEDS-note table references and metric ids.
 */

/** Registry homepage — cite on every published observation. */
export const SCF_HOMEPAGE_URL = 'https://www.federalreserve.gov/econres/scfindex.htm';

/**
 * The Fed's published file of survey medians by race: every wave since 1989, restated in the
 * newest wave's dollars. The fixture is generated from its Net_Worth column.
 */
export const SCF_MEDIAN_WEALTH_BY_RACE_TABLE_URL =
  'https://www.federalreserve.gov/econres/scf/dataviz/download/interactive_bulletin_charts_racecl4_median.csv';

/** The dollar year every value in the current fixture is stated in. */
export const PHASE1_SCF_WEALTH_DOLLAR_YEAR = 2025;

export const PHASE1_SCF_MEDIAN_WEALTH_BLACK_NATION_METRIC_ID = 'scf-median-wealth-black-nation';
export const PHASE1_SCF_MEDIAN_WEALTH_WHITE_NATION_METRIC_ID = 'scf-median-wealth-white-nation';

export const PHASE1_SCF_WEALTH_NATION_JURISDICTION_ID = 'nation:US';
export const PHASE1_SCF_WEALTH_BOUNDARY_VERSION = 'nation-2022';

export const PHASE1_SCF_WEALTH_DATASET_VINTAGE =
  'SCF triennial survey — median family net worth by race (2025 dollars, published summary file)';

/** Triennial SCF survey years with published race-stratified median net worth tables. */
export const PHASE1_SCF_WEALTH_TRIENNIAL_YEARS = [
  1989, 1992, 1995, 1998, 2001, 2004, 2007, 2010, 2013, 2016, 2019, 2022, 2025,
] as const;

export const SCF_MEDIAN_WEALTH_FIXTURE_FILENAME = 'scf-median-net-worth-by-race-1989-2025.csv';
