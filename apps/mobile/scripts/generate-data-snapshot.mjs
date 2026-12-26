#!/usr/bin/env node
/**
 * Mobile `/data` snapshot generator.
 *
 * Reads the canonical `@repo/domain/statistics` data-page series, reconciled Neo-voiced
 * captions (`WAREHOUSE_SERIES_CAPTIONS`), and frozen v5 relational evidence exhibits
 * (`GREAT_MIGRATION_EXHIBIT_FIXTURE`, `COCAINE_SENTENCING_EXHIBIT_FIXTURE`), and emits
 * `src/features/data/data-snapshot.generated.ts` so `apps/mobile` stays 100% standalone
 * (zero runtime `@repo/domain/statistics` imports) while preventing drift against web `/data`.
 *
 * Usage:
 *   pnpm mobile:data             # regenerate in place
 *   pnpm mobile:data:check       # verify no drift (exit 1 if stale)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DATA_PAGE_INDICATOR_BUNDLE_SCHEMA_VERSION,
  DATA_PAGE_INDICATOR_FIXTURE_BUNDLE,
  WAREHOUSE_SERIES_CAPTIONS,
} from '../../../packages/domain/src/statistics/data-page-series.ts';
import {
  COCAINE_SENTENCING_EXHIBIT_FIXTURE,
  GREAT_MIGRATION_EXHIBIT_FIXTURE,
} from '../../../packages/domain/src/statistics/relational-evidence-exhibits.ts';

const here = dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = resolve(here, '../src/features/data/data-snapshot.generated.ts');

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

  return (
    `// AUTO-GENERATED by apps/mobile/scripts/generate-data-snapshot.mjs — DO NOT EDIT BY HAND.\n` +
    `// Source: packages/domain/src/statistics/{data-page-series,relational-evidence-exhibits}.ts\n` +
    `import type { RelationalEvidenceExhibitsModel } from './types';\n\n` +
    `export const DOMAIN_DATA_INDICATORS = ${JSON.stringify(domainIndicators, null, 2)} as const;\n\n` +
    `export const DOMAIN_WAREHOUSE_CAPTIONS = ${JSON.stringify(warehouseCaptions, null, 2)} as const;\n\n` +
    `export const DOMAIN_RELATIONAL_EXHIBITS: RelationalEvidenceExhibitsModel = ${JSON.stringify(exhibits, null, 2)};\n`
  );
}

function main() {
  const checkOnly = process.argv.includes('--check');
  const next = renderMobileDataSnapshot();

  if (checkOnly) {
    const existing = existsSync(OUTPUT_PATH) ? readFileSync(OUTPUT_PATH, 'utf8') : null;
    if (existing !== next) {
      console.error(
        `Mobile data snapshot is out of date: ${OUTPUT_PATH}\n` +
          `Run "pnpm mobile:data" and commit the result.`,
      );
      process.exit(1);
    }
    console.log('Mobile data snapshot: no drift.');
    return;
  }

  mkdirSync(dirname(OUTPUT_PATH), { recursive: true });
  writeFileSync(OUTPUT_PATH, next, 'utf8');
  console.log(`Wrote ${OUTPUT_PATH}`);
}

const isEntrypoint = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main();
}
