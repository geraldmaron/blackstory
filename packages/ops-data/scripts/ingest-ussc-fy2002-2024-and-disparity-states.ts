/**
 * Direct-federal cocaine statutory threshold, USSC trafficking, and BJS custody-scale
 * exhibit builder + offline USSC microdata stratum reducer (Pilot B).
 *
 * Recomputes every cell in `COCAINE_SENTENCING_EXHIBIT_FIXTURE` directly from committed
 * public-domain federal sources on disk:
 *   - `packages/domain/src/statistics/statutory-sentencing-rule.ts` (21 U.S.C. 841(b)(1))
 *   - `packages/ops-data/fixtures/reference-indicators/bjs-nps-p20stat02-full.csv`
 *   - `packages/ops-data/fixtures/reference-indicators/bjs-nps-p22stat01-full.csv`
 *   - `packages/ops-data/fixtures/reference-indicators/bjs-nps-p23stat01-full.csv`
 *   - `packages/ops-data/fixtures/reference-indicators/bjs-nps-p23stt06-national-adult-rates.csv`
 *   - `packages/ops-data/fixtures/reference-indicators/ussc-quick-facts-drug-sentencing-fy2013-2023.csv`
 *
 * Also provides `rollupUsscIndividualOffenderMicrodata()`, the fail-closed offline reducer
 * for `FY2002-FY2024` direct `ussc.gov` Individual Offender Datafiles that separates
 * `STATMIN` statutory mandatory-minimum triggers from `USSG 1B1.3` relevant-conduct weight,
 * tags the `2005` United States v. Booker advisory seam, and suppresses any stratum with
 * `n < 10` cases (`assertSmallCellSuppressed`).
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';
import {
  COCAINE_SENTENCING_EXHIBIT_FIXTURE,
  COCAINE_SENTENCING_EXHIBIT_SLUG,
  COCAINE_SENTENCING_EXPECTED_MANIFEST_CELLS,
  COCAINE_SENTENCING_STUDIES,
  COCAINE_SENTENCING_STUDY_RELATIONS,
  MIN_PUBLIC_STRATUM_CELL_COUNT,
  asMetricId,
  assertSmallCellSuppressed,
  compareCocaineStatutoryFloors,
  freezeEvidenceExhibitBlob,
  type AdultImprisonmentRatePoint,
  type CocaineSentencingExhibitPayload,
  type FrozenEvidenceExhibit,
  type JurisdictionCustodyHeadcountRow,
  type StratifiedObservation,
  type UsscQuickFactsPoint,
} from '@repo/domain';
import { normalizePgConnectionString } from './lib/pg-connection.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, '../../..');
const FIXTURES_DIR = resolve(REPO_ROOT, 'packages/ops-data/fixtures/reference-indicators');

function tokenizeCsvLine(line: string): string[] {
  const cols: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (const ch of line) {
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

function parseFormattedInt(raw: string | undefined): number {
  const cleaned = (raw ?? '').replace(/,/g, '').trim();
  if (!/^-?\d+$/.test(cleaned)) return Number.NaN;
  return Number(cleaned);
}

export function parseBjsJurisdictionCustodyCsv(
  csvText: string,
  year: number,
  sourceTable: string,
): {
  readonly summary: JurisdictionCustodyHeadcountRow;
  readonly alabamaHispanicReportedZero: boolean;
} {
  let federalTotal = 0;
  let federalBlack = 0;
  let stateTotal = 0;
  let stateBlack = 0;
  let inStates = false;
  let alabamaHispanicReportedZero = false;

  for (const line of csvText.split(/\r?\n/)) {
    const cols = tokenizeCsvLine(line);
    if (cols[0]?.startsWith('Federal/')) {
      federalTotal = parseFormattedInt(cols[2]);
      federalBlack = parseFormattedInt(cols[4]);
    } else if (cols[0] === 'State') {
      inStates = true;
    } else if (inStates) {
      if (cols[0]?.startsWith('Note:')) break;
      const stateLabel = cols[1] ?? '';
      if (!/^[A-Z]/.test(stateLabel)) continue;
      const tot = parseFormattedInt(cols[2]);
      const blk = parseFormattedInt(cols[4]);
      const hisp = parseFormattedInt(cols[5]);
      if (stateLabel.startsWith('Alabama') && hisp === 0) {
        alabamaHispanicReportedZero = true;
      }
      if (Number.isFinite(tot) && tot > 0) {
        stateTotal += tot;
        if (Number.isFinite(blk)) stateBlack += blk;
      }
    }
  }

  if (federalTotal <= 0 || stateTotal <= 0) {
    throw new Error(`Failed to parse federal/state totals for ${year} (${sourceTable})`);
  }

  const combinedTotal = federalTotal + stateTotal;
  const combinedBlack = federalBlack + stateBlack;
  const federalSharePct = Number(((federalTotal / combinedTotal) * 100).toFixed(2));
  const stateSharePct = Number(((stateTotal / combinedTotal) * 100).toFixed(2));
  const federalShareOfBlackPrisonersPct = Number(((federalBlack / combinedBlack) * 100).toFixed(2));
  const stateShareOfBlackPrisonersPct = Number(((stateBlack / combinedBlack) * 100).toFixed(2));

  return {
    summary: {
      year,
      federalTotal,
      stateTotal,
      combinedTotal,
      federalSharePct,
      stateSharePct,
      federalBlack,
      stateBlack,
      federalShareOfBlackPrisonersPct,
      stateShareOfBlackPrisonersPct,
      sourceTable,
    },
    alabamaHispanicReportedZero,
  };
}

export function parseBjsTable6AdultRatesCsv(csvText: string): AdultImprisonmentRatePoint[] {
  const rows: AdultImprisonmentRatePoint[] = [];
  for (const line of csvText.split(/\r?\n/)) {
    const cols = tokenizeCsvLine(line);
    if (!/^\d{4}$/.test(cols[0] ?? '')) continue;
    const year = Number(cols[0]);
    const totalPer100kAdults = parseFormattedInt(cols[2]);
    const federalPer100kAdults = parseFormattedInt(cols[4]);
    const statePer100kAdults = parseFormattedInt(cols[6]);
    const whitePer100kAdults = parseFormattedInt(cols[13]);
    const blackPer100kAdults = parseFormattedInt(cols[15]);
    const hispanicPer100kAdults = parseFormattedInt(cols[17]);

    if (
      !Number.isFinite(totalPer100kAdults) ||
      !Number.isFinite(federalPer100kAdults) ||
      !Number.isFinite(statePer100kAdults) ||
      !Number.isFinite(blackPer100kAdults) ||
      !Number.isFinite(whitePer100kAdults) ||
      !Number.isFinite(hispanicPer100kAdults)
    ) {
      throw new Error(`Malformed BJS Table 6 adult rate row for ${year}`);
    }

    rows.push({
      year,
      totalPer100kAdults,
      federalPer100kAdults,
      statePer100kAdults,
      federalShareOfSentencedRatePct: Number(
        ((federalPer100kAdults / totalPer100kAdults) * 100).toFixed(2),
      ),
      blackPer100kAdults,
      whitePer100kAdults,
      hispanicPer100kAdults,
    });
  }
  if (rows.length !== 11) {
    throw new Error(`Expected 11 BJS Table 6 rows (2013-2023), got ${rows.length}`);
  }
  return rows;
}

export function parseUsscQuickFactsCsv(csvText: string): UsscQuickFactsPoint[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'));
  if (
    lines[0] !==
    'fiscal_year,crack_average_sentence_months,powder_average_sentence_months,crack_black_share_pct,crack_source_url,powder_source_url,black_share_source_url'
  ) {
    throw new Error(`Unexpected USSC Quick Facts header: ${lines[0] ?? '<empty>'}`);
  }
  return lines.slice(1).map((line) => {
    const [rawFy = '', rawCrack = '', rawPowder = '', rawBlackShare = '', crackSourceUrl = ''] =
      line.split(',');
    const fiscalYear = Number(rawFy);
    const crackAverageSentenceMonths = Number(rawCrack);
    const powderAverageSentenceMonths = rawPowder === '' ? null : Number(rawPowder);
    const crackBlackDefendantSharePct = rawBlackShare === '' ? null : Number(rawBlackShare);
    if (!Number.isInteger(fiscalYear) || !Number.isFinite(crackAverageSentenceMonths)) {
      throw new Error(`Malformed USSC Quick Facts row: "${line}"`);
    }
    return {
      fiscalYear,
      crackAverageSentenceMonths,
      powderAverageSentenceMonths,
      crackBlackDefendantSharePct,
      postBookerAdvisory: fiscalYear >= 2005,
      crackSourceUrl,
    };
  });
}

export type RawUsscIndividualCaseRow = {
  readonly fiscalYear: number;
  /** Federal judicial district identifier (e.g. `federal_district:ILN`, `federal_district:NYE`). */
  readonly districtJurisdictionId: string;
  readonly drugForm: 'crack' | 'powder';
  readonly defendantRace: 'black' | 'white' | 'hispanic' | 'other';
  /** `USSG 1B1.3` relevant-conduct conspiracy mixture weight in grams (`WGT1`). */
  readonly guidelineMixtureGrams: number;
  /** `21 U.S.C. 841` statutory mandatory minimum triggered (`STATMIN` months: 0, 60, 120+). */
  readonly statutoryMinimumMonths: number;
  /** Final imposed prison sentence in months (`SENTTOT`). */
  readonly sentenceMonths: number;
};

function weightBandForGrams(grams: number): string {
  if (grams < 5) return 'lt_5g';
  if (grams < 28) return '5g_to_lt_28g';
  if (grams < 50) return '28g_to_lt_50g';
  if (grams < 280) return '50g_to_lt_280g';
  if (grams < 500) return '280g_to_lt_500g';
  return 'gte_500g';
}

function statMinTier(months: number): 'none' | 'statmin_60m' | 'statmin_120m_plus' {
  if (months >= 120) return 'statmin_120m_plus';
  if (months >= 60) return 'statmin_60m';
  return 'none';
}

/**
 * Offline USSC `FY2002-FY2024` microdata stratum reducer with strict `n >= 10` cell suppression,
 * explicit `STATMIN` vs. `USSG 1B1.3` mixture-weight separation, and `2005` Booker regime tagging.
 */
export function rollupUsscIndividualOffenderMicrodata(
  cases: readonly RawUsscIndividualCaseRow[],
  options: { readonly retrievedAt: string; readonly sourceUrl?: string },
): StratifiedObservation[] {
  const sourceUrl =
    options.sourceUrl ?? 'https://www.ussc.gov/research/datafiles/commission-datafiles';
  const buckets = new Map<
    string,
    {
      readonly fiscalYear: number;
      readonly districtJurisdictionId: string;
      readonly drugForm: 'crack' | 'powder';
      readonly defendantRace: string;
      readonly weightBand: string;
      readonly statMinBand: string;
      readonly sentences: number[];
    }
  >();

  for (const row of cases) {
    if (row.fiscalYear < 2002) {
      throw new Error(
        `Direct ussc.gov Commission Datafiles start at FY2002; got FY${row.fiscalYear} (pre-2002 files require ICPSR clearance)`,
      );
    }
    const weightBand = weightBandForGrams(row.guidelineMixtureGrams);
    const statMinBand = statMinTier(row.statutoryMinimumMonths);
    const key = [
      row.fiscalYear,
      row.districtJurisdictionId,
      row.drugForm,
      row.defendantRace,
      weightBand,
      statMinBand,
    ].join('|');
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        fiscalYear: row.fiscalYear,
        districtJurisdictionId: row.districtJurisdictionId,
        drugForm: row.drugForm,
        defendantRace: row.defendantRace,
        weightBand,
        statMinBand,
        sentences: [],
      };
      buckets.set(key, bucket);
    }
    bucket.sentences.push(row.sentenceMonths);
  }

  const results: StratifiedObservation[] = [];
  for (const [key, bucket] of [...buckets.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const cellCount = bucket.sentences.length;
    const isSuppressed = cellCount < MIN_PUBLIC_STRATUM_CELL_COUNT;
    const meanMonths = isSuppressed
      ? null
      : Number((bucket.sentences.reduce((acc, v) => acc + v, 0) / cellCount).toFixed(2));
    const regimeId =
      bucket.fiscalYear >= 2005 ? 'ussc-post-booker-advisory' : 'ussc-pre-booker-mandatory';
    const stratumKey = `drug=${bucket.drugForm};race=${bucket.defendantRace};ussg_wgt=${bucket.weightBand};statmin=${bucket.statMinBand}`;
    const id = `strat:ussc-mean-sentence-months:${bucket.districtJurisdictionId}:FY${bucket.fiscalYear}:${stratumKey}`;
    const contentHash = createHash('sha256')
      .update(JSON.stringify({ key, cellCount, meanMonths, regimeId }))
      .digest('hex');

    const obs: StratifiedObservation = {
      id,
      metricId: asMetricId('ussc-stratified-sentence-months'),
      regimeId,
      jurisdictionId: bucket.districtJurisdictionId,
      boundaryVersion: 'federal-districts-94',
      referencePeriod: `FY${bucket.fiscalYear}`,
      datasetVintage: `USSC Individual Offender Datafiles FY${bucket.fiscalYear}`,
      stratumKey,
      strata: {
        drugForm: bucket.drugForm,
        defendantRace: bucket.defendantRace,
        ussg1B13MixtureWeightBand: bucket.weightBand,
        usc841StatutoryMinimumTier: bucket.statMinBand,
      },
      estimate: meanMonths,
      cellCount,
      suppressionStatus: isSuppressed ? 'suppressed_small_cell' : 'published',
      status: 'tabulated',
      source: 'ussc-commission-datafiles',
      sourceUrl,
      retrievedAt: options.retrievedAt,
      contentHash,
    };
    assertSmallCellSuppressed(obs);
    results.push(obs);
  }
  return results;
}

export function buildCocaineSentencingExhibitFromPrimaryFiles(paths?: {
  readonly p20Path?: string;
  readonly p22Path?: string;
  readonly p23Path?: string;
  readonly p23Table6Path?: string;
  readonly usscQuickFactsPath?: string;
}): FrozenEvidenceExhibit<CocaineSentencingExhibitPayload> {
  const p20 = parseBjsJurisdictionCustodyCsv(
    readFileSync(paths?.p20Path ?? resolve(FIXTURES_DIR, 'bjs-nps-p20stat02-full.csv'), 'utf8'),
    2020,
    'BJS Prisoners in 2020, Appendix Table 2 (p20stat02.csv)',
  );
  const p22 = parseBjsJurisdictionCustodyCsv(
    readFileSync(paths?.p22Path ?? resolve(FIXTURES_DIR, 'bjs-nps-p22stat01-full.csv'), 'utf8'),
    2022,
    'BJS Prisoners in 2022, Appendix Table 1 (p22stat01.csv)',
  );
  const p23 = parseBjsJurisdictionCustodyCsv(
    readFileSync(paths?.p23Path ?? resolve(FIXTURES_DIR, 'bjs-nps-p23stat01-full.csv'), 'utf8'),
    2023,
    'BJS Prisoners in 2023, Appendix Table 1 (p23stat01.csv)',
  );

  if (
    !p20.alabamaHispanicReportedZero ||
    !p22.alabamaHispanicReportedZero ||
    !p23.alabamaHispanicReportedZero
  ) {
    throw new Error('Expected Alabama Hispanic=0 administrative reporting caveat in BJS tables');
  }

  const adultImprisonmentRates2013To2023 = parseBjsTable6AdultRatesCsv(
    readFileSync(
      paths?.p23Table6Path ?? resolve(FIXTURES_DIR, 'bjs-nps-p23stt06-national-adult-rates.csv'),
      'utf8',
    ),
  );
  const usscQuickFacts = parseUsscQuickFactsCsv(
    readFileSync(
      paths?.usscQuickFactsPath ??
        resolve(FIXTURES_DIR, 'ussc-quick-facts-drug-sentencing-fy2013-2023.csv'),
      'utf8',
    ),
  );

  return freezeEvidenceExhibitBlob({
    exhibitId: COCAINE_SENTENCING_EXHIBIT_FIXTURE.exhibitId,
    slug: COCAINE_SENTENCING_EXHIBIT_SLUG,
    themeId: COCAINE_SENTENCING_EXHIBIT_FIXTURE.themeId,
    title: COCAINE_SENTENCING_EXHIBIT_FIXTURE.title,
    subtitle: COCAINE_SENTENCING_EXHIBIT_FIXTURE.subtitle,
    framingNote: COCAINE_SENTENCING_EXHIBIT_FIXTURE.framingNote,
    coverageManifest: COCAINE_SENTENCING_EXHIBIT_FIXTURE.coverageManifest,
    expectedManifestCells: COCAINE_SENTENCING_EXPECTED_MANIFEST_CELLS,
    studies: COCAINE_SENTENCING_STUDIES,
    studyRelations: COCAINE_SENTENCING_STUDY_RELATIONS,
    citations: COCAINE_SENTENCING_EXHIBIT_FIXTURE.citations,
    payload: {
      statutoryCliffs: compareCocaineStatutoryFloors([5, 28, 50, 280, 500, 5000]),
      custodyHeadcountShares: [p20.summary, p22.summary, p23.summary],
      adultImprisonmentRates2013To2023,
      usscQuickFacts,
      jurisdictionComparators: COCAINE_SENTENCING_EXHIBIT_FIXTURE.payload.jurisdictionComparators,
    },
  });
}

async function applyCocaineSentencingExhibitToPostgres(
  exhibit: FrozenEvidenceExhibit<CocaineSentencingExhibitPayload>,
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
       VALUES ($1,$2,$3,$4,'statutory_vs_observed',$5,$6::jsonb,'published')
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
  const exhibit = buildCocaineSentencingExhibitFromPrimaryFiles();
  const apply = process.env.DRY_RUN === '0' && process.env.INGEST_USSC_SENTENCING_APPLY === '1';
  if (!apply) {
    console.log(
      JSON.stringify(
        {
          exhibitId: exhibit.exhibitId,
          slug: exhibit.slug,
          contentHash: exhibit.contentHash,
          uncompressedBytes: exhibit.uncompressedBytes,
          custodyYears: exhibit.payload.custodyHeadcountShares.map((r) => r.year),
          usscFiscalYears: exhibit.payload.usscQuickFacts.map((r) => r.fiscalYear),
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
    throw new Error('DATABASE_URL is required when DRY_RUN=0 and INGEST_USSC_SENTENCING_APPLY=1');
  }
  await applyCocaineSentencingExhibitToPostgres(exhibit, databaseUrl);
  console.log(
    `Applied ${exhibit.exhibitId} (${exhibit.contentHash}, ${exhibit.uncompressedBytes} bytes)`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
