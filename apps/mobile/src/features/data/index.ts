/**
 * Data feature barrel — mobile `/data` surface mirroring web DataSections.
 */
export { DataScreen } from './DataScreen';
export { getDataPageModel, DATA_INDICATOR_FIXTURE_BUNDLE } from './indicator-snapshot';
export { formatDataValue, formatCount } from './format';
export { ProportionBar } from './ProportionBar';
export { SparklineStrip } from './SparklineStrip';
export { CensusShareFigure } from './CensusShareFigure';
export { RegistrationPairsFigure } from './RegistrationPairsFigure';
export type {
  DataPageModel,
  DataIndicatorBundle,
  DataRacePairSeries,
  DataGroupedBarSeries,
  DataSourceRef,
  DataValueUnit,
} from './types';
