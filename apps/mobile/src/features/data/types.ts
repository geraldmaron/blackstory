/**
 * Mobile-local types for the Data screen — mirror web `/data` (DataSections) contracts
 * without importing `@repo/domain` (`docs/decisions-carryover.md`, "ADR-021's two invariants":
 * the client/server boundary — mobile imports only client-safe subpaths of that package, and
 * nothing lints it).
 */

export type DataValueUnit = 'usd' | 'percent' | 'per_100k' | 'months' | 'years' | 'per_1k';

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

/** Period × series values for homeownership and USSC sentences. */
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
  readonly wealthComparison: DataRacePairSeries;
  readonly imprisonmentComparison: DataRacePairSeries;
  readonly nationalHomeownership: DataGroupedBarSeries;
  readonly federalDrugSentences: DataGroupedBarSeries;
  readonly lifeExpectancy: DataGroupedBarSeries;
  readonly infantMortality: DataGroupedBarSeries;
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

/** What the Data screen shows: bundled figures, no live API on mobile yet. */
export type DataPageModel = {
  readonly indicators: DataIndicatorBundle;
  readonly census: DataCensusTimeline;
};
