/** Read the released catalog and cross-surface citations once per cache window. */
import { cache } from 'react';
import { recordEvidenceInputs, type EvidenceClaimInput } from '@repo/public-contracts/evidence';
import { getDataPageIndicatorBuild } from '../../lib/demographics/data-page-indicators';
import { getNationalPopulationTimelineSnapshot } from '../../lib/demographics/public-stats-source';
import { loadLegalCatalog } from '../../lib/legal/public-source';
import { loadBannedBooksListing } from '../../lib/banned-books/public-source';
import { assessmentSources } from '../../lib/presidents/presidential-scoring';
import { PRESIDENTIAL_SCORECARDS } from '../../lib/presidents/presidential-scorecards';
import { loadRecordsCatalog } from '../../lib/records/records-catalog';
import {
  mergeCrossSurfaceSources,
  tallySources,
  type CrossSurfaceSourceExtras,
  type SourceLibrary,
} from './source-library';

type CatalogRow = {
  readonly evidenceInputs?: { readonly citedLineageKeys: readonly string[] };
  readonly claims?: readonly EvidenceClaimInput[];
};

const INDICATOR_TO_FIGURE: readonly (readonly [string, string])[] = [
  ['wealthComparison', 'D-06'],
  ['wealthTrend', 'D-08'],
  ['wealthRatioLongArc', 'D-09'],
  ['imprisonmentComparison', 'D-14'],
  ['cookHomeownership', 'D-10'],
  ['hmdaDenialRates', 'D-11'],
  ['nationalHomeownershipLongArc', 'D-12'],
  ['federalDrugSentences', 'D-16'],
  ['costBurdenComparison', 'D-13'],
  ['imprisonmentRatesTrend', 'D-17'],
  ['jailRatesTrend', 'D-26'],
  ['prisonAdmissionsShare', 'D-18'],
  ['lifeExpectancy', 'D-19'],
  ['infantMortality', 'D-20'],
  ['unemploymentRates', 'D-21'],
  ['povertyRates', 'D-22'],
  ['medianHouseholdIncome', 'D-23'],
  ['presidentialTurnout', 'D-24'],
  ['southernRegistration', 'D-25'],
  ['maternalMortality', 'D-27'],
  ['blackFarmOperators', 'D-28'],
  ['highSchoolCompletion', 'D-29'],
  ['bachelorsAttainment', 'D-30'],
  ['blackMembersOfCongress', 'D-31'],
];

async function collectCrossSurfaceExtras(): Promise<CrossSurfaceSourceExtras> {
  const [indicatorsRes, timelineRes, legalRes, booksRes] = await Promise.allSettled([
    getDataPageIndicatorBuild(),
    getNationalPopulationTimelineSnapshot(),
    loadLegalCatalog(),
    loadBannedBooksListing(),
  ]);

  const data: { url: string; figureId: string; figureTitle: string }[] = [];
  if (timelineRes.status === 'fulfilled' && timelineRes.value) {
    for (const s of timelineRes.value.sources) {
      data.push({
        url: s.sourceUrl,
        figureId: 'D-01',
        figureTitle: 'Decennial Census national Black population share (1790 to 2020)',
      });
    }
  }
  if (indicatorsRes.status === 'fulfilled') {
    const bundle = indicatorsRes.value.bundle as Record<string, unknown>;
    for (const [field, figureId] of INDICATOR_TO_FIGURE) {
      const entry = bundle[field] as
        { title?: string; sources?: readonly { url?: string }[] } | undefined;
      if (!entry?.sources) continue;
      for (const s of entry.sources) {
        if (typeof s.url === 'string' && s.url.startsWith('http')) {
          data.push({
            url: s.url,
            figureId,
            figureTitle: (entry.title ?? figureId).replace(/\s*[\u2013\u2014]\s*/g, ': '),
          });
        }
      }
    }
  }

  const law: { url: string; itemId: string }[] = [];
  if (legalRes.status === 'fulfilled') {
    for (const snap of legalRes.value.snapshots) {
      const url = snap.citation.archive.officialUrl ?? snap.citation.archive.sourceUrl;
      if (url) law.push({ url, itemId: snap.slug });
      const explainer = legalRes.value.explainerFor(snap.id);
      for (const src of explainer?.primarySources ?? []) {
        if (src.url) law.push({ url: src.url, itemId: `${snap.slug}:${src.url}` });
      }
    }
  }

  const presidents: { url: string; itemId: string }[] = [];
  for (const card of PRESIDENTIAL_SCORECARDS) {
    for (const assessment of card.assessments) {
      for (const src of assessmentSources(assessment)) {
        if (src.url) {
          presidents.push({
            url: src.url,
            itemId: `${card.slug}:${assessment.vector}`,
          });
        }
      }
    }
  }

  const books: { url: string; itemId: string }[] = [];
  if (booksRes.status === 'fulfilled') {
    for (const book of booksRes.value.books) {
      for (const cite of book.citations ?? []) {
        if (cite.href) books.push({ url: cite.href, itemId: `${book.slug}:${cite.href}` });
      }
    }
  }

  return { data, law, presidents, books };
}

/**
 * The released catalog's citations merged across all 5 editorial surfaces.
 * `undefined` when the archive catalog could not be read.
 */
export const loadSourceLibrary = cache(async (): Promise<SourceLibrary | undefined> => {
  try {
    const [{ data }, extras] = await Promise.all([
      loadRecordsCatalog(),
      collectCrossSurfaceExtras(),
    ]);
    const archiveLibrary = tallySources(
      (data as readonly CatalogRow[]).map(
        (row) =>
          row.evidenceInputs?.citedLineageKeys ??
          recordEvidenceInputs(row.claims ?? []).citedLineageKeys,
      ),
    );
    return mergeCrossSurfaceSources(archiveLibrary, extras);
  } catch {
    return undefined;
  }
});
