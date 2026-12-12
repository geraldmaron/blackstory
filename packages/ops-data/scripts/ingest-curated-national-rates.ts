/**
 * Curated national rates by race into reference.statistical_observations: published table cells
 * transcribed into long-format fixture CSVs (metric_id,reference_period,estimate,race_ethnicity_slice).
 * Nothing is computed here.
 *
 * Usage (repo root):
 *   # Dry-run (default): prints the series and observation drafts as JSON
 *   node --conditions development --import tsx packages/ops-data/scripts/ingest-curated-national-rates.ts
 *
 *   # Apply to Postgres
 *   DRY_RUN=0 INGEST_CURATED_NATIONAL_APPLY=1 DATABASE_URL=postgresql://... \
 *     node --conditions development --import tsx packages/ops-data/scripts/ingest-curated-national-rates.ts
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';
import { normalizePgConnectionString } from './lib/pg-connection.ts';

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/reference-indicators');
const JURISDICTION = 'nation:US';
const BOUNDARY = 'nation-2020';

export type CuratedDataset = {
  readonly fixture: string;
  readonly source: string;
  readonly sourceUrl: string;
  readonly datasetVintage: string;
  readonly humanCitation: string;
  /** A second place the same cells can be read, independent of the first file. */
  readonly secondSourceUrl: string;
  readonly unit: string;
  readonly estimateType: 'rate' | 'percentage';
  readonly universe: string;
  readonly theme: string;
  readonly retrievedAt: string;
  readonly definitions: Readonly<Record<string, string>>;
};

export const CURATED_DATASETS: readonly CuratedDataset[] = [
  {
    fixture: 'bjs-jail-ji24stt10-national-rates-2015-2024.csv',
    source: 'bjs-jail-inmates',
    sourceUrl: 'https://bjs.ojp.gov/document/ji24st.zip',
    datasetVintage: 'BJS Jail Inmates, 2024 (NCJ 311504), Table 10, version 9/8/2026',
    humanCitation:
      'Bureau of Justice Statistics, Jail Inmates, 2024 (NCJ 311504), Table 10: jail incarceration rates per 100,000 U.S. residents, by race and ethnicity, 2014-2024 (2015 on used).',
    // Jail Inmates in 2023, Table 8: the edition before, read cell by cell against this one.
    secondSourceUrl: 'https://bjs.ojp.gov/document/ji23st.zip',
    unit: 'per_100k',
    estimateType: 'rate',
    universe: 'persons held in local jails on the last weekday in June, per 100,000 U.S. residents',
    theme: 'justice',
    retrievedAt: '2026-12-10T00:00:00.000Z',
    definitions: {
      'bjs-jail-rate-black-nation': 'Jail incarceration rate, Black non-Hispanic U.S. residents',
      'bjs-jail-rate-white-nation': 'Jail incarceration rate, White non-Hispanic U.S. residents',
      'bjs-jail-rate-hispanic-nation': 'Jail incarceration rate, Hispanic U.S. residents',
    },
  },
  {
    fixture: 'cfpb-hmda-table-4a-home-purchase-denial-2018-2023.csv',
    source: 'cfpb-hmda-data-point',
    sourceUrl:
      'https://files.consumerfinance.gov/f/documents/cfpb_2023-mortgage-market-activity-and-trends_2024-12.pdf',
    datasetVintage: 'CFPB Data Point: 2023 Mortgage Market Activity and Trends, Table 4A',
    humanCitation:
      'Consumer Financial Protection Bureau, Data Point: 2023 Mortgage Market Activity and Trends (December 2024), Table 4A: home purchase loan denial rates by applicant race and ethnicity, all loan types.',
    // The 2022 edition states the 2022 home-purchase rates in its text (16.8 and 6.7 percent).
    secondSourceUrl:
      'https://files.consumerfinance.gov/f/documents/cfpb_data-point-mortgage-market-activity-trends_report_2023-09.pdf',
    unit: 'percent',
    estimateType: 'percentage',
    universe:
      'closed-end first-lien home-purchase applications, site-built single-family principal residences, all loan types',
    theme: 'wealth',
    retrievedAt: '2026-12-10T00:00:00.000Z',
    definitions: {
      'cfpb-hmda-denial-rate-black-nation':
        'Home-purchase denial rate, Black or African American applicants (CFPB-published)',
      'cfpb-hmda-denial-rate-white-nh-nation':
        'Home-purchase denial rate, non-Hispanic White applicants (CFPB-published)',
    },
  },
];

export type CuratedObservation = {
  readonly id: string;
  readonly metricId: string;
  readonly referencePeriod: string;
  readonly estimate: number;
  readonly raceEthnicitySlice: string;
  readonly contentHash: string;
};

export function parseCuratedFixture(dataset: CuratedDataset, csv: string): CuratedObservation[] {
  const lines = csv.split(/\r?\n/).filter((line) => line.trim() !== '' && !line.startsWith('#'));
  if (lines[0] !== 'metric_id,reference_period,estimate,race_ethnicity_slice') {
    throw new Error(`${dataset.fixture}: unexpected header`);
  }
  return lines.slice(1).map((line) => {
    const [metricId = '', referencePeriod = '', rawEstimate = '', raceEthnicitySlice = ''] =
      line.split(',');
    const estimate = Number(rawEstimate);
    if (
      !(metricId in dataset.definitions) ||
      !/^\d{4}$/.test(referencePeriod) ||
      rawEstimate === '' ||
      !Number.isFinite(estimate) ||
      estimate < 0 ||
      raceEthnicitySlice === ''
    ) {
      throw new Error(`${dataset.fixture}: bad row "${line}"`);
    }
    return {
      id: `obs:${metricId}:${JURISDICTION}:${referencePeriod}`,
      metricId,
      referencePeriod,
      estimate,
      raceEthnicitySlice,
      contentHash: createHash('sha256')
        .update(JSON.stringify({ metricId, referencePeriod, estimate, boundaryVersion: BOUNDARY }))
        .digest('hex'),
    };
  });
}

export function loadCuratedDataset(dataset: CuratedDataset): CuratedObservation[] {
  return parseCuratedFixture(dataset, readFileSync(join(FIXTURES, dataset.fixture), 'utf8'));
}

async function main(): Promise<void> {
  const loaded = CURATED_DATASETS.map((dataset) => ({
    dataset,
    observations: loadCuratedDataset(dataset),
  }));
  const apply = process.env.DRY_RUN === '0' && process.env.INGEST_CURATED_NATIONAL_APPLY === '1';
  if (!apply) {
    console.log(JSON.stringify(loaded, null, 2));
    return;
  }
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required to apply');
  const conn = normalizePgConnectionString(databaseUrl);
  const client = new pg.Client({
    connectionString: conn.connectionString,
    ...(conn.ssl ? { ssl: conn.ssl } : {}),
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    for (const { dataset, observations } of loaded) {
      const metadata = JSON.stringify({
        humanCitation: dataset.humanCitation,
        secondSourceUrl: dataset.secondSourceUrl,
        seededBy: 'ingest-curated-national-rates',
      });
      for (const [metricId, definition] of Object.entries(dataset.definitions)) {
        await client.query(
          `INSERT INTO reference.statistical_series
            (metric_id, metric_definition, universe, unit, source_dataset, source_table,
             source_variable, geography_type, estimate_type, period_type,
             external_data_source_id, theme, metadata)
           VALUES ($1,$2,$3,$4,$5,$6,$1,'nation',$7,'annual',$5,$8,$9::jsonb)
           ON CONFLICT (metric_id) DO NOTHING`,
          [
            metricId,
            definition,
            dataset.universe,
            dataset.unit,
            dataset.source,
            dataset.datasetVintage,
            dataset.estimateType,
            dataset.theme,
            metadata,
          ],
        );
      }
      for (const obs of observations) {
        await client.query(
          `INSERT INTO reference.statistical_observations
            (id, metric_id, jurisdiction_id, boundary_version, reference_period, dataset_vintage,
             estimate, race_ethnicity_slice, status, source, source_url,
             retrieved_at, content_hash, metadata)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'observed',$9,$10,$11::timestamptz,$12,$13::jsonb)
           ON CONFLICT (metric_id, jurisdiction_id, reference_period, boundary_version, race_ethnicity_slice)
           DO UPDATE SET estimate = EXCLUDED.estimate, content_hash = EXCLUDED.content_hash,
             retrieved_at = EXCLUDED.retrieved_at, metadata = EXCLUDED.metadata`,
          [
            obs.id,
            obs.metricId,
            JURISDICTION,
            BOUNDARY,
            obs.referencePeriod,
            dataset.datasetVintage,
            obs.estimate,
            obs.raceEthnicitySlice,
            dataset.source,
            dataset.sourceUrl,
            dataset.retrievedAt,
            obs.contentHash,
            metadata,
          ],
        );
      }
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
  console.log(`applied ${loaded.reduce((sum, entry) => sum + entry.observations.length, 0)} rows`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await main();
}
