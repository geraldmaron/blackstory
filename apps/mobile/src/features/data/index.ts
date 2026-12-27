/**
 * Data feature barrel: mobile `/data` surface powered by PocketDataScreen and verified snapshots.
 */
export { PocketDataScreen } from './PocketDataScreen';
export { getDataPageModel, DATA_INDICATOR_FIXTURE_BUNDLE } from './indicator-snapshot';
export { formatDataValue, formatCount } from './format';
export type {
  DataPageModel,
  DataIndicatorBundle,
  DataRacePairSeries,
  DataGroupedBarSeries,
  DataSourceRef,
  DataValueUnit,
} from './types';
