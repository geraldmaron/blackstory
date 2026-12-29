/**
 * Direct-federal Great Migration exhibit builder and optional Postgres writer (Pilot A).
 *
 * Recomputes every cell in `GREAT_MIGRATION_EXHIBIT_FIXTURE` directly from committed
 * public-domain federal sources on disk:
 *   - `packages/ops-data/src/demographics/data/twps0056-state-1790-1990.csv` (Census Working Paper 56)
 *   - `apps/web/public/geo/state-population-decades.json` (Census Decennial 1790-2020 state totals)
 *   - `packages/ops-data/fixtures/reference-indicators/usda-black-farm-operators-1900-2022.csv`
 *
 * Enforces measurement-regime fences, public-domain redistribution clearance, study scope guards,
 * and the 256 KB uncompressed Next.js cache budget (`published.evidence_artifact_blobs`).
 *
 * Usage (repo root):
 *   # Dry-run (default): prints frozen exhibit JSON and content hash
 *   node --conditions development --import tsx packages/ops-data/scripts/ingest-great-migration-federal-direct.ts
 *
 *   # Apply to Postgres (writes reference.study_findings, reference.evidence_exhibits, and
 *   # content-addressed published.evidence_artifact_blobs without duplicating across releases)
 *   DRY_RUN=0 INGEST_GREAT_MIGRATION_APPLY=1 DATABASE_URL=postgresql://... \
 *     node --conditions development --import tsx packages/ops-data/scripts/ingest-great-migration-federal-direct.ts
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';
import {
  GREAT_MIGRATION_EXHIBIT_FIXTURE,
  GREAT_MIGRATION_EXHIBIT_SLUG,
  GREAT_MIGRATION_EXPECTED_MANIFEST_CELLS,
  GREAT_MIGRATION_STUDIES,
  GREAT_MIGRATION_STUDY_RELATIONS,
  freezeEvidenceExhibitBlob,
  type FrozenEvidenceExhibit,
  type GreatMigrationAgriculturalPoint,
  type GreatMigrationConfederateStockRow,
  type GreatMigrationExhibitPayload,
  type GreatMigrationRegionalPoint,
  type GreatMigrationStateTrajectory,
  type RaceUniverseLabel,
} from '@repo/domain';
import { normalizePgConnectionString } from './lib/pg-connection.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, '../../..');

const TWPS0056_STATE_CSV = resolve(
  REPO_ROOT,
  'packages/ops-data/src/demographics/data/twps0056-state-1790-1990.csv',
);
const STATE_POPULATION_DECADES_JSON = resolve(
  REPO_ROOT,
  'apps/web/public/geo/state-population-decades.json',
);
const USDA_FARM_OPERATORS_CSV = resolve(
  REPO_ROOT,
  'packages/ops-data/fixtures/reference-indicators/usda-black-farm-operators-1900-2022.csv',
);

const CENSUS_SOUTH_FIPS = new Set([
  '10',
  '11',
  '12',
  '13',
  '24',
  '37',
  '45',
  '51',
  '54',
  '01',
  '21',
  '28',
  '47',
  '05',
  '22',
  '40',
  '48',
]);
const CENSUS_NORTHEAST_FIPS = new Set(['09', '23', '25', '33', '44', '50', '34', '36', '42']);
const CENSUS_MIDWEST_FIPS = new Set([
  '17',
  '18',
  '26',
  '39',
  '55',
  '19',
  '20',
  '27',
  '29',
  '31',
  '38',
  '46',
]);
const CENSUS_WEST_FIPS = new Set([
  '04',
  '08',
  '16',
  '30',
  '32',
  '35',
  '49',
  '56',
  '02',
  '06',
  '15',
  '41',
  '53',
]);

const CONFEDERATE_STATES: readonly (readonly [string, string])[] = [
  ['01', 'Alabama'],
  ['05', 'Arkansas'],
  ['12', 'Florida'],
  ['13', 'Georgia'],
  ['22', 'Louisiana'],
  ['28', 'Mississippi'],
  ['37', 'North Carolina'],
  ['45', 'South Carolina'],
  ['47', 'Tennessee'],
  ['48', 'Texas'],
  ['51', 'Virginia'],
];

const SPOTLIGHT_STATES: readonly (readonly [string, string, 'receiving' | 'sending'])[] = [
  ['36', 'New York', 'receiving'],
  ['17', 'Illinois', 'receiving'],
  ['06', 'California', 'receiving'],
  ['42', 'Pennsylvania', 'receiving'],
  ['26', 'Michigan', 'receiving'],
  ['39', 'Ohio', 'receiving'],
  ['34', 'New Jersey', 'receiving'],
  ['28', 'Mississippi', 'sending'],
  ['01', 'Alabama', 'sending'],
  ['13', 'Georgia', 'sending'],
  ['45', 'South Carolina', 'sending'],
];

const MIGRATION_DECADES = [
  1900, 1910, 1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020,
] as const;

type StateDecadeJson = {
  readonly vintages: readonly string[];
  readonly states: Readonly<
    Record<string, Readonly<Record<string, { readonly total: number; readonly black: number }>>>
  >;
};

export function parseTwps0056StateTotals(
  csvText: string,
): Map<string, { readonly total: number; readonly black: number }> {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'));
  if (
    lines[0] !== 'stateFips,stateName,decade,totalPopulation,blackPopulation,blackFree,blackSlave'
  ) {
    throw new Error(`Unexpected twps0056 header: ${lines[0] ?? '<empty>'}`);
  }
  const map = new Map<string, { readonly total: number; readonly black: number }>();
  for (const line of lines.slice(1)) {
    const [fips = '', , decade = '', rawTotal = '', rawBlack = ''] = line.split(',');
    const total = Number(rawTotal);
    const black = Number(rawBlack);
    if (!/^\d{2}$/.test(fips) || !/^\d{4}$/.test(decade) || !Number.isFinite(black)) {
      throw new Error(`Malformed twps0056 row: "${line}"`);
    }
    map.set(`${fips}:${decade}`, { total, black });
  }
  return map;
}

export function parseUsdaPrincipalFarmOperators(
  csvText: string,
): GreatMigrationAgriculturalPoint[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'));
  if (lines[0] !== 'year,black_operators_or_producers,total_us_farms,series_basis') {
    throw new Error(`Unexpected USDA farm operators header: ${lines[0] ?? '<empty>'}`);
  }
  const regimeNotes: Readonly<Record<number, string>> = {
    1920: 'Peak Black principal operators (~76% tenants and sharecroppers).',
    1959: 'Final Census of Agriculture year enumerating sharecroppers separately.',
    1978: '1974 federal farm definition raised threshold to $1,000 in annual sales.',
  };

  const rows: GreatMigrationAgriculturalPoint[] = [];
  for (const line of lines.slice(1)) {
    const [rawYear = '', rawBlack = '', rawTotal = '', basis = ''] = line.split(',');
    const year = Number(rawYear);
    const blackPrincipalOperators = Number(rawBlack);
    const totalUsFarms = Number(rawTotal);
    if (!Number.isInteger(year) || !Number.isFinite(blackPrincipalOperators) || totalUsFarms <= 0) {
      throw new Error(`Malformed USDA row: "${line}"`);
    }
    // Keep only the single-principal-operator series (1900-1997); 2002+ multi-operator counts are a distinct unit.
    if (!basis.startsWith('principal_operator')) continue;
    const note = regimeNotes[year];
    rows.push({
      year,
      blackPrincipalOperators,
      totalUsFarms,
      blackShareOfUsFarmsPct: Number(((blackPrincipalOperators / totalUsFarms) * 100).toFixed(2)),
      seriesBasis: basis,
      ...(note ? { regimeNote: note } : {}),
    });
  }
  return rows;
}

function raceLabelForDecade(decade: number): RaceUniverseLabel {
  if (decade <= 1960) return 'negro';
  if (decade <= 1990) return 'black';
  return 'black_alone';
}

const DECADE_SEAM_NOTES: Readonly<Record<number, string>> = {
  1950: 'State resident stock enumerates Negro separately, whereas 1950 State of Birth (P-E No. 4A) tabulates Nonwhite.',
  1960: 'Alaska and Hawaii enter state totals; 1960 State of Birth (PC(2)-2A) tabulates Nonwhite.',
  1970: 'End of the Great Migration decline in Southern national share (53.01%, down 36.02 pp from 1910; series trough 52.79% in 1990).',
  2000: '2000 Census introduces multiple-race reporting; series tracks Black or African American alone.',
};

/**
 * Rebuilds the entire Great Migration frozen exhibit directly from committed primary files
 * and verifies 1:1 parity between `twps0056-state-1790-1990.csv` and `state-population-decades.json`
 * for all 1900-1990 state-decade cells.
 */
export function buildGreatMigrationExhibitFromPrimaryFiles(paths?: {
  readonly twps0056Path?: string;
  readonly stateDecadesJsonPath?: string;
  readonly usdaFarmOperatorsPath?: string;
}): FrozenEvidenceExhibit<GreatMigrationExhibitPayload> {
  const twpsMap = parseTwps0056StateTotals(
    readFileSync(paths?.twps0056Path ?? TWPS0056_STATE_CSV, 'utf8'),
  );
  const stateDecades = JSON.parse(
    readFileSync(paths?.stateDecadesJsonPath ?? STATE_POPULATION_DECADES_JSON, 'utf8'),
  ) as StateDecadeJson;
  const agriculturalPushSpine = parseUsdaPrincipalFarmOperators(
    readFileSync(paths?.usdaFarmOperatorsPath ?? USDA_FARM_OPERATORS_CSV, 'utf8'),
  );

  // Cross-verify twps0056 against state-population-decades.json for every 1900-1990 state cell.
  for (const [fips, byDecade] of Object.entries(stateDecades.states)) {
    for (const decade of MIGRATION_DECADES) {
      if (decade > 1990) continue;
      const jsonCell = byDecade[String(decade)];
      const twpsCell = twpsMap.get(`${fips}:${decade}`);
      if (jsonCell && twpsCell && jsonCell.black !== twpsCell.black) {
        throw new Error(
          `Census state Black stock mismatch for ${fips} in ${decade}: JSON=${jsonCell.black} vs twps0056=${twpsCell.black}`,
        );
      }
    }
  }

  const regionalShares: GreatMigrationRegionalPoint[] = MIGRATION_DECADES.map((decade) => {
    let south = 0;
    let northeast = 0;
    let midwest = 0;
    let west = 0;
    let totalBlackPopulation = 0;

    for (const [fips, byDecade] of Object.entries(stateDecades.states)) {
      const cell = byDecade[String(decade)];
      if (!cell) continue;
      totalBlackPopulation += cell.black;
      if (CENSUS_SOUTH_FIPS.has(fips)) south += cell.black;
      else if (CENSUS_NORTHEAST_FIPS.has(fips)) northeast += cell.black;
      else if (CENSUS_MIDWEST_FIPS.has(fips)) midwest += cell.black;
      else if (CENSUS_WEST_FIPS.has(fips)) west += cell.black;
      else throw new Error(`Unclassified state FIPS "${fips}"`);
    }

    const seamNote = DECADE_SEAM_NOTES[decade];
    return {
      decade,
      totalBlackPopulation,
      southPct: Number(((south / totalBlackPopulation) * 100).toFixed(2)),
      northeastPct: Number(((northeast / totalBlackPopulation) * 100).toFixed(2)),
      midwestPct: Number(((midwest / totalBlackPopulation) * 100).toFixed(2)),
      westPct: Number(((west / totalBlackPopulation) * 100).toFixed(2)),
      raceUniverseLabel: raceLabelForDecade(decade),
      ...(seamNote ? { seamNote } : {}),
    };
  });

  const confederateStates: GreatMigrationConfederateStockRow[] = CONFEDERATE_STATES.map(
    ([stateFips, stateName]) => {
      const byDecade = stateDecades.states[stateFips];
      const black1910 = byDecade?.['1910']?.black;
      const black1960 = byDecade?.['1960']?.black;
      const black1970 = byDecade?.['1970']?.black;
      if (black1910 === undefined || black1960 === undefined || black1970 === undefined) {
        throw new Error(`Missing Confederate state stock cell for ${stateName} (${stateFips})`);
      }
      const delta1910To1960 = black1960 - black1910;
      return {
        stateFips,
        stateName,
        black1910,
        black1960,
        black1970,
        delta1910To1960,
        grewInAbsoluteStock1910To1960: delta1910To1960 > 0,
      };
    },
  );
  const grewCount1910To1960 = confederateStates.filter(
    (row) => row.grewInAbsoluteStock1910To1960,
  ).length;

  const stateTrajectories: GreatMigrationStateTrajectory[] = SPOTLIGHT_STATES.map(
    ([stateFips, stateName, role]) => {
      const byDecade = stateDecades.states[stateFips];
      const c1910 = byDecade?.['1910'];
      const c1940 = byDecade?.['1940'];
      const c1970 = byDecade?.['1970'];
      const c2020 = byDecade?.['2020'];
      if (!c1910 || !c1940 || !c1970 || !c2020) {
        throw new Error(`Missing spotlight state decade cell for ${stateName} (${stateFips})`);
      }
      return {
        stateFips,
        stateName,
        role,
        black1910: c1910.black,
        black1940: c1940.black,
        black1970: c1970.black,
        black2020: c2020.black,
        shareOfState1910Pct: Number(((c1910.black / c1910.total) * 100).toFixed(2)),
        shareOfState1970Pct: Number(((c1970.black / c1970.total) * 100).toFixed(2)),
      };
    },
  );

  return freezeEvidenceExhibitBlob({
    exhibitId: GREAT_MIGRATION_EXHIBIT_FIXTURE.exhibitId,
    slug: GREAT_MIGRATION_EXHIBIT_SLUG,
    themeId: GREAT_MIGRATION_EXHIBIT_FIXTURE.themeId,
    title: GREAT_MIGRATION_EXHIBIT_FIXTURE.title,
    subtitle: GREAT_MIGRATION_EXHIBIT_FIXTURE.subtitle,
    framingNote: GREAT_MIGRATION_EXHIBIT_FIXTURE.framingNote,
    coverageManifest: GREAT_MIGRATION_EXHIBIT_FIXTURE.coverageManifest,
    expectedManifestCells: GREAT_MIGRATION_EXPECTED_MANIFEST_CELLS,
    studies: GREAT_MIGRATION_STUDIES,
    studyRelations: GREAT_MIGRATION_STUDY_RELATIONS,
    citations: GREAT_MIGRATION_EXHIBIT_FIXTURE.citations,
    payload: {
      regionalShares,
      confederateStockParadox: {
        grewCount1910To1960,
        totalConfederateStates: CONFEDERATE_STATES.length,
        explanation: GREAT_MIGRATION_EXHIBIT_FIXTURE.payload.confederateStockParadox.explanation,
        states: confederateStates,
      },
      stateTrajectories,
      agriculturalPushSpine,
      regimeSeams: GREAT_MIGRATION_EXHIBIT_FIXTURE.payload.regimeSeams,
    },
  });
}

async function applyGreatMigrationExhibitToPostgres(
  exhibit: FrozenEvidenceExhibit<GreatMigrationExhibitPayload>,
  databaseUrl: string,
): Promise<void> {
  const conn = normalizePgConnectionString(databaseUrl);
  const client = new pg.Client({
    connectionString: conn.connectionString,
    ...(conn.ssl ? { ssl: conn.ssl } : {}),
  });
  await client.connect();
  try {
    await client.query('BEGIN');

    for (const study of exhibit.studies) {
      await client.query(
        `INSERT INTO reference.study_findings
          (id, doi, citation_short, title, authors, publication_year, venue,
           identification_strategy, estimand_type, clears_causal_gate, causal_claim_id,
           estimation_geography_kind, in_sample_count, in_sample_jurisdiction_ids,
           treatment_summary, treatment_window, outcome_window, outcome_metric_id,
           effect_estimate, effect_unit, ci_lower, ci_upper, sample_universe,
           limitations, rival_context_note, source_url, retrieved_at, content_hash)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,false,NULL,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25::timestamptz,$26)
         ON CONFLICT (id) DO UPDATE SET
           effect_estimate = EXCLUDED.effect_estimate,
           limitations = EXCLUDED.limitations,
           rival_context_note = EXCLUDED.rival_context_note,
           content_hash = EXCLUDED.content_hash`,
        [
          study.id,
          study.doi,
          study.citationShort,
          study.title,
          [...study.authors],
          study.publicationYear,
          study.venue,
          study.identificationStrategy,
          study.estimandType,
          study.estimationGeographyKind,
          study.inSampleCount ?? null,
          [...study.inSampleJurisdictionIds],
          study.treatmentSummary,
          study.treatmentWindow,
          study.outcomeWindow,
          study.outcomeMetricId ?? null,
          study.effectEstimate ?? null,
          study.effectUnit ?? null,
          study.ciLower ?? null,
          study.ciUpper ?? null,
          study.sampleUniverse,
          [...study.limitations],
          study.rivalContextNote,
          study.sourceUrl,
          study.retrievedAt,
          study.contentHash,
        ],
      );
    }

    for (const rel of exhibit.studyRelations) {
      await client.query(
        `INSERT INTO reference.study_relations
          (finding_id, related_finding_id, relation_type, summary_note)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (finding_id, related_finding_id) DO UPDATE SET
           relation_type = EXCLUDED.relation_type,
           summary_note = EXCLUDED.summary_note`,
        [rel.findingId, rel.relatedFindingId, rel.relationType, rel.summaryNote],
      );
    }

    await client.query(
      `INSERT INTO reference.evidence_exhibits
        (id, slug, theme_id, title, method_stance, synthesis_summary, coverage_manifest, status)
       VALUES ($1,$2,$3,$4,'gated_causal_claim',$5,$6::jsonb,'published')
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         synthesis_summary = EXCLUDED.synthesis_summary,
         coverage_manifest = EXCLUDED.coverage_manifest,
         updated_at = now()`,
      [
        exhibit.exhibitId,
        exhibit.slug,
        exhibit.themeId,
        exhibit.title,
        `${exhibit.subtitle}: ${exhibit.framingNote}`,
        JSON.stringify(exhibit.coverageManifest),
      ],
    );

    await client.query(
      `INSERT INTO published.evidence_artifact_blobs
        (content_hash, payload, uncompressed_bytes)
       VALUES ($1,$2::jsonb,$3)
       ON CONFLICT (content_hash) DO NOTHING`,
      [
        exhibit.contentHash,
        JSON.stringify({ ...exhibit, servedFrom: 'postgres' }),
        exhibit.uncompressedBytes,
      ],
    );

    if (process.env.BIND_ACTIVE_RELEASE === '1') {
      await client.query(
        `INSERT INTO published.release_evidence_exhibits
          (release_id, exhibit_id, slug, theme_id, content_hash)
         SELECT release_id, $1, $2, $3, $4
         FROM published.active_release
         WHERE id = 'active'
         ON CONFLICT (release_id, exhibit_id) DO NOTHING`,
        [exhibit.exhibitId, exhibit.slug, exhibit.themeId, exhibit.contentHash],
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

async function main(): Promise<void> {
  const exhibit = buildGreatMigrationExhibitFromPrimaryFiles();
  const apply = process.env.DRY_RUN === '0' && process.env.INGEST_GREAT_MIGRATION_APPLY === '1';
  if (!apply) {
    console.log(
      JSON.stringify(
        {
          exhibitId: exhibit.exhibitId,
          slug: exhibit.slug,
          contentHash: exhibit.contentHash,
          uncompressedBytes: exhibit.uncompressedBytes,
          regionalDecades: exhibit.payload.regionalShares.length,
          confederateGrew1910To1960: exhibit.payload.confederateStockParadox.grewCount1910To1960,
          studies: exhibit.studies.map((s) => s.id),
        },
        null,
        2,
      ),
    );
    return;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required when DRY_RUN=0 and INGEST_GREAT_MIGRATION_APPLY=1');
  }
  await applyGreatMigrationExhibitToPostgres(exhibit, databaseUrl);
  console.log(
    `Applied ${exhibit.exhibitId} (${exhibit.contentHash}, ${exhibit.uncompressedBytes} bytes)`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
