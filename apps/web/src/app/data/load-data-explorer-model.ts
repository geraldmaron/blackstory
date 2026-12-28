/**
 * Server loader for Act I on `/data`: 3-Lens Visual Data Studio
 * (Across Time, Across Place, Across Systems).
 *
 * Joins longitudinal indicator tracks (through D-31) with BlackStory's place-pinned archive
 * density, banned-book state challenges, decennial state population shifts, Southern VRA
 * registration benchmarks, `/law` statutes/rulings, and the 45-president vector archive.
 */
import type {
  BannedBooksListingSnapshot,
  DataPageGroupedBarSeries,
  DataPageIndicatorBundle,
  DataPageValueUnit,
  NationalPopulationTimelineSnapshot,
  StatePopulationChange,
} from '@repo/domain';
import { US_STATES } from '@repo/domain/map/geography';
import { loadBannedBooksListing } from '../../lib/banned-books/public-source';
import { getDataPageIndicatorBuild } from '../../lib/demographics/data-page-indicators';
import {
  getNationalPopulationTimelineSnapshot,
  getStatePopulationChanges,
} from '../../lib/demographics/public-stats-source';
import { loadLawRecords, type LawRecordInput } from '../../lib/legal/public-law-records';
import { loadLegalCatalog, type LegalCatalogSource } from '../../lib/legal/public-source';
import { instrumentRecordHref } from '../../lib/place/place-slug';
import { lawRecordYear } from '../law/law-record-years';
import { buildPresidentialEraContext } from '../../lib/presidents/presidential-context';
import { PRESIDENTIAL_SCORECARD_MAP } from '../../lib/presidents/presidential-scorecards';
import { IMPACT_VECTOR_MAP, type ImpactVectorKey } from '../../lib/presidents/presidential-scoring';
import { loadRecordsCatalog } from '../../lib/records/records-catalog';
import {
  getArchiveSummarySnapshot,
  type ArchiveSummarySnapshot,
} from '../../lib/public-data/compact-snapshots';
import { createReleaseScopedCache } from '../../lib/public-data/release-scoped-cache';
import { getPublicActiveReleaseMeta } from '../../lib/public-data/source';
import { resolveStoryCollection } from '../../lib/stories/source';
import type { HydratedStory } from '../../lib/stories/hydrate';
import { termSpans } from '../presidents/(index)/term-spans';
import type { FigureId } from '../../components/data/figures/figure-ids';
import { formatDataPageValue } from '../../components/data/chart-utils';
import type {
  DataExplorerModel,
  ExplorerAnnotation,
  ExplorerArchiveDecadeBucket,
  ExplorerBreak,
  ExplorerDomain,
  ExplorerLawEvent,
  ExplorerPresident,
  ExplorerPresidentialAct,
  ExplorerPreset,
  ExplorerStateRecord,
  ExplorerSystemBucket,
  ExplorerSystemComparison,
  ExplorerTrack,
  ExplorerTrackPoint,
  ExplorerTrackSeries,
} from './explorer-types';

export { EXPLORER_DOMAIN_LABELS } from './explorer-types';
export type {
  DataExplorerModel,
  ExplorerAnnotation,
  ExplorerArchiveDecadeBucket,
  ExplorerBreak,
  ExplorerDomain,
  ExplorerLawEvent,
  ExplorerPresident,
  ExplorerPresidentialAct,
  ExplorerPreset,
  ExplorerStateRecord,
  ExplorerSystemBucket,
  ExplorerSystemComparison,
  ExplorerTrack,
  ExplorerTrackPoint,
  ExplorerTrackSeries,
} from './explorer-types';

export function cleanExplorerText(input: string): string {
  return input
    .replace(/(\d)\s*[\u2013\u2014]\s*(\d)/g, '$1-$2')
    .replace(/\s*[\u2013\u2014]\s*/g, ': ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const VECTOR_TO_DOMAINS: Readonly<Record<ImpactVectorKey, readonly ExplorerDomain[]>> = {
  freedom: ['population', 'work'],
  voting: ['vote'],
  civil_rights: ['vote', 'education', 'work', 'housing'],
  justice: ['justice'],
  courts: ['justice', 'vote'],
  housing: ['housing', 'wealth'],
  education: ['education'],
  labor: ['work'],
  funding: ['wealth', 'education', 'housing'],
  military: ['population', 'work'],
  representation: ['vote', 'justice'],
  health: ['health'],
};

const LEGAL_TOPIC_TO_DOMAIN: Readonly<Record<string, readonly ExplorerDomain[]>> = {
  voting: ['vote'],
  housing: ['housing', 'wealth'],
  employment: ['work'],
  education: ['education'],
  policing: ['justice'],
  'criminal-justice': ['justice'],
  constitutional: ['vote', 'justice', 'population'],
  health: ['health'],
  wealth: ['wealth'],
};

const TRACK_BREAKS: Partial<Record<FigureId, readonly ExplorerBreak[]>> = {
  'D-01': [
    { startYear: 1860, endYear: 1870, label: 'Free/enslaved split ends after 1860' },
    { startYear: 2000, endYear: 2020, label: '2000 Census adds multiracial reporting' },
  ],
  'D-09': [{ startYear: 1930, endYear: 1950, label: 'Sparse interwar benchmarks' }],
  'D-12': [
    {
      startYear: 1960,
      endYear: 1960,
      label: '1960 Black point (38.4%) is the published Nonwhite rate',
    },
    {
      startYear: 1970,
      endYear: 1980,
      label: 'White category shifts from incl. Hispanic to non-Hispanic in 1980',
    },
    {
      startYear: 2000,
      endYear: 2003,
      label: 'Shift from decennial census to annual CPS/HVS single-race reporting',
    },
  ],
  'D-21': [{ startYear: 1972, endYear: 1973, label: 'BLS monthly Black rate begins in 1972' }],
  'D-22': [
    {
      startYear: 1960,
      endYear: 1965,
      label: 'Official Black poverty rates not published for 1960 to 1965',
    },
    {
      startYear: 1973,
      endYear: 1973,
      label: 'White non-Hispanic poverty series begins in 1973',
    },
    { startYear: 2002, endYear: 2003, label: 'CPS single-race reclassification' },
  ],
  'D-27': [
    { startYear: 2018, endYear: 2018, label: 'NCHS restarts national series under 2003 standard' },
  ],
  'D-28': [
    {
      startYear: 1974,
      endYear: 1974,
      label: '1974 Census of Agriculture raised farm threshold to $1,000 in sales',
    },
    {
      startYear: 1997,
      endYear: 2022,
      label:
        'Shift from principal operator (to 1997) to multi-operator (2002) and Black-alone producer counts (2017-2022)',
    },
  ],
  'D-29': [{ startYear: 2002, endYear: 2003, label: 'CPS single-race reclassification' }],
  'D-30': [
    {
      startYear: 1992,
      endYear: 1992,
      label: '1992 shift from 4+ years of college to bachelor degree or higher',
    },
    { startYear: 2002, endYear: 2003, label: 'CPS single-race reclassification' },
  ],
  'D-31': [
    {
      startYear: 1901,
      endYear: 1929,
      label: '0 Black Members seated between March 1901 and March 1929',
    },
  ],
};

const TRACK_ANNOTATIONS: Partial<Record<FigureId, readonly ExplorerAnnotation[]>> = {
  'D-01': [
    { year: 1860, label: 'Last pre-Emancipation count' },
    { year: 2000, label: 'Multiracial option' },
  ],
  'D-08': [
    { year: 2007, label: 'Black pre-crash high' },
    { year: 2013, label: 'Black post-crash trough' },
    { year: 2022, label: 'Black 2022 high ($48.3k)' },
  ],
  'D-09': [
    { year: 1860, label: 'Pre-Emancipation (~56x)' },
    { year: 1980, label: 'Modern plateau (~6x)' },
  ],
  'D-12': [
    { year: 1960, label: '1960 (Nonwhite 38.4%)' },
    { year: 2004, label: 'Black peak (49.1%)' },
    { year: 2016, label: 'Post-2004 low (41.6%)' },
    { year: 2025, label: '2025 (44.7%)' },
  ],
  'D-27': [
    { year: 2021, label: '2021 pandemic peak (69.9)' },
    { year: 2023, label: '3.5x White rate (2023)' },
  ],
  'D-28': [
    { year: 1920, label: '1920 peak (925,708, ~76% tenants)' },
    { year: 1997, label: '1997 (18,451, 1.0%)' },
  ],
  'D-29': [
    { year: 1940, label: 'Black 7.7% (1940)' },
    { year: 1980, label: 'Black 51.4% (1980)' },
  ],
  'D-30': [{ year: 2023, label: 'Black 29.0% (2023)' }],
  'D-31': [
    { year: 1875, label: 'Reconstruction peak (8)' },
    { year: 1901, label: 'Zero seats (1901-1929)' },
    { year: 1971, label: 'CBC founded (1971)' },
  ],
};

function seriesToTrack(
  figureId: FigureId,
  domain: ExplorerDomain,
  shortLabel: string,
  adverseDirection: ExplorerTrack['adverseDirection'],
  source: DataPageGroupedBarSeries | undefined,
): ExplorerTrack | undefined {
  if (!source || source.series.length === 0) return undefined;
  const byYear = new Map<number, Record<string, number>>();
  for (const point of source.points) {
    const trimmed = point.period.trim();
    if (!/^\d{4}$/.test(trimmed)) continue;
    const year = Number(trimmed);
    const values: Record<string, number> = {};
    let hasValue = false;
    for (const def of source.series) {
      const value = point.values[def.id];
      if (typeof value === 'number' && Number.isFinite(value)) {
        values[def.id] = value;
        hasValue = true;
      }
    }
    if (hasValue) byYear.set(year, values);
  }
  const points: ExplorerTrackPoint[] = [...byYear.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, values]) => ({ year, values }));
  if (points.length < 2) return undefined;

  const series: ExplorerTrackSeries[] = source.series.map((def, idx) => ({
    id: def.id,
    label: cleanExplorerText(def.label),
    role: idx === 0 ? 'primary' : idx === 1 ? 'comparison' : 'secondary',
  }));

  return {
    figureId,
    domain,
    shortLabel,
    title: cleanExplorerText(source.title),
    unit: source.unit,
    geographyLabel: cleanExplorerText(source.geographyLabel),
    caption: cleanExplorerText(source.caption),
    startYear: points[0]!.year,
    endYear: points.at(-1)!.year,
    adverseDirection,
    series,
    points,
    breaks: TRACK_BREAKS[figureId] ?? [],
    annotations: TRACK_ANNOTATIONS[figureId] ?? [],
    sources: source.sources.map((s) => ({
      label: cleanExplorerText(s.label),
      url: s.url,
    })),
  };
}

function timelineToPopulationTrack(
  timeline: NationalPopulationTimelineSnapshot | null,
): ExplorerTrack | undefined {
  if (!timeline || timeline.rows.length < 2) return undefined;
  const byYear = new Map<number, { black_share: number; enslaved_share?: number }>();
  for (const row of timeline.rows) {
    if (!Number.isFinite(row.year) || typeof row.blackShareOfTotalPct !== 'number') continue;
    const entry: { black_share: number; enslaved_share?: number } = {
      black_share: Number(row.blackShareOfTotalPct.toFixed(1)),
    };
    if (
      typeof row.enslavedBlackPopulation === 'number' &&
      typeof row.totalPopulation === 'number' &&
      row.totalPopulation > 0
    ) {
      entry.enslaved_share = Number(
        ((row.enslavedBlackPopulation / row.totalPopulation) * 100).toFixed(1),
      );
    }
    byYear.set(row.year, entry);
  }
  const points: ExplorerTrackPoint[] = [...byYear.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, values]) => ({ year, values }));
  if (points.length < 2) return undefined;
  return {
    figureId: 'D-01',
    domain: 'population',
    shortLabel: 'Black population share (%)',
    title: 'Black share of U.S. population, 1790 to 2020',
    unit: 'percent',
    geographyLabel: 'United States',
    caption:
      'The Black population grew 54-fold from 757,208 people in 1790 (92% enslaved) to 41.1 million Black-alone residents in 2020, while its share of the U.S. total shifted alongside non-Black immigration, Emancipation, the Great Migration, and multiracial reporting added in 2000.',
    startYear: points[0]!.year,
    endYear: points.at(-1)!.year,
    adverseDirection: 'neutral',
    series: [
      { id: 'black_share', label: 'Black share of total population', role: 'primary' },
      { id: 'enslaved_share', label: 'Enslaved (% of U.S. total, to 1860)', role: 'secondary' },
    ],
    points,
    breaks: TRACK_BREAKS['D-01'] ?? [],
    annotations: TRACK_ANNOTATIONS['D-01'] ?? [],
    sources: timeline.sources.slice(0, 3).map((s) => ({
      label: cleanExplorerText(s.label),
      url: s.sourceUrl,
    })),
  };
}

function parseAssessmentYear(rawYear: string, fallbackYear: number): number {
  const match = rawYear.match(/\b(1[789]\d{2}|20\d{2})\b/);
  return match ? Number(match[1]) : fallbackYear;
}

function buildPresidents(
  stories: readonly HydratedStory[],
  currentYear: number,
): ExplorerPresident[] {
  const context = buildPresidentialEraContext(stories, 1789, currentYear, currentYear);
  const items: ExplorerPresident[] = [];
  for (const entry of context.entries) {
    const scorecard = PRESIDENTIAL_SCORECARD_MAP[entry.slug];
    const spans = termSpans(entry.eraLabel, currentYear);
    const resolvedSpans = spans.length > 0 ? spans : [[entry.termStart, entry.termEnd] as const];
    const acts: ExplorerPresidentialAct[] = (scorecard?.assessments ?? []).map((assessment) => {
      const vectorMeta = IMPACT_VECTOR_MAP[assessment.vector];
      return {
        presidentSlug: entry.slug,
        presidentName: cleanExplorerText(entry.title),
        year: parseAssessmentYear(assessment.year, entry.termStart),
        vector: assessment.vector,
        vectorLabel: cleanExplorerText(vectorMeta.label),
        domains: VECTOR_TO_DOMAINS[assessment.vector],
        score: assessment.score,
        act: cleanExplorerText(assessment.act),
        role: cleanExplorerText(assessment.role),
        note: cleanExplorerText(assessment.note),
        sourceLabel: cleanExplorerText(assessment.sourceLabel),
        sourceUrl: assessment.sourceUrl,
      };
    });
    items.push({
      slug: entry.slug,
      name: cleanExplorerText(entry.title),
      position: entry.position,
      eraLabel: cleanExplorerText(entry.eraLabel),
      termStart: entry.termStart,
      termEnd: entry.termEnd,
      termSpans: resolvedSpans,
      enslavementFlag: scorecard?.enslavementFlag ?? 'post_emancipation',
      enslavementDetail: cleanExplorerText(scorecard?.enslavementDetail ?? entry.enslavementNote),
      href: entry.href,
      acts: acts.sort((a, b) => a.year - b.year),
    });
  }
  return items.sort((a, b) => a.termStart - b.termStart || a.position - b.position);
}

function inferRecordDomains(record: LawRecordInput): ExplorerDomain[] {
  const domainSet = new Set<ExplorerDomain>();
  const tags = [...record.topicTags, ...(record.topicIds ?? [])];
  for (const tag of tags) {
    if (tag === 'voting-rights') domainSet.add('vote');
    if (tag === 'housing' || tag === 'fair-housing') {
      domainSet.add('housing');
      domainSet.add('wealth');
    }
    if (tag === 'education') domainSet.add('education');
    if (tag === 'employment') domainSet.add('work');
    if (tag === 'criminal-justice' || tag === 'policing') domainSet.add('justice');
    if (tag === 'constitutional-law') {
      domainSet.add('vote');
      domainSet.add('justice');
    }
  }
  const lower = `${record.id} ${record.displayName}`.toLowerCase();
  if (/housing|home|loan|readjustment|mortgage|covenant/.test(lower)) {
    domainSet.add('housing');
    domainSet.add('wealth');
  }
  if (/school|college|brown|milliken|swann|bakke|berea/.test(lower)) domainSet.add('education');
  if (/labor|social_security|griggs|employment|8802|9981/.test(lower)) domainSet.add('work');
  if (/drug|sentencing|prison|black_codes|bailey|powell|norris|batson|cruikshank/.test(lower)) {
    domainSet.add('justice');
  }
  if (/vote|voting|poll_tax|grandfather|primary|guinn|smith_v_allwright|gomillion/.test(lower)) {
    domainSet.add('vote');
  }
  if (/emancipation|fugitive_slave|dred_scott|missouri_compromise|exclusion/.test(lower)) {
    domainSet.add('population');
    domainSet.add('justice');
  }
  if (domainSet.size === 0) domainSet.add('vote');
  return [...domainSet];
}

function buildLawEvents(
  catalog: LegalCatalogSource,
  lawRecords: readonly LawRecordInput[] = [],
): ExplorerLawEvent[] {
  const events: ExplorerLawEvent[] = [];
  const coveredEntityIds = new Set<string>();
  for (const snapshot of catalog.snapshots) {
    if (snapshot.canonicalEntityId) coveredEntityIds.add(snapshot.canonicalEntityId);
    if (typeof snapshot.effectiveYear !== 'number' || !Number.isFinite(snapshot.effectiveYear)) {
      continue;
    }
    const domainSet = new Set<ExplorerDomain>();
    for (const topic of snapshot.topics) {
      for (const domain of LEGAL_TOPIC_TO_DOMAIN[topic] ?? []) domainSet.add(domain);
    }
    if (domainSet.size === 0) domainSet.add('vote');
    const href = `/law/${snapshot.slug}`;
    events.push({
      slug: snapshot.slug,
      href,
      title: cleanExplorerText(snapshot.title),
      kind: cleanExplorerText(snapshot.kind.replace(/-/g, ' ')),
      effectiveYear: snapshot.effectiveYear,
      domains: [...domainSet],
      citation: cleanExplorerText(snapshot.citation.canonicalCitation),
      officialUrl: snapshot.citation.archive.officialUrl ?? snapshot.citation.archive.sourceUrl,
    });
  }
  for (const record of lawRecords) {
    if (coveredEntityIds.has(record.id)) continue;
    coveredEntityIds.add(record.id);
    const effectiveYear = lawRecordYear(record.id);
    if (typeof effectiveYear !== 'number' || !Number.isFinite(effectiveYear)) continue;
    const href = instrumentRecordHref(record);
    if (!href) continue;
    events.push({
      slug: record.id,
      href,
      title: cleanExplorerText(record.displayName),
      kind: record.kind === 'case' ? 'case record' : 'law record',
      effectiveYear,
      domains: inferRecordDomains(record),
      citation: cleanExplorerText(record.displayName),
      officialUrl: href,
    });
  }
  return events.sort((a, b) => a.effectiveYear - b.effectiveYear || a.title.localeCompare(b.title));
}

function buildPresets(availableIds: ReadonlySet<FigureId>): ExplorerPreset[] {
  const pickTracks = (
    preferred: readonly FigureId[],
    fallback: readonly FigureId[],
  ): readonly FigureId[] => {
    const kept = preferred.filter((id) => availableIds.has(id));
    return kept.length >= 2 ? kept : fallback.filter((id) => availableIds.has(id));
  };

  const hasFullHealth = availableIds.has('D-19') && availableIds.has('D-20');
  const hasFullModernEconomy =
    availableIds.has('D-21') || availableIds.has('D-22') || availableIds.has('D-17');

  return [
    {
      id: 'wealth-and-land',
      label: 'Land Lost, Equity Locked Out',
      finding:
        'Black principal farm operators fell from 925,708 in 1920 (14.4% of U.S. farms, about 76% tenants) to 18,451 in 1997 (1.0%) alongside rural credit exclusion and mechanization, while FHA-era housing barriers left a 29.6 pp Black-White homeownership gap in 2025.',
      summary:
        'Tracks how the collapse of Black Southern farming and persistent homeownership barriers kept the White-to-Black wealth ratio wide from 1860 to 2025.',
      startYear: 1860,
      endYear: 2025,
      focusYear: 1920,
      trackIds: pickTracks(['D-28', 'D-12', 'D-09'], ['D-28', 'D-12', 'D-09']),
    },
    {
      id: 'education-and-franchise',
      label: 'Schools & Ballot Opened',
      finding:
        'Once litigation and federal enforcement opened classrooms and polling places, Black high school completion surged from 7.7% in 1940 to 91.3% in 2023 and Congressional representation rebuilt from zero seats (March 1901 to March 1929) to 71 in 2025.',
      summary:
        'Shows how rapidly Black communities closed secondary-school and political representation gaps whenever legal exclusion was dismantled.',
      startYear: 1865,
      endYear: 2025,
      focusYear: 1965,
      trackIds: pickTracks(['D-31', 'D-29', 'D-30'], ['D-31', 'D-29', 'D-30']),
    },
    {
      id: 'health-and-survival',
      label: 'Childbirth & Survival Divide',
      finding: hasFullHealth
        ? 'Black (nonwhite pre-1970) life expectancy gained more than 40 years since 1900 (narrowing the racial gap from 14.6 to 4.1 years), yet Black infant and maternal mortality remain more than double White rates inside U.S. medical care.'
        : 'From 2018 to 2023 under the revised national death-certificate standard, Black non-Hispanic maternal mortality stayed 2.5 to 3.5 times the White non-Hispanic rate, peaking at 69.9 per 100,000 live births in 2021.',
      summary: hasFullHealth
        ? 'Contrasts a 40-year gain in Black life expectancy since 1900 with enduring racial disparities in infant and maternal survival.'
        : 'Tracks CDC/NCHS maternal mortality per 100,000 live births from 2018 to 2023, where Black mothers face 3.5x the White mortality rate.',
      startYear: hasFullHealth ? 1900 : 2018,
      endYear: hasFullHealth ? 2024 : 2023,
      focusYear: 2023,
      trackIds: hasFullHealth
        ? pickTracks(['D-19', 'D-20', 'D-27'], ['D-27'])
        : (['D-27'] as const).filter((id) => availableIds.has(id)),
    },
    {
      id: 'justice-and-economy',
      label: 'Post-1980 Wealth & Imprisonment',
      finding: hasFullModernEconomy
        ? 'Since 1989, median White family net worth stayed 6 to 17 times Black family net worth (9.1x in 2025 at $332.1k vs. $36.4k) while Black adults remained imprisoned at more than 5 times the White rate (1,218 vs. 231 per 100k in 2023).'
        : 'Since 1989, median White family net worth stayed 6 to 17 times Black family net worth (9.1x in 2025 at $332.1k vs. $36.4k) even as Black college attainment climbed to 29.0%.',
      summary: hasFullModernEconomy
        ? 'Follows post-1980 family wealth, jobs, poverty, and adult imprisonment to show why educational gains alone have not equalized household security or justice exposure.'
        : 'Follows post-1980 Survey of Consumer Finances wealth alongside rising Black college attainment and persistent homeownership barriers.',
      startYear: 1980,
      endYear: 2025,
      focusYear: 2013,
      trackIds: pickTracks(['D-08', 'D-21', 'D-22', 'D-17'], ['D-08', 'D-30', 'D-12']),
    },
  ];
}

export type ArchiveCatalogEntryLike = {
  readonly jurisdictionState?: string;
  readonly locationLabel?: string;
  readonly eraBuckets?: readonly string[];
};

const STATE_BY_CODE = new Map(US_STATES.map((s) => [s.postalCode.toUpperCase(), s]));
const STATE_BY_NAME = new Map(US_STATES.map((s) => [s.name.toLowerCase(), s]));
const STATE_BY_FIPS = new Map(US_STATES.map((s) => [s.fips, s]));

function resolveStateCode(row: ArchiveCatalogEntryLike): string | undefined {
  const candidates = [row.jurisdictionState, row.locationLabel];
  for (const raw of candidates) {
    if (!raw) continue;
    const trimmed = raw.trim();
    const upper = trimmed.toUpperCase();
    if (STATE_BY_CODE.has(upper)) return upper;
    const byName = STATE_BY_NAME.get(trimmed.toLowerCase());
    if (byName) return byName.postalCode;
    const suffixMatch = trimmed.match(/,\s*([A-Z]{2})\b/);
    if (suffixMatch && STATE_BY_CODE.has(suffixMatch[1]!)) return suffixMatch[1]!;
    for (const [nameLower, state] of STATE_BY_NAME.entries()) {
      if (trimmed.toLowerCase().endsWith(nameLower)) return state.postalCode;
    }
  }
  return undefined;
}

function buildArchiveDecades(
  rows: readonly ArchiveCatalogEntryLike[],
): ExplorerArchiveDecadeBucket[] {
  const counts = new Map<number, number>();
  for (let decade = 1790; decade <= 2020; decade += 10) counts.set(decade, 0);
  for (const row of rows) {
    for (const bucket of row.eraBuckets ?? []) {
      const m = bucket.match(/^(\d{4})s?$/);
      if (!m) continue;
      const decade = Math.floor(Number(m[1]) / 10) * 10;
      if (decade >= 1790 && decade <= 2020) {
        counts.set(decade, (counts.get(decade) ?? 0) + 1);
      }
    }
  }
  return [...counts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([decade, count]) => ({ decade, count }));
}

function buildStates(params: {
  readonly archiveRows: readonly ArchiveCatalogEntryLike[];
  readonly archiveCountsByState?: Readonly<Record<string, number>>;
  readonly books: BannedBooksListingSnapshot | null;
  readonly shifts2010: readonly StatePopulationChange[];
  readonly shifts2000: readonly StatePopulationChange[];
  readonly southernRegistration: DataPageGroupedBarSeries | undefined;
}): ExplorerStateRecord[] {
  const archiveCounts = new Map<string, number>();
  if (params.archiveCountsByState) {
    for (const [code, count] of Object.entries(params.archiveCountsByState)) {
      archiveCounts.set(code.toUpperCase(), count);
    }
  } else {
    for (const row of params.archiveRows) {
      const code = resolveStateCode(row);
      if (code) archiveCounts.set(code, (archiveCounts.get(code) ?? 0) + 1);
    }
  }

  const bookCounts = new Map<string, number>();
  for (const book of params.books?.books ?? []) {
    const bookStates = new Set<string>();
    for (const challenge of book.challenges ?? []) {
      const upper = challenge.state.toUpperCase();
      if (STATE_BY_CODE.has(upper)) bookStates.add(upper);
    }
    for (const st of bookStates) bookCounts.set(st, (bookCounts.get(st) ?? 0) + 1);
  }

  const shift2010ByCode = new Map<string, number>();
  for (const row of params.shifts2010) {
    const st = STATE_BY_FIPS.get(row.stateFips);
    if (st) shift2010ByCode.set(st.postalCode, Number(row.shareChangePp.toFixed(1)));
  }

  const shift2000ByCode = new Map<string, number>();
  for (const row of params.shifts2000) {
    const st = STATE_BY_FIPS.get(row.stateFips);
    if (st) shift2000ByCode.set(st.postalCode, Number(row.shareChangePp.toFixed(1)));
  }

  const vraByCode = new Map<string, { before: number; after: number }>();
  for (const pt of params.southernRegistration?.points ?? []) {
    const st = STATE_BY_NAME.get(pt.period.trim().toLowerCase());
    if (st && typeof pt.values.before === 'number' && typeof pt.values.after === 'number') {
      vraByCode.set(st.postalCode, { before: pt.values.before, after: pt.values.after });
    }
  }

  return US_STATES.map((st) => {
    const m2010 = shift2010ByCode.get(st.postalCode);
    const m2000 = shift2000ByCode.get(st.postalCode);
    const vra = vraByCode.get(st.postalCode);
    return {
      code: st.postalCode,
      name: st.name,
      archiveCount: archiveCounts.get(st.postalCode) ?? 0,
      bookChallenges: bookCounts.get(st.postalCode) ?? 0,
      ...(m2010 !== undefined ? { shift2010to2020: m2010 } : {}),
      ...(m2000 !== undefined ? { shift2000to2020: m2000 } : {}),
      ...(vra ? { vraBefore: vra.before, vraAfter: vra.after } : {}),
    };
  });
}

const SYSTEM_PLATE_SPECS: readonly {
  readonly figureId: FigureId;
  readonly label: string;
  readonly bucket: ExplorerSystemBucket;
}[] = [
  { figureId: 'D-29', label: 'High school completion (ages 25+)', bucket: 'closing' },
  { figureId: 'D-30', label: "Bachelor's degree attainment (ages 25+)", bucket: 'closing' },
  { figureId: 'D-31', label: 'Black Members of Congress', bucket: 'closing' },
  { figureId: 'D-12', label: 'National homeownership rate', bucket: 'persistent' },
  {
    figureId: 'D-09',
    label: 'White-to-Black wealth ratio (DKKS; non-Black pre-1950)',
    bucket: 'persistent',
  },
  { figureId: 'D-08', label: 'Median family net worth (2025 dollars)', bucket: 'persistent' },
  { figureId: 'D-23', label: 'Median household income (2025 dollars)', bucket: 'persistent' },
  { figureId: 'D-19', label: 'Life expectancy at birth', bucket: 'persistent' },
  { figureId: 'D-22', label: 'Poverty rate', bucket: 'persistent' },
  { figureId: 'D-28', label: 'Black farm operators and producers', bucket: 'acute' },
  { figureId: 'D-27', label: 'Maternal mortality rate', bucket: 'acute' },
  { figureId: 'D-20', label: 'Infant mortality rate', bucket: 'acute' },
  { figureId: 'D-17', label: 'Imprisonment rate per 100,000 adults', bucket: 'acute' },
];

function buildSystemPlate(tracks: readonly ExplorerTrack[]): ExplorerSystemComparison[] {
  const byId = new Map(tracks.map((t) => [t.figureId, t]));
  const items: ExplorerSystemComparison[] = [];

  for (const spec of SYSTEM_PLATE_SPECS) {
    const track = byId.get(spec.figureId);
    if (!track || track.points.length < 2) continue;
    const primary = track.series[0];
    const comparison = track.series.find((s) => s.role === 'comparison');
    if (!primary) continue;

    const first = track.points[0]!;
    const last = track.points.at(-1)!;
    const startPrimary = first.values[primary.id];
    const endPrimary = last.values[primary.id];
    if (typeof startPrimary !== 'number' || typeof endPrimary !== 'number') continue;

    const firstPaired = comparison
      ? track.points.find(
          (pt) =>
            typeof pt.values[primary.id] === 'number' &&
            typeof pt.values[comparison.id] === 'number',
        )
      : undefined;
    const startComparison =
      comparison && firstPaired ? firstPaired.values[comparison.id] : undefined;
    const startComparisonYear = firstPaired?.year;
    const endComparison = comparison ? last.values[comparison.id] : undefined;

    const fmt = (v: number) => formatDataPageValue(v, track.unit as DataPageValueUnit);
    const fmtGap = (v: number) =>
      track.unit === 'percent' ? `${Number(v.toFixed(1))} pp` : fmt(Number(v.toFixed(1)));
    let headlineDelta: string;
    if (track.figureId === 'D-31') {
      headlineDelta = `1869: ${fmt(startPrimary)} | 1875 peak: 8 | 1901-1929 trough: 0 | ${last.year}: ${fmt(endPrimary)}`;
    } else if (track.figureId === 'D-28') {
      headlineDelta = `1900: ${fmt(startPrimary)} | 1920 peak: 925,708 (14.4% of U.S. farms) | 1997: 18,451 (1.0%) | ${last.year}: ${fmt(endPrimary)} Black-alone producers (new basis)`;
    } else if (
      typeof startComparison === 'number' &&
      typeof endComparison === 'number' &&
      firstPaired
    ) {
      const pairedStartPrimary = firstPaired.values[primary.id]!;
      const startGap = Math.abs(startComparison - pairedStartPrimary);
      const endGap = Math.abs(endComparison - endPrimary);
      const gapSpan = firstPaired.year !== first.year ? ` (${firstPaired.year}-${last.year})` : '';
      headlineDelta = `Black ${fmt(startPrimary)} to ${fmt(endPrimary)} (${first.year}-${last.year}) | White ${fmt(startComparison)} to ${fmt(endComparison)} (${firstPaired.year}-${last.year}) | Gap${gapSpan} ${fmtGap(startGap)} to ${fmtGap(endGap)}`;
    } else {
      headlineDelta = `${first.year}: ${fmt(startPrimary)} to ${last.year}: ${fmt(endPrimary)}`;
    }

    items.push({
      figureId: track.figureId,
      domain: track.domain,
      label: spec.label,
      bucket: spec.bucket,
      unit: track.unit,
      startYear: first.year,
      endYear: last.year,
      primaryLabel: primary.label,
      ...(comparison ? { comparisonLabel: comparison.label } : {}),
      startPrimary,
      endPrimary,
      ...(typeof startComparison === 'number' ? { startComparison } : {}),
      ...(typeof startComparisonYear === 'number' ? { startComparisonYear } : {}),
      ...(typeof endComparison === 'number' ? { endComparison } : {}),
      headlineDelta,
    });
  }
  return items;
}

export type ExplorerReaders = {
  readonly loadIndicators: () => Promise<{ readonly bundle: DataPageIndicatorBundle }>;
  readonly loadTimeline: () => Promise<NationalPopulationTimelineSnapshot | null>;
  readonly loadPresidents: () => Promise<readonly HydratedStory[]>;
  readonly loadLegal: () => Promise<LegalCatalogSource>;
  readonly loadLawRecords?: () => Promise<readonly LawRecordInput[]>;
  readonly loadArchiveSummary?: () => Promise<ArchiveSummarySnapshot | undefined>;
  readonly loadArchive?: () => Promise<{ readonly data: readonly ArchiveCatalogEntryLike[] }>;
  readonly loadBooks?: () => Promise<BannedBooksListingSnapshot | null>;
  readonly loadStateShifts2010?: () => Promise<readonly StatePopulationChange[]>;
  readonly loadStateShifts2000?: () => Promise<readonly StatePopulationChange[]>;
  readonly currentYear?: number;
};

export async function buildDataExplorerModel(readers: ExplorerReaders): Promise<DataExplorerModel> {
  const currentYear = readers.currentYear ?? new Date().getFullYear();
  const [
    indicatorResult,
    timelineResult,
    presidentStories,
    legalCatalog,
    lawRecords,
    archiveSummary,
    booksResult,
    shifts2010,
    shifts2000,
  ] = await Promise.all([
    readers.loadIndicators().catch(() => null),
    readers.loadTimeline().catch(() => null),
    readers.loadPresidents().catch(() => []),
    readers.loadLegal().catch(() => ({ snapshots: [], explainerFor: () => undefined })),
    readers.loadLawRecords ? readers.loadLawRecords().catch(() => []) : Promise.resolve([]),
    readers.loadArchiveSummary
      ? readers.loadArchiveSummary().catch(() => undefined)
      : Promise.resolve(undefined),
    readers.loadBooks ? readers.loadBooks().catch(() => null) : Promise.resolve(null),
    readers.loadStateShifts2010
      ? readers.loadStateShifts2010().catch(() => [])
      : Promise.resolve([]),
    readers.loadStateShifts2000
      ? readers.loadStateShifts2000().catch(() => [])
      : Promise.resolve([]),
  ]);

  const archiveResult =
    archiveSummary !== undefined
      ? { data: [] as readonly ArchiveCatalogEntryLike[] }
      : readers.loadArchive
        ? await readers
            .loadArchive()
            .catch(() => ({ data: [] as readonly ArchiveCatalogEntryLike[] }))
        : { data: [] as readonly ArchiveCatalogEntryLike[] };

  const bundle = indicatorResult?.bundle;
  const candidateTracks: (ExplorerTrack | undefined)[] = [
    timelineToPopulationTrack(timelineResult),
    seriesToTrack(
      'D-09',
      'wealth',
      'Wealth ratio (White/Black)',
      'higher_is_worse',
      bundle?.wealthRatioLongArc,
    ),
    seriesToTrack(
      'D-08',
      'wealth',
      'Median family wealth ($)',
      'higher_is_better',
      bundle?.wealthTrend,
    ),
    seriesToTrack(
      'D-28',
      'wealth',
      'Black farm operators',
      'higher_is_better',
      bundle?.blackFarmOperators,
    ),
    seriesToTrack(
      'D-12',
      'housing',
      'Homeownership rate (%)',
      'higher_is_better',
      bundle?.nationalHomeownershipLongArc,
    ),
    seriesToTrack(
      'D-17',
      'justice',
      'Imprisonment rate (/100k)',
      'higher_is_worse',
      bundle?.imprisonmentRatesTrend,
    ),
    seriesToTrack(
      'D-26',
      'justice',
      'Jail incarceration (/100k)',
      'higher_is_worse',
      bundle?.jailRatesTrend,
    ),
    seriesToTrack(
      'D-18',
      'justice',
      'Black share of admissions (%)',
      'higher_is_worse',
      bundle?.prisonAdmissionsShare,
    ),
    seriesToTrack(
      'D-19',
      'health',
      'Life expectancy (years)',
      'higher_is_better',
      bundle?.lifeExpectancy,
    ),
    seriesToTrack(
      'D-20',
      'health',
      'Infant mortality (/1,000)',
      'higher_is_worse',
      bundle?.infantMortality,
    ),
    seriesToTrack(
      'D-27',
      'health',
      'Maternal mortality (/100k)',
      'higher_is_worse',
      bundle?.maternalMortality,
    ),
    seriesToTrack(
      'D-21',
      'work',
      'Unemployment rate (%)',
      'higher_is_worse',
      bundle?.unemploymentRates,
    ),
    seriesToTrack('D-22', 'work', 'Poverty rate (%)', 'higher_is_worse', bundle?.povertyRates),
    seriesToTrack(
      'D-23',
      'work',
      'Median household income ($)',
      'higher_is_better',
      bundle?.medianHouseholdIncome,
    ),
    seriesToTrack(
      'D-29',
      'education',
      'High school completion (%)',
      'higher_is_better',
      bundle?.highSchoolCompletion,
    ),
    seriesToTrack(
      'D-30',
      'education',
      "Bachelor's attainment (%)",
      'higher_is_better',
      bundle?.bachelorsAttainment,
    ),
    seriesToTrack(
      'D-24',
      'vote',
      'Presidential turnout (%)',
      'higher_is_better',
      bundle?.presidentialTurnout,
    ),
    seriesToTrack(
      'D-31',
      'vote',
      'Black Members of Congress',
      'higher_is_better',
      bundle?.blackMembersOfCongress,
    ),
  ];

  const tracks = candidateTracks.filter((track): track is ExplorerTrack => track !== undefined);
  const availableIds = new Set(tracks.map((track) => track.figureId));

  return {
    minYear: 1790,
    maxYear: Math.max(2025, currentYear),
    tracks,
    presidents: buildPresidents(presidentStories, currentYear),
    lawEvents: buildLawEvents(legalCatalog, lawRecords),
    presets: buildPresets(availableIds),
    archiveByDecade: archiveSummary
      ? Array.from({ length: 24 }, (_, idx) => {
          const decade = 1790 + idx * 10;
          return { decade, count: archiveSummary.byDecade[String(decade)] ?? 0 };
        })
      : buildArchiveDecades(archiveResult.data),
    states: buildStates({
      archiveRows: archiveResult.data,
      ...(archiveSummary ? { archiveCountsByState: archiveSummary.byState } : {}),
      books: booksResult,
      shifts2010,
      shifts2000,
      southernRegistration: bundle?.southernRegistration,
    }),
    systemPlate: buildSystemPlate(tracks),
  };
}

const dataExplorerModelCache = createReleaseScopedCache<DataExplorerModel>({
  kind: 'data-explorer-model-v4',
});

function buildLiveDataExplorerModel(): Promise<DataExplorerModel> {
  return buildDataExplorerModel({
    loadIndicators: getDataPageIndicatorBuild,
    loadTimeline: getNationalPopulationTimelineSnapshot,
    loadPresidents: () => resolveStoryCollection('presidents', { hydrateLinkedData: false }),
    loadLegal: loadLegalCatalog,
    loadLawRecords,
    loadArchiveSummary: getArchiveSummarySnapshot,
    loadArchive: loadRecordsCatalog,
    loadBooks: loadBannedBooksListing,
    loadStateShifts2010: () => getStatePopulationChanges('2010', '2020'),
    loadStateShifts2000: () => getStatePopulationChanges('2000', '2020'),
  });
}

export async function loadDataExplorerModel(): Promise<DataExplorerModel> {
  const release = await getPublicActiveReleaseMeta();
  if (release) {
    const cached = await dataExplorerModelCache.get(release, buildLiveDataExplorerModel);
    if (cached !== undefined) return cached;
  }
  return buildLiveDataExplorerModel();
}
