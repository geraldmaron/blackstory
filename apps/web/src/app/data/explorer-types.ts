/**
 * Pure client-safe types and labels for Act I on `/data`: 3-Lens Visual Data Studio
 * (Across Time, Across Place, Across Systems).
 */
import type { DataPageValueUnit } from '@repo/domain';
import type {
  EnslavementFlag,
  ImpactVectorKey,
  NumericVectorScore,
} from '../../lib/presidents/presidential-scoring';
import type { FigureId } from '../../components/data/figures/figure-ids';

export type ExplorerDomain =
  'population' | 'wealth' | 'housing' | 'justice' | 'health' | 'work' | 'education' | 'vote';

export const EXPLORER_DOMAIN_LABELS: Readonly<Record<ExplorerDomain, string>> = {
  population: 'Population',
  wealth: 'Wealth & land',
  housing: 'Housing',
  justice: 'Justice',
  health: 'Health',
  work: 'Work & income',
  education: 'Education',
  vote: 'Vote & Congress',
};

export type ExplorerBreak = {
  readonly startYear: number;
  readonly endYear: number;
  readonly label: string;
};

export type ExplorerAnnotation = {
  readonly year: number;
  readonly label: string;
};

export type ExplorerTrackSeries = {
  readonly id: string;
  readonly label: string;
  readonly role: 'primary' | 'comparison' | 'secondary';
};

export type ExplorerTrackPoint = {
  readonly year: number;
  readonly values: Readonly<Record<string, number>>;
};

export type ExplorerTrack = {
  readonly figureId: FigureId;
  readonly domain: ExplorerDomain;
  readonly shortLabel: string;
  readonly title: string;
  readonly unit: DataPageValueUnit;
  readonly geographyLabel: string;
  readonly caption: string;
  readonly startYear: number;
  readonly endYear: number;
  /** Positive = higher Black value indicates worse outcome (mortality, poverty, unemployment, imprisonment). */
  readonly adverseDirection: 'higher_is_worse' | 'higher_is_better' | 'neutral';
  readonly series: readonly ExplorerTrackSeries[];
  readonly points: readonly ExplorerTrackPoint[];
  readonly breaks: readonly ExplorerBreak[];
  readonly annotations: readonly ExplorerAnnotation[];
  readonly sources: readonly { readonly label: string; readonly url: string }[];
};

export type ExplorerPresidentialAct = {
  readonly presidentSlug: string;
  readonly presidentName: string;
  readonly year: number;
  readonly vector: ImpactVectorKey;
  readonly vectorLabel: string;
  readonly domains: readonly ExplorerDomain[];
  readonly score: NumericVectorScore;
  readonly act: string;
  readonly role: string;
  readonly note: string;
  readonly sourceLabel: string;
  readonly sourceUrl: string;
};

export type ExplorerPresident = {
  readonly slug: string;
  readonly name: string;
  readonly position: number;
  readonly eraLabel: string;
  readonly termStart: number;
  readonly termEnd: number;
  readonly termSpans: readonly (readonly [number, number])[];
  readonly enslavementFlag: EnslavementFlag;
  readonly enslavementDetail: string;
  readonly href: string;
  readonly acts: readonly ExplorerPresidentialAct[];
};

export type ExplorerLawEvent = {
  readonly slug: string;
  readonly href?: string;
  readonly title: string;
  readonly kind: string;
  readonly effectiveYear: number;
  readonly domains: readonly ExplorerDomain[];
  readonly citation: string;
  readonly officialUrl: string;
};

export type ExplorerPreset = {
  readonly id: string;
  readonly label: string;
  readonly finding: string;
  readonly summary: string;
  readonly startYear: number;
  readonly endYear: number;
  readonly focusYear: number;
  readonly trackIds: readonly FigureId[];
};

export type ExplorerArchiveDecadeBucket = {
  readonly decade: number;
  readonly count: number;
};

export type ExplorerStateRecord = {
  readonly code: string;
  readonly name: string;
  readonly archiveCount: number;
  readonly bookChallenges: number;
  readonly shift2010to2020?: number;
  readonly shift2000to2020?: number;
  readonly vraBefore?: number;
  readonly vraAfter?: number;
};

export type ExplorerSystemBucket = 'closing' | 'persistent' | 'acute';

export type ExplorerSystemComparison = {
  readonly figureId: FigureId;
  readonly domain: ExplorerDomain;
  readonly label: string;
  readonly bucket: ExplorerSystemBucket;
  readonly unit: DataPageValueUnit;
  readonly startYear: number;
  readonly endYear: number;
  readonly primaryLabel: string;
  readonly comparisonLabel?: string;
  readonly startPrimary: number;
  readonly endPrimary: number;
  readonly startComparison?: number;
  readonly startComparisonYear?: number;
  readonly endComparison?: number;
  readonly headlineDelta: string;
};

export type DataExplorerModel = {
  readonly minYear: number;
  readonly maxYear: number;
  readonly tracks: readonly ExplorerTrack[];
  readonly presidents: readonly ExplorerPresident[];
  readonly lawEvents: readonly ExplorerLawEvent[];
  readonly presets: readonly ExplorerPreset[];
  readonly archiveByDecade: readonly ExplorerArchiveDecadeBucket[];
  readonly states: readonly ExplorerStateRecord[];
  readonly systemPlate: readonly ExplorerSystemComparison[];
};
