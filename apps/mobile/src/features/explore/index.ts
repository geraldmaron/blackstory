/**
 * The Explore feature barrel: PocketExploreScreen plus the shared map-source, filtering,
 * clustering, and feature-shaping utilities reused by Explore, Handbook, and Search.
 */
export { PocketExploreScreen, type PocketExploreScreenProps } from './PocketExploreScreen';
export {
  formatExploreCountLabel,
  EXPLORE_SCOPE_NEARBY,
  EXPLORE_SCOPE_ALL_PINNED,
  type ExploreCountLabel,
  type ExploreCountLabelInput,
} from './explore-count-label';
export {
  shouldShowSparseViewportCoach,
  SPARSE_VIEWPORT_COACH_COPY,
  type SparseViewportCoachInput,
} from './sparse-viewport-coach';
export { exploreStoryMeta, type ExploreStoryMeta } from './explore-story-meta';
export {
  activeFilterChips,
  activeFilterCount,
  clearFilterKey,
  type ActiveFilterChip,
} from './active-filter-chips';
export {
  featureMetaLine,
  featureKindSlug,
  featureAtAGlanceFacts,
  type AtAGlanceFact,
  type PreviewMetaFeature,
} from './explore-meta';
export { exploreRecordFacts } from './explore-preview-facts';
export { useReduceMotion } from './useReduceMotion';
export {
  useExploreMapSource,
  type ExploreMapSourceState,
  type UseExploreMapSourceOptions,
} from './useExploreMapSource';
export {
  fetchMapSource,
  mapSourceV1ToFeatureCollection,
  MAP_PATH,
  type MapSourceDeps,
  type MapSourceFetchResult,
} from './map-source-client';
export {
  exploreReducer,
  initialExploreState,
  visibleFeatures,
  type ExploreState,
  type ExploreAction,
  type CameraCommand,
} from './explore-controller';
export { applyFilters, matchesFilters, countMatches } from './explore-filter';
export {
  clusterFeatures,
  resolveCluster,
  cellSizeDegrees,
  assertClusterPrecisionSafe,
  CLUSTER_ZOOM_STEP,
  type Cluster,
  type SinglePoint,
  type ClusterNode,
  type ClusterResolution,
} from './clustering';
export {
  toExploreFeature,
  toExploreFeatures,
  toMapFeatureCollection,
  sanitizeLabel,
  featureSubtitle,
  MAX_LABEL_LENGTH,
  type ExploreFeature,
  type ExploreFeatureProperties,
} from './explore-feature';
export { parseRestoredSelection, reconcileSelection, type RestoredSelection } from './selection';
