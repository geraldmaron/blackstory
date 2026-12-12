/**
 * NCHS infant mortality rates by race, United States, every year from 1915.
 *
 * Sources, all NCHS open datasets (public domain). Deaths under one year of age per 1,000 live
 * births.
 * - 1915 to 2013: "Infant Mortality Rates, by Race: United States, 1915-2013"
 *   (https://data.cdc.gov/d/ddsk-zebd). NCHS stopped this dataset at 2013.
 * - 2014 to 2016: the Health, United States 2019 table of the linked birth and infant death file
 *   (https://data.cdc.gov/d/nfuu-hu6j), rows by race of mother, bridged race.
 * - From 2017: the NCHS Data Query System table of the same linked file
 *   (https://data.cdc.gov/d/j7ym-uwqy), "Black only" and "White only", single race of mother.
 *
 * The later rows are race of mother whatever her Hispanic origin, the basis the first dataset ends
 * on, and for 2011 to 2013 the linked-file table agrees with the first dataset to the one decimal
 * it prints. From 2017 a mother who reported more than one race is in neither group; before that
 * she was bridged to one. metadata.raceClassification says which applies.
 *
 * NOTHING HERE IS TYPED BY HAND. `--refresh-fixture` fetches each dataset's own API response and
 * writes the two fixture CSVs from them; the ingest then reads those fixtures. The life expectancy ingest
 * beside this one shipped values typed from memory and eleven of twenty were wrong, which is why
 * this one cannot be run any other way.
 *
 * THE SEAM NCHS STATES, verbatim from the dataset's description: "All birth data by race before
 * 1980 are based on race of the child; starting in 1980, birth data by race are based on race of
 * the mother. Birth data are used to calculate infant mortality rate." Every observation carries
 * which basis applies in metadata.raceBasis, and any surface showing 1979 beside 1980 must say so.
 *
 * The dataset spells the race "Black " with a trailing space on its 2013 row. Values are trimmed;
 * an unknown race label is rejected, not guessed at.
 *
 * Metrics:
 * - nchs-infant-mortality-black-nation
 * - nchs-infant-mortality-white-nation
 *
 * Usage (repo root):
 *   # Regenerate the fixtures from the API (network; writes the CSVs only)
 *   node --conditions development --import tsx \
 *     packages/ops-data/scripts/ingest-nchs-infant-mortality.ts --refresh-fixture
 *   # Dry run (default): parse the fixture and report
 *   node --conditions development --import tsx packages/ops-data/scripts/ingest-nchs-infant-mortality.ts
 *   # Apply
 *   set -a && . apps/web/.env.local && set +a
 *   DRY_RUN=0 INGEST_NCHS_INFANT_MORTALITY_APPLY=1 node --conditions development --import tsx \
 *     packages/ops-data/scripts/ingest-nchs-infant-mortality.ts
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { normalizePgConnectionString } from './lib/pg-connection.ts';

const here = dirname(fileURLToPath(import.meta.url));
const FIXTURE_PATH = join(
  here,
  '../fixtures/reference-indicators/nchs-infant-mortality-by-race-1915-2013.csv',
);
const DATASET_NAME =
  'NCHS, Infant Mortality Rates, by Race: United States, 1915-2013 (data.cdc.gov dataset ddsk-zebd)';
const DATASET_URL = 'https://data.cdc.gov/d/ddsk-zebd';
const DATASET_API = 'https://data.cdc.gov/resource/ddsk-zebd.json?$limit=5000';
/** Rows after the first dataset ends. No end year in the name: it grows at each refresh. */
const LATER_FIXTURE_PATH = join(
  here,
  '../fixtures/reference-indicators/nchs-infant-mortality-by-race-from-2014.csv',
);
const HUS_DATASET = {
  name: 'NCHS, Health, United States 2019, infant mortality rates by race of mother, Linked Birth/Infant Death Data Set (data.cdc.gov dataset nfuu-hu6j)',
  url: 'https://data.cdc.gov/d/nfuu-hu6j',
  api: 'https://data.cdc.gov/resource/nfuu-hu6j.json?$limit=50000',
  vintage: 'Health, United States, 2019',
} as const;
const DQS_DATASET = {
  name: 'NCHS Data Query System, infant mortality rates by race of mother, Linked Birth/Infant Death Data Set (data.cdc.gov dataset j7ym-uwqy)',
  url: 'https://data.cdc.gov/d/j7ym-uwqy',
  api: 'https://data.cdc.gov/resource/j7ym-uwqy.json?$limit=50000',
  vintage: 'NCHS Data Query System',
} as const;
/** The first year the later fixture carries, and the first it takes from the Data Query System. */
const LATER_FIRST_YEAR = 2014;
const SINGLE_RACE_FIRST_YEAR = 2017;
/** The dataset's own description, verbatim. */
const NCHS_RACE_BASIS_NOTE =
  'All birth data by race before 1980 are based on race of the child; starting in 1980, birth data by race are based on race of the mother. Birth data are used to calculate infant mortality rate.';

const METRIC_IDS = {
  Black: 'nchs-infant-mortality-black-nation',
  White: 'nchs-infant-mortality-white-nation',
} as const;
type Race = keyof typeof METRIC_IDS;

export type InfantMortalityRow = {
  readonly year: number;
  readonly race: Race;
  readonly rate: number;
};

/** Parses the dataset's rows. Trims the race, and rejects anything it does not recognize. */
export function parseDatasetRows(rows: readonly Record<string, unknown>[]): {
  readonly parsed: readonly InfantMortalityRow[];
  readonly rejected: readonly string[];
} {
  const parsed: InfantMortalityRow[] = [];
  const rejected: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const race = String(row.race ?? '').trim();
    const year = Number(row.year);
    const rate = Number(row.infant_mortality_rate);
    if (race !== 'Black' && race !== 'White') {
      rejected.push(`unknown race "${String(row.race)}" in ${String(row.year)}`);
      continue;
    }
    if (!Number.isInteger(year) || year < 1915 || year > 2013) {
      rejected.push(`year out of range: ${String(row.year)}`);
      continue;
    }
    if (!Number.isFinite(rate) || rate <= 0) {
      rejected.push(`${race} ${year}: no usable rate`);
      continue;
    }
    const key = `${race}|${year}`;
    if (seen.has(key)) {
      rejected.push(`${race} ${year}: duplicate row`);
      continue;
    }
    seen.add(key);
    parsed.push({ year, race, rate });
  }
  parsed.sort((a, b) => a.year - b.year || a.race.localeCompare(b.race));
  return { parsed, rejected };
}

const LATER_RACE_LABELS: Readonly<Record<string, Race>> = {
  'Black or African American': 'Black',
  White: 'White',
  'Black only': 'Black',
  'White only': 'White',
};

/**
 * Rows from 2014: Health, United States for the bridged-race years and the Data Query System from
 * 2017. Other groups in those tables are passed over. A year short of either race, or a rate that
 * is not a number, is rejected, so a renamed column fails loudly instead of leaving a gap.
 */
export function parseLaterDatasetRows(
  husRows: readonly Record<string, unknown>[],
  dqsRows: readonly Record<string, unknown>[],
): { readonly parsed: readonly InfantMortalityRow[]; readonly rejected: readonly string[] } {
  const candidates = [
    ...husRows
      .filter((r) => r.stub_name === 'Race' && r.unit === 'Infant deaths per 1,000 live births')
      .map((r) => ({ year: Number(r.year), label: String(r.stub_label), rate: Number(r.estimate) }))
      .filter((r) => r.year >= LATER_FIRST_YEAR && r.year < SINGLE_RACE_FIRST_YEAR),
    ...dqsRows
      .filter((r) => r.group === 'Maternal race' && r.subtopic === 'All infant deaths')
      .map((r) => ({
        year: Number(r.time_period),
        label: String(r.subgroup),
        rate: Number(r.estimate),
      }))
      .filter((r) => r.year >= SINGLE_RACE_FIRST_YEAR),
  ];
  const parsed: InfantMortalityRow[] = [];
  const rejected: string[] = [];
  const seen = new Set<string>();
  for (const { year, label, rate } of candidates) {
    const race = LATER_RACE_LABELS[label];
    if (!race) continue;
    const key = `${race}|${year}`;
    if (!Number.isFinite(rate) || rate <= 0) rejected.push(`${race} ${year}: no usable rate`);
    else if (seen.has(key)) rejected.push(`${race} ${year}: duplicate row`);
    else {
      seen.add(key);
      parsed.push({ year, race, rate });
    }
  }
  const lastYear = Math.max(LATER_FIRST_YEAR - 1, ...parsed.map((r) => r.year));
  for (let year = LATER_FIRST_YEAR; year <= lastYear; year += 1) {
    for (const race of ['Black', 'White'] as const) {
      if (!seen.has(`${race}|${year}`)) rejected.push(`${race} ${year}: missing`);
    }
  }
  if (parsed.length === 0) rejected.push('no rows from 2014 on');
  parsed.sort((a, b) => a.year - b.year || a.race.localeCompare(b.race));
  return { parsed, rejected };
}

export function toFixtureCsv(rows: readonly InfantMortalityRow[]): string {
  return (
    ['Year,Race,RatePer1000LiveBirths', ...rows.map((r) => `${r.year},${r.race},${r.rate}`)].join(
      '\n',
    ) + '\n'
  );
}

export function parseFixtureCsv(csv: string): readonly InfantMortalityRow[] {
  const [header, ...lines] = csv.trim().split('\n');
  if (header !== 'Year,Race,RatePer1000LiveBirths') throw new Error('unexpected fixture header');
  return lines.map((line, index) => {
    const [year, race, rate] = line.split(',');
    if ((race !== 'Black' && race !== 'White') || !Number.isFinite(Number(rate))) {
      throw new Error(`fixture row ${index + 2} is malformed: ${line}`);
    }
    return { year: Number(year), race, rate: Number(rate) };
  });
}

/** Race of the child through 1979, race of the mother from 1980: the seam NCHS states. */
export function raceBasis(year: number): 'race of child' | 'race of mother' {
  return year < 1980 ? 'race of child' : 'race of mother';
}

/** Which dataset a year comes from, and what is stored about it. */
export function sourceFor(year: number): {
  readonly name: string;
  readonly url: string;
  readonly vintage: string;
  readonly raceClassification?: 'bridged race' | 'single race';
} {
  if (year < LATER_FIRST_YEAR) {
    return { name: DATASET_NAME, url: DATASET_URL, vintage: '1915-2013' };
  }
  return year < SINGLE_RACE_FIRST_YEAR
    ? { ...HUS_DATASET, raceClassification: 'bridged race' }
    : { ...DQS_DATASET, raceClassification: 'single race' };
}

async function fetchRows(api: string): Promise<Record<string, unknown>[]> {
  const response = await fetch(api, { headers: { 'User-Agent': 'research-ingest' } });
  if (!response.ok) throw new Error(`dataset fetch failed: ${response.status} ${api}`);
  return (await response.json()) as Record<string, unknown>[];
}

async function refreshFixture(): Promise<void> {
  const later = parseLaterDatasetRows(
    await fetchRows(HUS_DATASET.api),
    await fetchRows(DQS_DATASET.api),
  );
  if (later.rejected.length > 0) throw new Error(`later rows: ${later.rejected.join('; ')}`);
  const { parsed, rejected } = parseDatasetRows(await fetchRows(DATASET_API));
  for (const line of rejected) console.warn(`rejected: ${line}`);
  writeFileSync(FIXTURE_PATH, toFixtureCsv(parsed));
  console.log(`Wrote ${parsed.length} rows to ${FIXTURE_PATH}`);
  writeFileSync(LATER_FIXTURE_PATH, toFixtureCsv(later.parsed));
  console.log(`Wrote ${later.parsed.length} rows to ${LATER_FIXTURE_PATH}`);
}

async function main(): Promise<void> {
  if (process.argv.includes('--refresh-fixture')) return refreshFixture();
  // Each row carries the hash of the fixture it came from, so an unchanged fixture rewrites nothing.
  const rows = [FIXTURE_PATH, LATER_FIXTURE_PATH].flatMap((path) => {
    const csv = readFileSync(path, 'utf8');
    const contentHash = createHash('sha256').update(csv).digest('hex');
    return parseFixtureCsv(csv).map((row) => ({ ...row, contentHash }));
  });
  const apply =
    process.env.DRY_RUN === '0' && process.env.INGEST_NCHS_INFANT_MORTALITY_APPLY === '1';
  console.log(
    JSON.stringify(
      {
        apply,
        rows: rows.length,
        years: [rows[0]?.year, rows[rows.length - 1]?.year],
        byRace: {
          Black: rows.filter((r) => r.race === 'Black').length,
          White: rows.filter((r) => r.race === 'White').length,
        },
        sources: [DATASET_URL, HUS_DATASET.url, DQS_DATASET.url],
      },
      null,
      2,
    ),
  );
  if (!apply) {
    console.log('Dry run. Set DRY_RUN=0 INGEST_NCHS_INFANT_MORTALITY_APPLY=1 to write.');
    return;
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  const pool = new pg.Pool(normalizePgConnectionString(url));
  const client = await pool.connect();
  const retrievedAt = new Date().toISOString();
  try {
    await client.query('BEGIN');
    for (const [race, metricId] of Object.entries(METRIC_IDS)) {
      await client.query(
        `INSERT INTO reference.statistical_series
           (metric_id, metric_definition, universe, unit, source_dataset, source_table,
            source_variable, geography_type, estimate_type, period_type,
            external_data_source_id, theme, metadata)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'nation','rate','annual',NULL,'health',$8::jsonb)
         ON CONFLICT (metric_id) DO UPDATE SET
           metric_definition = EXCLUDED.metric_definition, universe = EXCLUDED.universe,
           unit = EXCLUDED.unit, source_dataset = EXCLUDED.source_dataset,
           source_table = EXCLUDED.source_table, source_variable = EXCLUDED.source_variable,
           metadata = EXCLUDED.metadata, updated_at = now()`,
        [
          metricId,
          `Infant mortality rate, ${race} infants, United States`,
          'Live births, by race (race of child through 1979, race of mother from 1980)',
          'per_1000_live_births',
          'nchs-infant-mortality-by-race',
          `${DATASET_NAME}; from 2014, ${HUS_DATASET.name}; from 2017, ${DQS_DATASET.name}`,
          'infant_mortality_rate',
          JSON.stringify({
            raceBasisNote: NCHS_RACE_BASIS_NOTE,
            dataset: DATASET_URL,
            laterDatasets: [HUS_DATASET.url, DQS_DATASET.url],
          }),
        ],
      );
    }
    let written = 0;
    for (const row of rows) {
      const metricId = METRIC_IDS[row.race];
      const source = sourceFor(row.year);
      // A row whose fixture has not changed keeps its stored retrieval date.
      const result = await client.query(
        `INSERT INTO reference.statistical_observations AS o
           (id, metric_id, jurisdiction_id, boundary_version, reference_period, dataset_vintage,
            estimate, margin_of_error, race_ethnicity_slice, status, source, source_url,
            retrieved_at, content_hash, metadata)
         VALUES ($1,$2,'nation:US','2020',$3,$4,$5,NULL,NULL,'observed',$6,$7,$8::timestamptz,$9,$10::jsonb)
         ON CONFLICT (id) DO UPDATE SET
           estimate = EXCLUDED.estimate, dataset_vintage = EXCLUDED.dataset_vintage,
           source = EXCLUDED.source, source_url = EXCLUDED.source_url,
           content_hash = EXCLUDED.content_hash, retrieved_at = EXCLUDED.retrieved_at,
           metadata = EXCLUDED.metadata
         WHERE o.content_hash IS DISTINCT FROM EXCLUDED.content_hash`,
        [
          `${metricId}:${row.year}:nation`,
          metricId,
          String(row.year),
          source.vintage,
          row.rate,
          source.name,
          source.url,
          retrievedAt,
          row.contentHash,
          JSON.stringify({
            raceLabel: row.race,
            raceBasis: raceBasis(row.year),
            raceBasisNote: NCHS_RACE_BASIS_NOTE,
            ...(source.raceClassification ? { raceClassification: source.raceClassification } : {}),
          }),
        ],
      );
      written += result.rowCount ?? 0;
    }
    await client.query('COMMIT');
    console.log(
      `Wrote ${written} of ${rows.length} observations across ${Object.keys(METRIC_IDS).length} series; the rest were unchanged.`,
    );
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

if (process.argv[1]?.endsWith('ingest-nchs-infant-mortality.ts')) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
