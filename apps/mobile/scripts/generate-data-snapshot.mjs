#!/usr/bin/env node
/**
 * Mobile `/data` snapshot generator and drift verifier.
 *
 * Reads:
 * - Canonical `@repo/domain/statistics` data-page series & Neo-voiced captions
 *   (`packages/domain/src/statistics/data-page-series.ts`)
 * - Frozen v5 relational evidence exhibits
 *   (`packages/domain/src/statistics/relational-evidence-exhibits.ts`)
 * - Committed primary agency CSVs (`packages/ops-data/fixtures/reference-indicators/`) for the
 *   5 CSV-backed national series (`lifeExpectancy`, `infantMortality`, `povertyRates`,
 *   `medianHouseholdIncome`, `presidentialTurnout`)
 *
 * Emits `src/features/data/data-snapshot.generated.ts` so `apps/mobile` stays 100% standalone
 * (zero runtime `@repo/domain/statistics` imports) while preventing drift against web `/data`
 * and primary committed CSVs. Also verifies the 2 warehouse-only series still held in
 * `indicator-snapshot.ts` (`unemploymentRates` and `southernRegistration`) against canonical
 * captions, state rosters, and committed USCCR observations.
 *
 * Usage:
 *   pnpm mobile:data             # regenerate in place + verify
 *   pnpm mobile:data:check       # verify zero drift across generated + manual series (exit 1 if stale)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  DATA_PAGE_INDICATOR_BUNDLE_SCHEMA_VERSION,
  DATA_PAGE_INDICATOR_FIXTURE_BUNDLE,
  WAREHOUSE_SERIES_CAPTIONS,
} from '../../../packages/domain/src/statistics/data-page-series.ts';
import {
  COCAINE_SENTENCING_EXHIBIT_FIXTURE,
  GREAT_MIGRATION_EXHIBIT_FIXTURE,
} from '../../../packages/domain/src/statistics/relational-evidence-exhibits.ts';
import { votingRightsPackets } from '../../../packages/ops-data/fixtures/theme-impact/voting-rights-packets.ts';

const here = dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = resolve(here, '../src/features/data/data-snapshot.generated.ts');
const INDICATOR_SNAPSHOT_PATH = resolve(here, '../src/features/data/indicator-snapshot.ts');
const CSV_DIR = resolve(here, '../../../packages/ops-data/fixtures/reference-indicators');

const NCHS_LIFE = {
  label: 'NCHS, Death rates and life expectancy at birth (data.cdc.gov dataset w9j2-ggv5)',
  url: 'https://data.cdc.gov/d/w9j2-ggv5',
};

const NCHS_LIFE_TABLES_2024 = {
  label: 'NCHS, United States Life Tables, 2024. National Vital Statistics Reports vol 75 no 5',
  url: 'https://www.cdc.gov/nchs/data/nvsr/nvsr75/nvsr75-05.pdf',
};

const NCHS_INFANT_DQS = {
  label:
    'NCHS Data Query System, infant mortality rates by race of mother, Linked Birth/Infant Death Data Set (data.cdc.gov dataset j7ym-uwqy)',
  url: 'https://data.cdc.gov/d/j7ym-uwqy',
};

const NCHS_INFANT_HUS = {
  label:
    'NCHS, Health, United States 2019, infant mortality rates by race of mother, Linked Birth/Infant Death Data Set (data.cdc.gov dataset nfuu-hu6j)',
  url: 'https://data.cdc.gov/d/nfuu-hu6j',
};

const NCHS_INFANT_1915 = {
  label:
    'NCHS, Infant Mortality Rates, by Race: United States, 1915-2013 (data.cdc.gov dataset ddsk-zebd)',
  url: 'https://data.cdc.gov/d/ddsk-zebd',
};

const CENSUS_POVERTY_TABLE_2 = {
  label: 'U.S. Census Bureau, Historical Poverty Tables: People, Table 2',
  url: 'https://www2.census.gov/programs-surveys/cps/tables/time-series/historical-poverty-people/hstpov2.xlsx',
};

const CENSUS_INCOME_TABLE_H5 = {
  label: 'U.S. Census Bureau, Historical Income Tables: Households, Table H-5',
  url: 'https://www2.census.gov/programs-surveys/cps/tables/time-series/historical-income-households/h05.xlsx',
};

const CENSUS_VOTING_TABLE_A1 = {
  label: 'U.S. Census Bureau, Voting and Registration Historical Time Series, Table A-1',
  url: 'https://www2.census.gov/programs-surveys/cps/tables/time-series/voting-historical-time-series/a1.xlsx',
};

const CENSUS_VOTING_2024_TABLE_4B = {
  label: 'U.S. Census Bureau, Voting and Registration in the Election of November 2024, Table 4b',
  url: 'https://www2.census.gov/programs-surveys/cps/tables/p20/587/vote04b_2024.xlsx',
};

function parseCsvRows(filename) {
  const fullPath = resolve(CSV_DIR, filename);
  const lines = readFileSync(fullPath, 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '' && !line.trimStart().startsWith('#'));
  if (lines.length < 2) {
    throw new Error(`Primary CSV ${filename} is empty or missing rows`);
  }
  const splitLine = (line) => {
    const cols = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
        continue;
      }
      if (ch === ',' && !inQuotes) {
        cols.push(current.trim());
        current = '';
        continue;
      }
      current += ch;
    }
    cols.push(current.trim());
    return cols;
  };
  const headers = splitLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = splitLine(line);
    return Object.fromEntries(headers.map((header, idx) => [header, values[idx] ?? '']));
  });
}

function requireBenchmarkPoints(byPeriod, periods, seriesLabel) {
  return periods.map((period) => {
    const values = byPeriod.get(period);
    if (!values) {
      throw new Error(`Missing benchmark period ${period} in primary CSV for ${seriesLabel}`);
    }
    for (const [key, val] of Object.entries(values)) {
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        throw new Error(`Non-numeric value for ${seriesLabel} ${period}.${key}`);
      }
    }
    return { period, values };
  });
}

function loadCsvBackedIndicators() {
  // 1. NCHS Life Expectancy at Birth (1900-2024)
  const lifeByYear = new Map();
  for (const row of parseCsvRows('nchs-life-expectancy-1900-2024.csv')) {
    lifeByYear.set(row.Year, { black: Number(row.Black), white: Number(row.White) });
  }
  const lifeExpectancy = {
    id: 'health-nchs-life-expectancy-nation',
    title: 'Life expectancy at birth, 1900 to 2024',
    caption: WAREHOUSE_SERIES_CAPTIONS.lifeExpectancy,
    geographyLabel: 'United States',
    unit: 'years',
    series: [
      { id: 'black', label: 'Black' },
      { id: 'white', label: 'White' },
    ],
    points: requireBenchmarkPoints(
      lifeByYear,
      ['1900', '1930', '1950', '1980', '2000', '2024'],
      'lifeExpectancy',
    ),
    sources: [NCHS_LIFE, NCHS_LIFE_TABLES_2024],
  };

  // 2. NCHS Infant Mortality (1915-2024)
  const infantByYear = new Map();
  for (const file of [
    'nchs-infant-mortality-by-race-1915-2013.csv',
    'nchs-infant-mortality-by-race-from-2014.csv',
  ]) {
    for (const row of parseCsvRows(file)) {
      const pair = infantByYear.get(row.Year) ?? {};
      const key = row.Race.toLowerCase();
      if (key === 'black' || key === 'white') {
        pair[key] = Number(row.RatePer1000LiveBirths);
      }
      infantByYear.set(row.Year, pair);
    }
  }
  const infantMortality = {
    id: 'health-nchs-infant-mortality-nation',
    title: 'Infant mortality, 1915 to 2024',
    caption: WAREHOUSE_SERIES_CAPTIONS.infantMortality,
    geographyLabel: 'United States',
    unit: 'per_1k',
    series: [
      { id: 'black', label: 'Black' },
      { id: 'white', label: 'White' },
    ],
    points: requireBenchmarkPoints(
      infantByYear,
      ['1915', '1940', '1960', '1980', '2000', '2024'],
      'infantMortality',
    ),
    sources: [NCHS_INFANT_DQS, NCHS_INFANT_HUS, NCHS_INFANT_1915],
  };

  // 3. Census Table 2 Poverty Rate (1973-2025 paired)
  const povertyByYear = new Map();
  for (const row of parseCsvRows('census-p2-poverty-rate-by-race-1959-2025.csv')) {
    const pair = povertyByYear.get(row.Year) ?? {};
    if (row.MetricId === 'census-p2-poverty-rate-black-nation') {
      pair.black = Number(row.PovertyRate);
    } else if (row.MetricId === 'census-p2-poverty-rate-white-nh-nation') {
      pair.white = Number(row.PovertyRate);
    }
    povertyByYear.set(row.Year, pair);
  }
  const povertyRates = {
    id: 'work-census-poverty-nation',
    title: 'Poverty rate, 1973 to 2025',
    caption: WAREHOUSE_SERIES_CAPTIONS.povertyRates,
    geographyLabel: 'United States',
    unit: 'percent',
    series: [
      { id: 'black', label: 'Black' },
      { id: 'white', label: 'White non-Hispanic' },
    ],
    points: requireBenchmarkPoints(
      povertyByYear,
      ['1973', '1985', '1995', '2005', '2015', '2025'],
      'povertyRates',
    ),
    sources: [CENSUS_POVERTY_TABLE_2],
  };

  // 4. Census Table H-5 Median Household Income (1972-2025 paired, 2025 constant dollars)
  const incomeByYear = new Map();
  for (const row of parseCsvRows('census-h5-median-hh-income-by-race-1967-2025.csv')) {
    const pair = incomeByYear.get(row.Year) ?? {};
    if (row.MetricId === 'census-h5-median-hh-income-black-nation') {
      pair.black = Number(row.MedianIncome2025Dollars);
    } else if (row.MetricId === 'census-h5-median-hh-income-white-nh-nation') {
      pair.white = Number(row.MedianIncome2025Dollars);
    }
    incomeByYear.set(row.Year, pair);
  }
  const medianHouseholdIncome = {
    id: 'work-census-median-income-nation',
    title: 'Median household income, 1972 to 2025',
    caption: WAREHOUSE_SERIES_CAPTIONS.medianHouseholdIncome,
    geographyLabel: 'United States',
    unit: 'usd',
    series: [
      { id: 'black', label: 'Black' },
      { id: 'white', label: 'White non-Hispanic' },
    ],
    points: requireBenchmarkPoints(
      incomeByYear,
      ['1972', '1985', '1995', '2005', '2015', '2025'],
      'medianHouseholdIncome',
    ),
    sources: [CENSUS_INCOME_TABLE_H5],
  };

  // 5. Census CPS Table A-1 / 2024 Table 4b Presidential Citizen Turnout (1980-2024 paired)
  const turnoutByYear = new Map();
  for (const row of parseCsvRows('cps-presidential-citizen-turnout-by-race-1964-2024.csv')) {
    if (row.black_citizen_pct !== '' && row.white_non_hispanic_citizen_pct !== '') {
      turnoutByYear.set(row.year, {
        black: Number(row.black_citizen_pct),
        white_nh: Number(row.white_non_hispanic_citizen_pct),
      });
    }
  }
  const allTurnoutYears = [...turnoutByYear.keys()].sort((a, b) => Number(a) - Number(b));
  const presidentialTurnout = {
    id: 'vote-cps-turnout-nation',
    title: 'Turnout in presidential elections, 1980 to 2024',
    caption: WAREHOUSE_SERIES_CAPTIONS.presidentialTurnout,
    geographyLabel: 'United States',
    unit: 'percent',
    series: [
      { id: 'black', label: 'Black' },
      { id: 'white_nh', label: 'White non-Hispanic' },
    ],
    points: requireBenchmarkPoints(
      turnoutByYear,
      ['1980', '1992', '2008', '2012', '2020', '2024'],
      'presidentialTurnout',
    ),
    tablePoints: requireBenchmarkPoints(
      turnoutByYear,
      allTurnoutYears,
      'presidentialTurnout.tablePoints',
    ),
    sources: [CENSUS_VOTING_TABLE_A1, CENSUS_VOTING_2024_TABLE_4B],
  };

  return {
    lifeExpectancy,
    infantMortality,
    povertyRates,
    medianHouseholdIncome,
    presidentialTurnout,
  };
}

function pickBenchmarkPoints(points, periods) {
  const byPeriod = new Map(points.map((pt) => [pt.period, pt]));
  const picked = [];
  for (const period of periods) {
    const hit = byPeriod.get(period);
    if (hit) picked.push(hit);
  }
  return picked.length > 0 ? picked : points.slice(0, 6);
}

function adaptGroupedSeries(series, benchmarkPeriods) {
  const cleanDefs = series.series.map((def) => ({ id: def.id, label: def.label }));
  const points = benchmarkPeriods
    ? pickBenchmarkPoints(series.points, benchmarkPeriods)
    : series.points;
  const includeTablePoints = Boolean(benchmarkPeriods && series.points.length > points.length);
  return {
    id: series.id,
    title: series.title,
    caption: series.caption,
    geographyLabel: series.geographyLabel,
    unit: series.unit,
    series: cleanDefs,
    points,
    ...(includeTablePoints ? { tablePoints: series.points } : {}),
    sources: series.sources,
  };
}

function adaptExhibitMeta(exhibit) {
  return {
    schemaVersion: exhibit.schemaVersion,
    exhibitId: exhibit.exhibitId,
    slug: exhibit.slug,
    themeId: exhibit.themeId,
    title: exhibit.title,
    subtitle: exhibit.subtitle,
    framingNote: exhibit.framingNote,
    contentHash: exhibit.contentHash,
    coverageCells: Object.entries(exhibit.coverageManifest.cells).map(([id, status]) => ({
      id,
      status,
      ...(exhibit.coverageManifest.notes?.[id] ? { note: exhibit.coverageManifest.notes[id] } : {}),
    })),
    studies: exhibit.studies.map((study) => ({
      id: study.id,
      citationShort: study.citationShort,
      title: study.title,
      identificationStrategy: study.identificationStrategy,
      clearsCausalGate: study.clearsCausalGate,
      sampleUniverse: study.sampleUniverse,
      limitations: [...study.limitations],
      ...(study.rivalContextNote ? { rivalContextNote: study.rivalContextNote } : {}),
      sourceUrl: study.sourceUrl,
    })),
    citations: exhibit.citations.map((citation) => ({
      id: citation.id,
      label: citation.label,
      url: citation.url,
      citationKind: citation.citationKind,
    })),
  };
}

export function renderMobileDataSnapshot() {
  const b = DATA_PAGE_INDICATOR_FIXTURE_BUNDLE;
  if (
    !b.wealthTrend ||
    !b.wealthRatioLongArc ||
    !b.nationalHomeownershipLongArc ||
    !b.maternalMortality ||
    !b.blackFarmOperators ||
    !b.highSchoolCompletion ||
    !b.bachelorsAttainment ||
    !b.blackMembersOfCongress
  ) {
    throw new Error('DATA_PAGE_INDICATOR_FIXTURE_BUNDLE is missing required national series');
  }

  const csvSeries = loadCsvBackedIndicators();

  const domainIndicators = {
    bundleSchemaVersion: DATA_PAGE_INDICATOR_BUNDLE_SCHEMA_VERSION,
    generatedAt: '2026-12-26T00:00:00.000Z',
    wealthComparison: {
      id: b.wealthComparison.id,
      title: b.wealthComparison.title,
      caption: b.wealthComparison.caption,
      geographyLabel: b.wealthComparison.geographyLabel,
      referencePeriod: b.wealthComparison.referencePeriod,
      primary: b.wealthComparison.primary,
      comparison: b.wealthComparison.comparison,
      ratioLabel: b.wealthComparison.ratioLabel,
      ratioValue: b.wealthComparison.ratioValue,
      sources: b.wealthComparison.sources,
    },
    wealthTrend: adaptGroupedSeries(b.wealthTrend, [
      '1989',
      '1998',
      '2007',
      '2013',
      '2022',
      '2025',
    ]),
    wealthRatioLongArc: adaptGroupedSeries(b.wealthRatioLongArc, [
      '1860',
      '1870',
      '1900',
      '1950',
      '1983',
      '2019',
    ]),
    imprisonmentComparison: {
      id: b.imprisonmentComparison.id,
      title: b.imprisonmentComparison.title,
      caption: b.imprisonmentComparison.caption,
      geographyLabel: b.imprisonmentComparison.geographyLabel,
      referencePeriod: b.imprisonmentComparison.referencePeriod,
      primary: b.imprisonmentComparison.primary,
      comparison: b.imprisonmentComparison.comparison,
      ratioLabel: b.imprisonmentComparison.ratioLabel,
      ratioValue: b.imprisonmentComparison.ratioValue,
      sources: b.imprisonmentComparison.sources,
    },
    nationalHomeownership: adaptGroupedSeries(b.nationalHomeownershipLongArc, [
      '1900',
      '1940',
      '1970',
      '2000',
      '2016',
      '2025',
    ]),
    hmdaDenialRates: adaptGroupedSeries(b.hmdaDenialRates),
    federalDrugSentences: adaptGroupedSeries(b.federalDrugSentences, [
      'FY2014',
      'FY2016',
      'FY2020',
      'FY2023',
      'FY2024',
      'FY2025',
    ]),
    maternalMortality: adaptGroupedSeries(b.maternalMortality),
    blackFarmOperators: adaptGroupedSeries(b.blackFarmOperators, [
      '1900',
      '1920',
      '1950',
      '1969',
      '1997',
      '2022',
    ]),
    highSchoolCompletion: adaptGroupedSeries(b.highSchoolCompletion, [
      '1940',
      '1960',
      '1980',
      '2000',
      '2015',
      '2023',
    ]),
    bachelorsAttainment: adaptGroupedSeries(b.bachelorsAttainment, [
      '1940',
      '1960',
      '1980',
      '2000',
      '2015',
      '2023',
    ]),
    blackMembersOfCongress: adaptGroupedSeries(b.blackMembersOfCongress, [
      '1875',
      '1901',
      '1929',
      '1969',
      '1995',
      '2025',
    ]),
    lifeExpectancy: csvSeries.lifeExpectancy,
    infantMortality: csvSeries.infantMortality,
    povertyRates: csvSeries.povertyRates,
    medianHouseholdIncome: csvSeries.medianHouseholdIncome,
    presidentialTurnout: csvSeries.presidentialTurnout,
  };

  const warehouseCaptions = {
    lifeExpectancy: WAREHOUSE_SERIES_CAPTIONS.lifeExpectancy,
    infantMortality: WAREHOUSE_SERIES_CAPTIONS.infantMortality,
    unemploymentRates: WAREHOUSE_SERIES_CAPTIONS.unemploymentRates,
    povertyRates: WAREHOUSE_SERIES_CAPTIONS.povertyRates,
    medianHouseholdIncome: WAREHOUSE_SERIES_CAPTIONS.medianHouseholdIncome,
    presidentialTurnout: WAREHOUSE_SERIES_CAPTIONS.presidentialTurnout,
    southernRegistration: WAREHOUSE_SERIES_CAPTIONS.southernRegistration,
  };

  const gm = GREAT_MIGRATION_EXHIBIT_FIXTURE;
  const cs = COCAINE_SENTENCING_EXHIBIT_FIXTURE;

  const exhibits = {
    greatMigration: {
      ...adaptExhibitMeta(gm),
      payload: {
        regionalShares: gm.payload.regionalShares.map((pt) => ({
          decade: pt.decade,
          totalBlackPopulation: pt.totalBlackPopulation,
          southPct: pt.southPct,
          northeastPct: pt.northeastPct,
          midwestPct: pt.midwestPct,
          westPct: pt.westPct,
          ...(pt.seamNote ? { seamNote: pt.seamNote } : {}),
        })),
        confederateStockParadox: {
          grewCount1910To1960: gm.payload.confederateStockParadox.grewCount1910To1960,
          totalConfederateStates: gm.payload.confederateStockParadox.totalConfederateStates,
          explanation: gm.payload.confederateStockParadox.explanation,
        },
        stateTrajectories: gm.payload.stateTrajectories.map((row) => ({
          stateName: row.stateName,
          role: row.role,
          black1910: row.black1910,
          black1970: row.black1970,
          black2020: row.black2020,
          shareOfState1910Pct: row.shareOfState1910Pct,
          shareOfState1970Pct: row.shareOfState1970Pct,
        })),
        regimeSeams: gm.payload.regimeSeams.map((seam) => ({
          id: seam.id,
          spanLabel: seam.spanLabel,
          status: seam.status,
          detail: seam.detail,
        })),
      },
    },
    cocaineSentencing: {
      ...adaptExhibitMeta(cs),
      payload: {
        statutoryCliffs: cs.payload.statutoryCliffs.map((row) => ({
          weightGrams: row.quantityGrams,
          crackFloor1986Years: row.crack1986Months / 12,
          powderFloor1986Years: row.powder1986Months / 12,
          crackFloor2010Years: row.crack2010Months / 12,
          powderFloor2010Years: row.powder2010Months / 12,
        })),
        custodyHeadcountShares: cs.payload.custodyHeadcountShares.map((row) => ({
          year: row.year,
          federalTotal: row.federalTotal,
          stateTotal: row.stateTotal,
          federalSharePct: row.federalSharePct,
          stateSharePct: row.stateSharePct,
          federalBlack: row.federalBlack,
          stateBlack: row.stateBlack,
          federalShareOfBlackPrisonersPct: row.federalShareOfBlackPrisonersPct,
          stateShareOfBlackPrisonersPct: row.stateShareOfBlackPrisonersPct,
          sourceTable: row.sourceTable,
        })),
        usscQuickFacts: cs.payload.usscQuickFacts.map((row) => ({
          fiscalYear: row.fiscalYear,
          crackAverageSentenceMonths: row.crackAverageSentenceMonths,
          powderAverageSentenceMonths: row.powderAverageSentenceMonths,
          crackBlackDefendantSharePct: row.crackBlackDefendantSharePct,
        })),
        jurisdictionComparators: cs.payload.jurisdictionComparators.map((row) => ({
          id: row.id,
          jurisdictionLabel: row.jurisdictionLabel,
          authorityLevel: row.authorityLevel,
          ruleSummary: row.ruleSummary,
          ratioOrCaveatBadge: row.ratioOrCaveatBadge,
          citation: row.citation,
        })),
      },
    },
  };

  const rendered =
    `// AUTO-GENERATED by apps/mobile/scripts/generate-data-snapshot.mjs - DO NOT EDIT BY HAND.\n` +
    `// Sources: packages/domain/src/statistics/{data-page-series,relational-evidence-exhibits}.ts\n` +
    `//          packages/ops-data/fixtures/reference-indicators/*.csv\n` +
    `import type { RelationalEvidenceExhibitsModel } from './types';\n\n` +
    `export const DOMAIN_DATA_INDICATORS = ${JSON.stringify(domainIndicators, null, 2)} as const;\n\n` +
    `export const DOMAIN_WAREHOUSE_CAPTIONS = ${JSON.stringify(warehouseCaptions, null, 2)} as const;\n\n` +
    `export const DOMAIN_RELATIONAL_EXHIBITS: RelationalEvidenceExhibitsModel = ${JSON.stringify(exhibits, null, 2)};\n`;

  if (rendered.includes('\u2014')) {
    throw new Error('Generated mobile data snapshot contains an em dash (U+2014).');
  }
  return { rendered, csvSeries };
}

const EXPECTED_USCCR_STATES = [
  'Alabama',
  'Arkansas',
  'Florida',
  'Georgia',
  'Louisiana',
  'Mississippi',
  'North Carolina',
  'South Carolina',
  'Tennessee',
  'Virginia',
];

/**
 * Verifies the live `DATA_INDICATOR_FIXTURE_BUNDLE` in `indicator-snapshot.ts` so neither
 * the 5 CSV-sourced series nor the 2 warehouse-only series (`unemploymentRates`,
 * `southernRegistration`) can silently drift from committed repo sources and canonical captions.
 */
async function verifyIndicatorSnapshotDrift(csvSeries) {
  const mod = await import(`${pathToFileURL(INDICATOR_SNAPSHOT_PATH).href}?t=${Date.now()}`);
  const bundle = mod.DATA_INDICATOR_FIXTURE_BUNDLE;
  if (!bundle) {
    throw new Error(`DATA_INDICATOR_FIXTURE_BUNDLE not exported from ${INDICATOR_SNAPSHOT_PATH}`);
  }
  if (JSON.stringify(bundle).includes('\u2014')) {
    throw new Error(`indicator-snapshot.ts contains an em dash (U+2014).`);
  }

  // 1. Verify all 5 CSV-sourced series on the exported bundle match the primary CSVs verbatim.
  for (const key of [
    'lifeExpectancy',
    'infantMortality',
    'povertyRates',
    'medianHouseholdIncome',
    'presidentialTurnout',
  ]) {
    if (JSON.stringify(bundle[key]) !== JSON.stringify(csvSeries[key])) {
      throw new Error(
        `indicator-snapshot.ts "${key}" drifted from primary CSVs in packages/ops-data/fixtures/reference-indicators/`,
      );
    }
  }

  // 2. Verify southernRegistration against USCCR 1968 committed observations + state roster.
  const south = bundle.southernRegistration;
  if (south.caption !== WAREHOUSE_SERIES_CAPTIONS.southernRegistration) {
    throw new Error('indicator-snapshot.ts southernRegistration caption drifted from @repo/domain');
  }
  const stateNames = south.points.map((pt) => pt.period).sort();
  if (JSON.stringify(stateNames) !== JSON.stringify(EXPECTED_USCCR_STATES)) {
    throw new Error(
      `southernRegistration states drifted: expected ${EXPECTED_USCCR_STATES.join(', ')}`,
    );
  }
  const beforeValues = south.points.map((pt) => pt.values.before);
  for (let i = 1; i < beforeValues.length; i += 1) {
    if (beforeValues[i] < beforeValues[i - 1]) {
      throw new Error('southernRegistration points must stay sorted ascending by before value');
    }
  }
  for (const pt of south.points) {
    const before = pt.values.before;
    const after = pt.values.after;
    if (
      typeof before !== 'number' ||
      typeof after !== 'number' ||
      before <= 0 ||
      after <= before ||
      after > 100
    ) {
      throw new Error(`Invalid southernRegistration pair on ${pt.period}: ${JSON.stringify(pt)}`);
    }
  }
  const q12Obs = votingRightsPackets.flatMap((packet) => packet.observations ?? []);
  const ms1964 = q12Obs.find(
    (obs) => obs.observationId === 'usccr-black-registration-rate-state:state:28:1964',
  );
  const ms1967 = q12Obs.find(
    (obs) => obs.observationId === 'usccr-black-registration-rate-state:state:28:1967',
  );
  const msPoint = south.points.find((pt) => pt.period === 'Mississippi');
  if (
    !ms1964 ||
    !ms1967 ||
    !msPoint ||
    msPoint.values.before !== ms1964.estimate ||
    msPoint.values.after !== ms1967.estimate
  ) {
    throw new Error(
      `southernRegistration Mississippi row (${JSON.stringify(msPoint?.values)}) drifted from USCCR observations (${ms1964?.estimate}, ${ms1967?.estimate})`,
    );
  }

  // 3. Verify unemploymentRates (warehouse-only BLS LNS14000006/LNS14000003) integrity & caption.
  const unemp = bundle.unemploymentRates;
  if (unemp.caption !== WAREHOUSE_SERIES_CAPTIONS.unemploymentRates) {
    throw new Error('indicator-snapshot.ts unemploymentRates caption drifted from @repo/domain');
  }
  const expectedPeriods = ['1972', '1985', '1995', '2005', '2015', '2025'];
  const actualPeriods = unemp.points.map((pt) => pt.period);
  if (JSON.stringify(actualPeriods) !== JSON.stringify(expectedPeriods)) {
    throw new Error(
      `unemploymentRates benchmark periods drifted: expected ${expectedPeriods.join(', ')}, got ${actualPeriods.join(', ')}`,
    );
  }
  if (!unemp.title.includes(expectedPeriods[0]) || !unemp.title.includes(expectedPeriods.at(-1))) {
    throw new Error(`unemploymentRates title "${unemp.title}" does not match period span`);
  }
  for (const pt of unemp.points) {
    const black = pt.values.black;
    const white = pt.values.white;
    if (
      typeof black !== 'number' ||
      typeof white !== 'number' ||
      black <= 0 ||
      white <= 0 ||
      black >= 50 ||
      white >= 50 ||
      black <= white
    ) {
      throw new Error(`Invalid unemploymentRates benchmark on ${pt.period}: ${JSON.stringify(pt)}`);
    }
  }
}

async function main() {
  const checkOnly = process.argv.includes('--check');
  const { rendered: next, csvSeries } = renderMobileDataSnapshot();

  if (checkOnly) {
    const existing = existsSync(OUTPUT_PATH) ? readFileSync(OUTPUT_PATH, 'utf8') : null;
    if (existing !== next) {
      console.error(
        `Mobile data snapshot is out of date: ${OUTPUT_PATH}\n` +
          `Run "pnpm mobile:data" and commit the result.`,
      );
      process.exit(1);
    }
    await verifyIndicatorSnapshotDrift(csvSeries);
    console.log(
      'Mobile data snapshot: no drift (domain series, 5 primary CSV series, 2 warehouse series, and v5 exhibits verified).',
    );
    return;
  }

  mkdirSync(dirname(OUTPUT_PATH), { recursive: true });
  writeFileSync(OUTPUT_PATH, next, 'utf8');
  await verifyIndicatorSnapshotDrift(csvSeries);
  console.log(`Wrote ${OUTPUT_PATH}`);
}

const isEntrypoint = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  await main();
}
