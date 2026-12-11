/**
 * Assemble national spine series with explicit source and denominator boundaries. Keep DKKS
 * mean per-capita wealth (1860-2019) separate from SCF median-household wealth (1989-2025).
 * Preserve the decennial/ACS homeownership seam, NCHS race-label change, Census income/poverty
 * coverage gaps and BJS methodology seam. Imprisonment rates lack resourced 1978-2009 values;
 * admissions shares have unpublished years and no White comparison series. Reruns replace spine
 * rows and upsert the SCF ratio. Default dry-run; writes require DRY_RUN=0 and
 * SEED_SPINE_CLEAN_APPLY=1.
 */
import { createHash } from 'node:crypto';
import pg from 'pg';
import { normalizePgConnectionString } from './lib/pg-connection.ts';

const DRY_RUN = process.env.DRY_RUN !== '0';
const APPLY = process.env.SEED_SPINE_CLEAN_APPLY === '1';

const SCF_RATIO_METRIC = 'scf-wealth-ratio-white-black-nation';
const SCF_SOURCE = 'fed-survey-consumer-finances';
const SCF_SOURCE_URL =
  'https://www.federalreserve.gov/econres/scf/dataviz/download/interactive_bulletin_charts_racecl4_median.csv';
// The Fed restates every survey year in the newest year's dollars at each release. This is the
// dollar year of the stored medians; change it with the next SCF refresh.
const SCF_DOLLARS = '2025 dollars';

type SpineSeed = {
  spineId: string;
  title: string;
  outcome: string;
  raceSlice: string | null;
  unit: string;
  definition: string;
  comparabilityNote: string;
  theme: string;
  segments: Array<{
    metricId: string;
    periodStart: string;
    periodEnd: string;
    priority: number;
    spliceNote: string;
    seamCheck: Record<string, unknown>;
  }>;
};

function hash(...parts: Array<string | number>): string {
  return createHash('sha256').update(parts.join('|')).digest('hex');
}

async function computeScfRatio(pool: pg.Pool) {
  const q = async (metric: string) => {
    const r = await pool.query<{ id: string; reference_period: string; estimate: string }>(
      `SELECT id, reference_period, estimate FROM reference.statistical_observations
       WHERE metric_id=$1 ORDER BY reference_period`,
      [metric],
    );
    return r.rows;
  };
  const black = await q('scf-median-wealth-black-nation');
  const white = await q('scf-median-wealth-white-nation');
  const whiteByYear = new Map(white.map((r) => [r.reference_period, r]));
  const rows = [];
  for (const b of black) {
    const w = whiteByYear.get(b.reference_period);
    if (!w) continue;
    const bv = Number(b.estimate);
    const wv = Number(w.estimate);
    if (!bv) continue;
    rows.push({
      year: b.reference_period,
      value: wv / bv,
      inputIds: [w.id, b.id],
      whiteVal: wv,
      blackVal: bv,
    });
  }
  return rows;
}

async function main() {
  const conn = normalizePgConnectionString(process.env.DATABASE_URL!);
  const pool = new pg.Pool({
    connectionString: conn.connectionString,
    ...(conn.ssl ? { ssl: conn.ssl } : {}),
  });
  const now = new Date().toISOString();

  const scfRatio = await computeScfRatio(pool);
  if (scfRatio.length < 10) {
    throw new Error(`SCF ratio computed only ${scfRatio.length} years — expected 13; aborting.`);
  }

  const spines: SpineSeed[] = [
    {
      spineId: 'spine-wealth-ratio-white-black-us',
      title: 'The white-to-Black wealth ratio (mean per capita), 1860–2019',
      outcome: 'wealth-ratio-mean-percapita',
      raceSlice: null,
      unit: 'ratio',
      definition:
        'Ratio of white to Black per-capita wealth, national, from Derenoncourt, Kim, Kuhn & Schularick, "Wealth of Two Nations" (QJE 2024). Benchmark years only (census years, early state tax records, SCF survey years) — the authors do not publish an annual series.',
      comparabilityNote:
        'Single authentic source across the whole span; no splice. This is a MEAN per-capita ratio and is a different measure from the median-household ratio in spine-wealth-ratio-median-hh-white-black-us — the two are companions, never to be joined into one line. Note the 1929 benchmark lacks a usable white value in the source and is omitted from the segment (it would otherwise resolve to a spurious 0).',
      theme: 'wealth',
      segments: [
        {
          metricId: 'dkks-wealth-ratio-white-black-nation',
          periodStart: '1860',
          periodEnd: '2019',
          priority: 1,
          spliceNote: 'DKKS benchmark-year mean per-capita ratio, full span, single source.',
          seamCheck: { type: 'single-source', note: 'No seam; one source across 1860–2019.' },
        },
      ],
    },
    {
      spineId: 'spine-wealth-ratio-median-hh-white-black-us',
      title: 'The white-to-Black wealth ratio (median household), 1989–2025',
      outcome: 'wealth-ratio-median-household',
      raceSlice: null,
      unit: 'ratio',
      definition: `Ratio of white to Black median family net worth, national, computed from the Federal Reserve Survey of Consumer Finances triennial series (${SCF_DOLLARS}). Registered as derived_measurements with formula white_median / black_median.`,
      comparabilityNote:
        'MEDIAN household measure — captures the typical family and is far more volatile than the mean per-capita ratio (spikes to ~10.8x after the 2008 crisis as Black median wealth collapsed). Deliberately a SEPARATE spine from the DKKS mean ratio; the two answer different questions and must not be spliced. 1989 (16.8x) is a genuine SCF outlier (Black median net worth of $10,850 in 2025 dollars), retained as reported.',
      theme: 'wealth',
      segments: [
        {
          metricId: SCF_RATIO_METRIC,
          periodStart: '1989',
          periodEnd: '2025',
          priority: 1,
          spliceNote: 'SCF triennial median-household ratio, single source.',
          seamCheck: { type: 'single-source', note: 'No seam; one source across 1989–2025.' },
        },
      ],
    },
    {
      spineId: 'spine-homeownership-black-us',
      title: 'Black homeownership rate, 1900–2024',
      outcome: 'homeownership-rate',
      raceSlice: 'black',
      unit: 'percent',
      definition:
        'Share of Black households owning their home, national. Decennial census 1900–2000 spliced to ACS 1-year 2005–2024.',
      comparabilityNote:
        'Two instruments: decennial full-count (1900–2000) and ACS survey (2005–2024). No overlapping years; the seam is a 5-year adjacency at 2000→2005. Divergence at the seam is small and directionally consistent with the early-2000s ownership boom.',
      theme: 'housing',
      segments: [
        {
          metricId: 'census-decennial-homeownership-black-nation',
          periodStart: '1900',
          periodEnd: '2000',
          priority: 2,
          spliceNote: 'Decennial census full count; wins its own span (ACS does not cover it).',
          seamCheck: {
            type: 'adjacency',
            seam_year_from: '2000',
            seam_year_to: '2005',
            value_from: 46.3,
            value_to: 49.3,
            gap_years: 5,
            divergence_pct: Number((((49.3 - 46.3) / 46.3) * 100).toFixed(2)),
            note: 'Decennial 2000 (46.3%) to ACS 2005 (49.3%): +3.0pp over 5 years, plausible boom-era rise; instruments differ (full count vs survey).',
          },
        },
        {
          metricId: 'acs-homeownership-rate-black-nation',
          periodStart: '2005',
          periodEnd: '2024',
          priority: 1,
          spliceNote: 'ACS 1-year survey; wins 2005–2024 (no 2020 standard 1-year release).',
          seamCheck: {},
        },
      ],
    },
    {
      spineId: 'spine-homeownership-white-us',
      title: 'White (non-Hispanic) homeownership rate, 1900–2024',
      outcome: 'homeownership-rate',
      raceSlice: 'white-non-hispanic',
      unit: 'percent',
      definition:
        'Share of white non-Hispanic households owning their home, national. Decennial census 1900–2000 spliced to ACS 1-year 2005–2024.',
      comparabilityNote:
        'Same two-instrument structure as the Black spine. Seam is a 5-year adjacency at 2000→2005 (73.1%→74.8%, +1.7pp), small and boom-consistent.',
      theme: 'housing',
      segments: [
        {
          metricId: 'census-decennial-homeownership-white_nh-nation',
          periodStart: '1900',
          periodEnd: '2000',
          priority: 2,
          spliceNote: 'Decennial census full count.',
          seamCheck: {
            type: 'adjacency',
            seam_year_from: '2000',
            seam_year_to: '2005',
            value_from: 73.1,
            value_to: 74.8,
            gap_years: 5,
            divergence_pct: Number((((74.8 - 73.1) / 73.1) * 100).toFixed(2)),
            note: 'Decennial 2000 (73.1%) to ACS 2005 (74.8%): +1.7pp over 5 years.',
          },
        },
        {
          metricId: 'acs-homeownership-rate-white_nh-nation',
          periodStart: '2005',
          periodEnd: '2024',
          priority: 1,
          spliceNote: 'ACS 1-year survey.',
          seamCheck: {},
        },
      ],
    },
    {
      spineId: 'spine-life-expectancy-black-us',
      title: 'Black life expectancy at birth, 1900–2024',
      outcome: 'life-expectancy-birth',
      raceSlice: 'black',
      unit: 'years',
      definition:
        'Life expectancy at birth from NCHS life tables, national. The population measured changes twice within the series; see the comparability note.',
      comparabilityNote:
        'Three populations share this series, by NCHS\'s own account. 1900–1969 is the NONWHITE population: "Before 1970, data for the black population are not available. Data shown for 1900–1969 are for the nonwhite population" (NCHS, United States Life Tables, 2017, NVSR 68-7, Table 19, footnote 1). 1970–2017 is the Black population, all origins. From 2018 NCHS reports the non-Hispanic single-race Black population, so 2018–2024 are not directly comparable with 2017 and earlier. Values through 2017 come from the NCHS open dataset "Death rates and life expectancy at birth" (data.cdc.gov/d/w9j2-ggv5); 2018–2024 come from the United States Life Tables report for each year. NCHS gives 74.8 for 2019, 71.5 for 2020 and 71.2 for 2021.',
      theme: 'health',
      segments: [
        {
          metricId: 'nchs-life-expectancy-birth-black-nation',
          periodStart: '1900',
          periodEnd: '2024',
          priority: 1,
          spliceNote:
            'Single publisher, three populations: nonwhite to 1969, Black from 1970, non-Hispanic single-race Black from 2018.',
          seamCheck: {
            type: 'definitional',
            seam_year: '1970',
            additional_seam_years: ['2018'],
            note: 'Nonwhite population through 1969 (NCHS Table 19 footnote); Black from 1970; non-Hispanic single-race Black from 2018.',
          },
        },
      ],
    },
    {
      spineId: 'spine-life-expectancy-white-us',
      title: 'White life expectancy at birth, 1900–2024',
      outcome: 'life-expectancy-birth',
      raceSlice: 'white',
      unit: 'years',
      definition:
        'Life expectancy at birth from NCHS life tables, national. The population measured changes at 2018; see the comparability note.',
      comparabilityNote:
        '1900–2017 is the white population, all origins, from the NCHS open dataset "Death rates and life expectancy at birth" (data.cdc.gov/d/w9j2-ggv5). From 2018 NCHS reports the non-Hispanic single-race White population, so 2018–2024 are not directly comparable with 2017 and earlier. NCHS gives 78.8 for 2019, 77.4 for 2020 and 76.7 for 2021.',
      theme: 'health',
      segments: [
        {
          metricId: 'nchs-life-expectancy-birth-white-nation',
          periodStart: '1900',
          periodEnd: '2024',
          priority: 1,
          spliceNote:
            'Single publisher, two populations: white of all origins to 2017, non-Hispanic single-race White from 2018.',
          seamCheck: {
            type: 'definitional',
            seam_year: '2018',
            note: 'White population of all origins through 2017; non-Hispanic single-race White from 2018.',
          },
        },
      ],
    },
    {
      spineId: 'spine-turnout-black-us',
      title: 'Black voter turnout (citizen), presidential years 1980–2024',
      outcome: 'voter-turnout-citizen',
      raceSlice: 'black',
      unit: 'percent',
      definition:
        'Reported voting rate as a share of Black citizens, presidential elections, from the Census CPS Voting and Registration tables.',
      comparabilityNote:
        'Single CPS source. 1980–2020 come from historical Table A-1; 2024 comes from the November 2024 Voting and Registration report, Table 4b. The spine starts in 1980 because A-1 gives 1964–1976 as a share of the total voting-age population, not of citizens; those rows are in the store under the same metric and are left out here. Census cautions that citizenship was not collected uniformly before 1996.',
      theme: 'political-participation',
      segments: [
        {
          metricId: 'cps-a1-turnout-black-nation',
          periodStart: '1980',
          periodEnd: '2024',
          priority: 1,
          spliceNote:
            'CPS citizen turnout; A-1 through 2020, Table 4b for 2024; pre-1980 is not citizen-based.',
          seamCheck: {
            type: 'single-source',
            note: 'No seam; citizen-based coverage 1980–2024.',
          },
        },
      ],
    },
    {
      spineId: 'spine-turnout-white-us',
      title: 'White voter turnout (citizen), presidential years 1980–2024',
      outcome: 'voter-turnout-citizen',
      raceSlice: 'white',
      unit: 'percent',
      definition:
        'Reported voting rate as a share of White non-Hispanic citizens, presidential elections, from the Census CPS Voting and Registration tables.',
      comparabilityNote:
        'Single CPS source. 1980–2020 come from historical Table A-1; 2024 comes from the November 2024 Voting and Registration report, Table 4b. The spine starts in 1980: for 1964–1976 A-1 gives only White including Hispanic, as a share of the total voting-age population, which is a different group and is kept as its own metric. Census cautions that citizenship was not collected uniformly before 1996.',
      theme: 'political-participation',
      segments: [
        {
          metricId: 'cps-a1-turnout-white-nation',
          periodStart: '1980',
          periodEnd: '2024',
          priority: 1,
          spliceNote: 'CPS citizen turnout; A-1 through 2020, Table 4b for 2024.',
          seamCheck: {
            type: 'single-source',
            note: 'No seam; citizen-based coverage 1980–2024.',
          },
        },
      ],
    },
    {
      spineId: 'spine-median-hh-income-black-us',
      title: 'Black median household income, 1967–2025',
      outcome: 'median-household-income',
      raceSlice: 'black',
      unit: 'USD (2025 dollars)',
      definition:
        'Median household income for Black householders, national, in 2025 constant dollars, from Census CPS ASEC Table H-5.',
      comparabilityNote:
        'Single Census source across the whole span; no splice. Re-ingested from the real published table after repo-gfyn found the prior fixture smoothed/rounded to 5-year sampled points — this is now the full annual series.',
      theme: 'wealth',
      segments: [
        {
          metricId: 'census-h5-median-hh-income-black-nation',
          periodStart: '1967',
          periodEnd: '2025',
          priority: 1,
          spliceNote: 'Census H-5, single source, full annual span.',
          seamCheck: { type: 'single-source', note: 'No seam.' },
        },
      ],
    },
    {
      spineId: 'spine-median-hh-income-white-us',
      title: 'White (non-Hispanic) median household income, 1972–2025',
      outcome: 'median-household-income',
      raceSlice: 'white-non-hispanic',
      unit: 'USD (2025 dollars)',
      definition:
        'Median household income for White non-Hispanic householders, national, in 2025 constant dollars, from Census CPS ASEC Table H-5.',
      comparabilityNote:
        'Single Census source. REAL GAP: the source table has no White-non-Hispanic-specific series before 1972 (only a "White" series that includes Hispanic white households, a different race/ethnicity slice, so it is not substituted in here); 1983 is also unpublished ("N") in the source and is omitted rather than interpolated.',
      theme: 'wealth',
      segments: [
        {
          metricId: 'census-h5-median-hh-income-white-nh-nation',
          periodStart: '1972',
          periodEnd: '2025',
          priority: 1,
          spliceNote: 'Census H-5, single source; coverage starts 1972 in the published table.',
          seamCheck: {
            type: 'single-source',
            note: 'No seam; coverage 1972–2025 only (no White-NH series before 1972; 1983 unpublished).',
          },
        },
      ],
    },
    {
      spineId: 'spine-poverty-rate-black-us',
      title: 'Black poverty rate, 1959–2025',
      outcome: 'poverty-rate',
      raceSlice: 'black',
      unit: 'percent',
      definition:
        'Share of the Black population below the poverty line, national, from Census CPS ASEC Table 2.',
      comparabilityNote:
        'Single Census source. REAL GAP: 1960–1965 were never published in the source table (jumps from 1959 to 1966). Re-ingested from the real published table after repo-gfyn found the prior fixture smoothed to a perfectly linear recent tail.',
      theme: 'wealth',
      segments: [
        {
          metricId: 'census-p2-poverty-rate-black-nation',
          periodStart: '1959',
          periodEnd: '2025',
          priority: 1,
          spliceNote: 'Census Table 2, single source; 1960–1965 unpublished gap preserved.',
          seamCheck: {
            type: 'single-source',
            note: 'No seam; genuine reporting gap 1960–1965 (source never published those years).',
          },
        },
      ],
    },
    {
      spineId: 'spine-poverty-rate-white-us',
      title: 'White (non-Hispanic) poverty rate, 1973–2025',
      outcome: 'poverty-rate',
      raceSlice: 'white-non-hispanic',
      unit: 'percent',
      definition:
        'Share of the White non-Hispanic population below the poverty line, national, from Census CPS ASEC Table 2.',
      comparabilityNote:
        'Single Census source. REAL GAP: no White-non-Hispanic-specific series before 1973 in the source table.',
      theme: 'wealth',
      segments: [
        {
          metricId: 'census-p2-poverty-rate-white-nh-nation',
          periodStart: '1973',
          periodEnd: '2025',
          priority: 1,
          spliceNote: 'Census Table 2, single source; coverage starts 1973 in the published table.',
          seamCheck: {
            type: 'single-source',
            note: 'No seam; coverage 1973–2025 only (no White-NH series before 1973).',
          },
        },
      ],
    },
    {
      spineId: 'spine-imprisonment-rate-black-us',
      title: 'Black imprisonment rate, 2010–2023',
      outcome: 'imprisonment-rate',
      raceSlice: 'black',
      unit: 'per 100,000 residents',
      definition:
        'Sentenced prisoners under state or federal jurisdiction per 100,000 Black U.S. residents, national, from BJS National Prisoner Statistics.',
      comparabilityNote:
        'REAL GAP: 1978–2009 was purged as fabricated (repo-ypfp) and has not yet been re-sourced from real annual BJS bulletins (tracked on repo-77sl) — do not present this as a full 1978-present series. UNRESOLVED SEAM at 2012→2013 (1377 to 1818, a 32% jump): 2010-2012 comes from "Prisoners in 2020" Table 5 ("all ages" basis) while 2013-2023 comes from the pre-existing NPS series; the basis difference has not been reconciled and both segments are given equal priority pending investigation.',
      theme: 'justice',
      segments: [
        {
          metricId: 'bjs-imprisonment-rate-black-nation',
          periodStart: '2010',
          periodEnd: '2023',
          priority: 1,
          spliceNote:
            'BJS NPS, single metric ID but two source vintages internally (see comparability_note for the unreconciled 2012->2013 seam).',
          seamCheck: {
            type: 'unresolved',
            seam_year_from: '2012',
            seam_year_to: '2013',
            value_from: 1377,
            value_to: 1818,
            divergence_pct: Number((((1818 - 1377) / 1377) * 100).toFixed(2)),
            note: 'Possible all-ages vs adults-18+ basis mismatch between two legitimate BJS tables; not yet reconciled. Also: 1978-2009 is a real, unfilled gap (repo-77sl).',
          },
        },
      ],
    },
    {
      spineId: 'spine-imprisonment-rate-white-us',
      title: 'White imprisonment rate, 2010–2023',
      outcome: 'imprisonment-rate',
      raceSlice: 'white',
      unit: 'per 100,000 residents',
      definition:
        'Sentenced prisoners under state or federal jurisdiction per 100,000 white U.S. residents, national, from BJS National Prisoner Statistics.',
      comparabilityNote:
        'Same structure and same caveats as the Black imprisonment spine: 1978-2009 gap (repo-77sl) and an unreconciled 2012->2013 seam (238 to 295, a comparatively larger +24% jump on a smaller base).',
      theme: 'justice',
      segments: [
        {
          metricId: 'bjs-imprisonment-rate-white-nation',
          periodStart: '2010',
          periodEnd: '2023',
          priority: 1,
          spliceNote: 'BJS NPS, single metric ID, same seam caveat as the Black twin.',
          seamCheck: {
            type: 'unresolved',
            seam_year_from: '2012',
            seam_year_to: '2013',
            value_from: 238,
            value_to: 295,
            divergence_pct: Number((((295 - 238) / 238) * 100).toFixed(2)),
            note: 'Same unreconciled basis-mismatch caveat as the Black twin; 1978-2009 gap tracked on repo-77sl.',
          },
        },
      ],
    },
    {
      spineId: 'spine-admissions-share-black-us',
      title: 'Black share of prison admissions, 1926–1986',
      outcome: 'admissions-share',
      raceSlice: 'black',
      unit: 'percent',
      definition:
        'Black share of total State and Federal prison admissions (race-known base), national, from the BJS "Race of Prisoners Admitted to State and Federal Institutions, 1926-86" bulletin (Langan, NCJ-125618, Table 2).',
      comparabilityNote:
        'Single primary source, real reporting gaps preserved (no data 1951-59, 1961-63, 1965-69, 1971-73) — not to be confused with a rate; this is a SHARE of admissions, not admissions per capita. No white twin: the source reports White/Black/Other as shares of one total rather than as independent per-capita rates, so a "white share" spine would just be the complement and add no information.',
      theme: 'justice',
      segments: [
        {
          metricId: 'bjs-admissions-share-black-nation',
          periodStart: '1926',
          periodEnd: '1986',
          priority: 1,
          spliceNote: 'BJS Langan bulletin Table 2, single source, real gaps preserved.',
          seamCheck: {
            type: 'single-source',
            note: 'No seam; genuine multi-year reporting gaps in the underlying NPS admission series.',
          },
        },
      ],
    },
  ];

  const plan = {
    scfRatioYears: scfRatio.map((r) => r.year),
    scfRatioSample: scfRatio.slice(0, 3).map((r) => `${r.year}=${r.value.toFixed(3)}`),
    spineCount: spines.length,
    segmentCount: spines.reduce((n, s) => n + s.segments.length, 0),
    spineIds: spines.map((s) => s.spineId),
  };
  console.log(JSON.stringify({ dryRun: DRY_RUN || !APPLY, plan }, null, 2));

  if (DRY_RUN || !APPLY) {
    console.log('\nDry-run only. Set DRY_RUN=0 SEED_SPINE_CLEAN_APPLY=1 to apply.');
    await pool.end();
    return;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. SCF ratio statistical_series
    await client.query(
      `INSERT INTO reference.statistical_series
         (metric_id, metric_definition, universe, unit, source_dataset, source_table, source_variable,
          geography_type, estimate_type, period_type, external_data_source_id, theme, metadata)
       VALUES ($1,$2,$3,'ratio',$4,'SCF chartbook data (derived)','median_net_worth_white / median_net_worth_black',
          'nation','ratio','point-in-time',$4,'wealth', $5::jsonb)
       ON CONFLICT (metric_id) DO UPDATE SET metric_definition=EXCLUDED.metric_definition,
         source_table=EXCLUDED.source_table, updated_at=now()`,
      [
        SCF_RATIO_METRIC,
        `White-to-Black median family net worth ratio, national, computed from SCF median wealth series (${SCF_DOLLARS}).`,
        'as published by source',
        SCF_SOURCE,
        JSON.stringify({ raceEthnicitySlice: null, derived: true }),
      ],
    );

    // 2. SCF ratio observations + derived_measurements audit
    for (const r of scfRatio) {
      const obsId = `obs:${SCF_RATIO_METRIC}:nation:US:${r.year}`;
      const ch = hash(SCF_RATIO_METRIC, r.year, r.whiteVal, r.blackVal);
      await client.query(
        `INSERT INTO reference.statistical_observations
           (id, metric_id, jurisdiction_id, boundary_version, reference_period, dataset_vintage,
            estimate, race_ethnicity_slice, status, source, source_url, retrieved_at, content_hash, metadata)
         VALUES ($1,$2,'nation:US','nation-2022',$3,$4,$5,NULL,'observed',$6,$7,$8,$9,$10::jsonb)
         ON CONFLICT (id) DO UPDATE SET estimate=EXCLUDED.estimate, content_hash=EXCLUDED.content_hash,
           dataset_vintage=EXCLUDED.dataset_vintage, source_url=EXCLUDED.source_url,
           retrieved_at=EXCLUDED.retrieved_at, metadata=EXCLUDED.metadata`,
        [
          obsId,
          SCF_RATIO_METRIC,
          r.year,
          `SCF triennial survey — derived white/black median net worth ratio (${SCF_DOLLARS})`,
          r.value,
          SCF_SOURCE,
          SCF_SOURCE_URL,
          now,
          ch,
          JSON.stringify({
            humanCitation: `White-to-Black median family net worth ratio, ${r.year}, computed from SCF (${SCF_DOLLARS}): ${r.whiteVal} / ${r.blackVal}.`,
            derived: true,
          }),
        ],
      );
      const dmId = `dm:${SCF_RATIO_METRIC}:${r.year}`;
      await client.query(
        `INSERT INTO reference.derived_measurements
           (id, method_id, method_version, input_observation_ids, value, formula, assumptions, status,
            generated_at, jurisdiction_id, reference_period, metric_id, source, source_url, content_hash, metadata)
         VALUES ($1,'ratio-of-medians','1',$2,$3,$4,$5,'derived',$6,'nation:US',$7,$8,$9,$10,$11,$12::jsonb)
         ON CONFLICT (id) DO UPDATE SET value=EXCLUDED.value, content_hash=EXCLUDED.content_hash,
           input_observation_ids=EXCLUDED.input_observation_ids, assumptions=EXCLUDED.assumptions,
           generated_at=EXCLUDED.generated_at, source_url=EXCLUDED.source_url, metadata=EXCLUDED.metadata`,
        [
          dmId,
          r.inputIds,
          r.value,
          'white_median_net_worth / black_median_net_worth',
          [`Both inputs are SCF median family net worth in ${SCF_DOLLARS}, same vintage.`],
          now,
          r.year,
          SCF_RATIO_METRIC,
          SCF_SOURCE,
          SCF_SOURCE_URL,
          hash('dm', SCF_RATIO_METRIC, r.year, r.value),
          JSON.stringify({ whiteInput: r.whiteVal, blackInput: r.blackVal }),
        ],
      );
    }

    // 3. spine_series + spine_segments (replace)
    for (const s of spines) {
      await client.query(`DELETE FROM reference.spine_segments WHERE spine_id=$1`, [s.spineId]);
      await client.query(`DELETE FROM reference.spine_series WHERE spine_id=$1`, [s.spineId]);
      await client.query(
        `INSERT INTO reference.spine_series
           (spine_id, title, outcome, race_ethnicity_slice, geography_type, unit, definition, comparability_note, theme, status)
         VALUES ($1,$2,$3,$4,'nation',$5,$6,$7,$8,'review')`,
        [
          s.spineId,
          s.title,
          s.outcome,
          s.raceSlice,
          s.unit,
          s.definition,
          s.comparabilityNote,
          s.theme,
        ],
      );
      let i = 0;
      for (const seg of s.segments) {
        await client.query(
          `INSERT INTO reference.spine_segments
             (id, spine_id, metric_id, period_start, period_end, priority, splice_note, seam_check)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
          [
            `${s.spineId}:seg${i}`,
            s.spineId,
            seg.metricId,
            seg.periodStart,
            seg.periodEnd,
            seg.priority,
            seg.spliceNote,
            JSON.stringify(seg.seamCheck),
          ],
        );
        i += 1;
      }
    }

    await client.query('COMMIT');
    console.log(
      `\nApplied: SCF ratio (${scfRatio.length} obs + derived), ${spines.length} spines, ${plan.segmentCount} segments.`,
    );
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
