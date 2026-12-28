/**
 * Mobile-local types for the Data screen — mirror web `/data` and `@repo/domain/statistics`
 * v5 contracts without importing `@repo/domain` at runtime (mobile builds standalone outside
 * the pnpm workspace; values are generated via `apps/mobile/scripts/generate-data-snapshot.ts`).
 */

export type DataValueUnit =
  'usd' | 'percent' | 'per_100k' | 'months' | 'years' | 'per_1k' | 'ratio' | 'count';

export type DataSourceRef = {
  readonly label: string;
  readonly url: string;
};

export type DataRacePairPoint = {
  readonly label: string;
  readonly value: number;
  readonly unit: DataValueUnit;
};

/** Two-slice juxtaposition for one place and period (wealth, justice, cost burden). */
export type DataRacePairSeries = {
  readonly id: string;
  readonly title: string;
  readonly caption: string;
  readonly geographyLabel: string;
  readonly referencePeriod: string;
  readonly primary: DataRacePairPoint;
  readonly comparison: DataRacePairPoint;
  readonly ratioLabel?: string;
  readonly ratioValue?: number;
  readonly sources: readonly DataSourceRef[];
};

export type DataGroupedBarSeriesDef = {
  readonly id: string;
  readonly label: string;
};

export type DataGroupedBarPoint = {
  readonly period: string;
  readonly values: Readonly<Record<string, number>>;
};

/** Period x series values for single- and dual-series indicators. */
export type DataGroupedBarSeries = {
  readonly id: string;
  readonly title: string;
  readonly caption: string;
  readonly geographyLabel: string;
  readonly unit: DataValueUnit;
  readonly series: readonly DataGroupedBarSeriesDef[];
  readonly points: readonly DataGroupedBarPoint[];
  /** Optional complete series shown in the accessible View table when the compact strip samples benchmark years. */
  readonly tablePoints?: readonly DataGroupedBarPoint[];
  readonly sources: readonly DataSourceRef[];
};

export type DataIndicatorBundle = {
  readonly bundleSchemaVersion: number;
  readonly wealthComparison: DataRacePairSeries;
  readonly wealthTrend: DataGroupedBarSeries;
  readonly wealthRatioLongArc: DataGroupedBarSeries;
  readonly imprisonmentComparison: DataRacePairSeries;
  readonly nationalHomeownership: DataGroupedBarSeries;
  readonly hmdaDenialRates: DataGroupedBarSeries;
  readonly federalDrugSentences: DataGroupedBarSeries;
  readonly lifeExpectancy: DataGroupedBarSeries;
  readonly infantMortality: DataGroupedBarSeries;
  readonly maternalMortality: DataGroupedBarSeries;
  readonly blackFarmOperators: DataGroupedBarSeries;
  readonly highSchoolCompletion: DataGroupedBarSeries;
  readonly bachelorsAttainment: DataGroupedBarSeries;
  readonly blackMembersOfCongress: DataGroupedBarSeries;
  readonly unemploymentRates: DataGroupedBarSeries;
  readonly povertyRates: DataGroupedBarSeries;
  readonly medianHouseholdIncome: DataGroupedBarSeries;
  readonly presidentialTurnout: DataGroupedBarSeries;
  readonly southernRegistration: DataGroupedBarSeries;
  readonly generatedAt: string;
  readonly servedFrom: 'fixture';
};

/** One decennial census: the Black population counted and the total, states and DC. */
export type DataCensusRow = {
  readonly year: number;
  readonly blackPopulation: number;
  readonly totalPopulation: number;
};

export type DataCensusTimeline = {
  readonly id: string;
  readonly title: string;
  readonly caption: string;
  readonly geographyLabel: string;
  /** First census counted under the current definition; shares before it are measured differently. */
  readonly definitionChangeYear: number;
  readonly rows: readonly DataCensusRow[];
  readonly sources: readonly DataSourceRef[];
};

// ---------------------------------------------------------------------------
// v5 Relational Evidence Spine Exhibits (generated from @repo/domain/statistics)
// ---------------------------------------------------------------------------

export type EvidenceCoverageCellStatus =
  'published' | 'not_yet_acquired' | 'not_measured' | 'rights_gated' | 'suppressed';

export type EvidenceExhibitStudy = {
  readonly id: string;
  readonly citationShort: string;
  readonly title: string;
  readonly identificationStrategy: string;
  readonly clearsCausalGate: boolean;
  readonly sampleUniverse: string;
  readonly limitations: readonly string[];
  readonly rivalContextNote?: string;
  readonly sourceUrl: string;
};

export type EvidenceExhibitCitation = DataSourceRef & {
  readonly id: string;
  readonly citationKind: 'primary_public_record' | 'scholarly_doi';
};

export type EvidenceExhibitEnvelope<TPayload> = {
  readonly schemaVersion: 'evidence.exhibit.v5';
  readonly exhibitId: string;
  readonly slug: string;
  readonly themeId: string;
  readonly title: string;
  readonly subtitle: string;
  readonly framingNote: string;
  readonly contentHash: string;
  readonly coverageCells: readonly {
    readonly id: string;
    readonly status: EvidenceCoverageCellStatus;
    readonly note?: string;
  }[];
  readonly studies: readonly EvidenceExhibitStudy[];
  readonly citations: readonly EvidenceExhibitCitation[];
  readonly payload: TPayload;
};

export type GreatMigrationRegionalPoint = {
  readonly decade: number;
  readonly totalBlackPopulation: number;
  readonly southPct: number;
  readonly northeastPct: number;
  readonly midwestPct: number;
  readonly westPct: number;
  readonly seamNote?: string;
};

export type GreatMigrationExhibitPayload = {
  readonly regionalShares: readonly GreatMigrationRegionalPoint[];
  readonly confederateStockParadox: {
    readonly grewCount1910To1960: number;
    readonly totalConfederateStates: number;
    readonly explanation: string;
  };
  readonly stateTrajectories: readonly {
    readonly stateName: string;
    readonly role: 'receiving' | 'sending';
    readonly black1910: number;
    readonly black1970: number;
    readonly black2020: number;
    readonly shareOfState1910Pct: number;
    readonly shareOfState1970Pct: number;
  }[];
  readonly regimeSeams: readonly {
    readonly id: string;
    readonly spanLabel: string;
    readonly status: string;
    readonly detail: string;
  }[];
};

export type CocaineStatutoryCliff = {
  readonly weightGrams: number;
  readonly crackFloor1986Years: number;
  readonly powderFloor1986Years: number;
  readonly crackFloor2010Years: number;
  readonly powderFloor2010Years: number;
};

export type CocaineSentencingExhibitPayload = {
  readonly statutoryCliffs: readonly CocaineStatutoryCliff[];
  readonly custodyHeadcountShares: readonly {
    readonly year: number;
    readonly federalTotal: number;
    readonly stateTotal: number;
    readonly federalSharePct: number;
    readonly stateSharePct: number;
    readonly federalBlack: number;
    readonly stateBlack: number;
    readonly federalShareOfBlackPrisonersPct: number;
    readonly stateShareOfBlackPrisonersPct: number;
    readonly sourceTable: string;
  }[];
  readonly usscQuickFacts: readonly {
    readonly fiscalYear: number;
    readonly crackAverageSentenceMonths: number;
    readonly powderAverageSentenceMonths: number | null;
    readonly crackBlackDefendantSharePct: number | null;
  }[];
  readonly jurisdictionComparators: readonly {
    readonly id: string;
    readonly jurisdictionLabel: string;
    readonly authorityLevel: 'federal' | 'state';
    readonly ruleSummary: string;
    readonly ratioOrCaveatBadge: string;
    readonly citation: string;
  }[];
};

export type RelationalEvidenceExhibitsModel = {
  readonly greatMigration: EvidenceExhibitEnvelope<GreatMigrationExhibitPayload>;
  readonly cocaineSentencing: EvidenceExhibitEnvelope<CocaineSentencingExhibitPayload>;
};

/** What the Data screen shows: generated domain figures & v5 relational exhibits. */
export type DataPageModel = {
  readonly indicators: DataIndicatorBundle;
  readonly census: DataCensusTimeline;
  readonly exhibits: RelationalEvidenceExhibitsModel;
};
