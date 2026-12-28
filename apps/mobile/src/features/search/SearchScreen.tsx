/**
 * The archive as a findable list: the List view of the Archive tab.
 * The legacy `/search` and `/history` routes redirect here, carrying `q`, `kind` and `era`.
 * Ledger Line: dense masthead, search + spatial bar + unified 7-facet filters + results on
 * canvas with hairline section labels.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ConfidenceTier } from '@repo/public-contracts/evidence';

import { ApiStatusBanner } from '@/ui/ApiStatusBanner';
import { Button } from '@/ui/Button';
import { Divider } from '@/ui/Divider';
import { EmptyState } from '@/ui/EmptyState';
import { ErrorState } from '@/ui/ErrorState';
import { LedgerSectionLabel } from '@/ui/LedgerSectionLabel';
import { ListRow } from '@/ui/ListRow';
import { NavIcon, navIconForEntityKind, type NavIconName } from '@/ui/NavIcon';
import { Notice } from '@/ui/Notice';
import { ScreenCanvas } from '@/ui/ScreenCanvas';
import { Text } from '@/ui/Text';
import {
  CHROME_MAX_FONT_SCALE,
  linesForFontScale,
  MIN_TOUCH_TARGET,
  radius,
  space,
  useAnnounceOnChange,
  useScreenScrollInsets,
  useThemeColors,
  Chip,
  SearchField,
} from '@/ui';
import { FEATURED_EXHIBITS } from '@/features/exhibits';
import {
  activeFilterChips,
  activeFilterCount,
  clearFilterKey,
} from '@/features/explore/active-filter-chips';
import { toExploreFeatures, type ExploreFeature } from '@/features/explore/explore-feature';
import { applyFilters, buildExploreFacetOptions } from '@/features/explore/explore-filter';
import type { MapFeatureCollection } from '@/features/map/demoMapSource';
import {
  triggerLightImpact,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from '@/lib/haptics';
import {
  filterStateToRouteParams,
  parseEntityId,
  type ConfidenceTierFilter,
  type FilterState,
  type FilterStatusValue,
  type KindFilterValue,
  type MapSemanticToneFilter,
} from '@/lib/route-params';
import {
  SpatialBar,
  formatDistanceAccessibility,
  locateNearMe,
  partitionFeaturesByAnchor,
  placeHeadingName,
  radiusMilesFor,
  useSpatialState,
} from '@/lib/spatial';
import { markPerf } from '@/lib/perf-marks';
import { BrowseCategoryList, showCategoryOnMap } from './BrowseCategoryList';
import { useSearch } from './useSearch';
import { MAX_RAW_INPUT_LENGTH, MIN_QUERY_LENGTH } from './query-normalization';
import {
  SearchResultCard,
  toSearchResultCardProps,
  type SearchResultCardProps,
} from './SearchResultCard';
import { BROWSE_CATEGORIES, labelForEntityKind } from './browse-categories';
import type { SearchResultV1 } from './search-contracts';
import type { SearchRuntime } from './search-runtime';

const ACTION_PILL_HEIGHT = 34;
const KIND_PILL_HEIGHT = 32;
const HEADER_MAP_PILL_HEIGHT = 30;
const ACTION_PILL_HIT_SLOP_Y = Math.ceil((MIN_TOUCH_TARGET - ACTION_PILL_HEIGHT) / 2);
const KIND_PILL_HIT_SLOP_Y = Math.ceil((MIN_TOUCH_TARGET - KIND_PILL_HEIGHT) / 2);
const HEADER_MAP_PILL_HIT_SLOP_Y = Math.ceil((MIN_TOUCH_TARGET - HEADER_MAP_PILL_HEIGHT) / 2);
const ACTION_PILL_HIT_SLOP = {
  top: ACTION_PILL_HIT_SLOP_Y,
  bottom: ACTION_PILL_HIT_SLOP_Y,
  left: 2,
  right: 2,
} as const;
const KIND_PILL_HIT_SLOP = {
  top: KIND_PILL_HIT_SLOP_Y,
  bottom: KIND_PILL_HIT_SLOP_Y,
  left: 2,
  right: 2,
} as const;
const HEADER_MAP_PILL_HIT_SLOP = {
  top: HEADER_MAP_PILL_HIT_SLOP_Y,
  bottom: HEADER_MAP_PILL_HIT_SLOP_Y,
  left: space['1'],
  right: space['1'],
} as const;

/** Curated decade buckets for quick era filtering in List view (mirrors Explore quick decades). */
const ERA_QUICK_OPTIONS = [
  '1860s',
  '1910s',
  '1950s',
  '1960s',
  '1970s',
  '1980s',
  '1990s',
  '2000s',
] as const;

type ArchiveSortKey = 'nearest' | 'relevance' | 'alpha' | 'earliest' | 'latest';

type ArchiveSortOption = {
  readonly id: ArchiveSortKey;
  readonly label: string;
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly activeIcon: keyof typeof Ionicons.glyphMap;
  readonly accessibilityHint: string;
};

const ARCHIVE_SORT_OPTIONS: readonly ArchiveSortOption[] = [
  {
    id: 'nearest',
    label: 'Nearest',
    icon: 'navigate-outline',
    activeIcon: 'navigate',
    accessibilityHint: 'Sorts sited records closest to your chosen place first',
  },
  {
    id: 'relevance',
    label: 'Relevance',
    icon: 'search-outline',
    activeIcon: 'search',
    accessibilityHint: 'Sorts results by search relevance',
  },
  {
    id: 'alpha',
    label: 'A to Z',
    icon: 'swap-vertical-outline',
    activeIcon: 'swap-vertical',
    accessibilityHint: 'Sorts archive records alphabetically from A to Z',
  },
  {
    id: 'earliest',
    label: 'Earliest',
    icon: 'arrow-up-outline',
    activeIcon: 'arrow-up',
    accessibilityHint: 'Sorts archive records from earliest decade to latest',
  },
  {
    id: 'latest',
    label: 'Latest',
    icon: 'arrow-down-outline',
    activeIcon: 'arrow-down',
    accessibilityHint: 'Sorts archive records from latest decade to earliest',
  },
];

type QuickKindOption = {
  readonly kind: string | undefined;
  readonly label: string;
  readonly iconName: NavIconName;
};

const QUICK_KIND_OPTIONS: readonly QuickKindOption[] = [
  { kind: undefined, label: 'All', iconName: 'records' },
  { kind: 'place', label: 'Places', iconName: 'place' },
  { kind: 'person', label: 'People', iconName: 'person' },
  { kind: 'school', label: 'Schools', iconName: 'school' },
  { kind: 'event', label: 'Events', iconName: 'event' },
  { kind: 'law', label: 'Laws', iconName: 'law' },
  { kind: 'invention', label: 'Inventions', iconName: 'invention' },
  { kind: 'institution', label: 'Institutions', iconName: 'institution' },
];

const EVIDENCE_GRADE_OPTIONS: readonly {
  readonly value: ConfidenceTierFilter;
  readonly label: string;
}[] = [
  { value: 'high', label: 'Strong' },
  { value: 'medium', label: 'Supported' },
  { value: 'low', label: 'Partial' },
];

type ExtendedFilterState = Pick<FilterState, 'state' | 'status' | 'confidence' | 'theme' | 'tone'>;

function pickExtendedFilters(filters: FilterState): ExtendedFilterState {
  return {
    ...(filters.state !== undefined ? { state: filters.state } : {}),
    ...(filters.status !== undefined ? { status: filters.status } : {}),
    ...(filters.confidence !== undefined ? { confidence: filters.confidence } : {}),
    ...(filters.theme !== undefined ? { theme: filters.theme } : {}),
    ...(filters.tone !== undefined ? { tone: filters.tone } : {}),
  };
}

function extractEraYears(eraBuckets?: readonly string[]): readonly number[] {
  if (!eraBuckets || eraBuckets.length === 0) return [];
  const years: number[] = [];
  for (const bucket of eraBuckets) {
    const regex = /(?:^|[^0-9])(1[0-9]{3}|20[0-9]{2})(?![0-9])/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(bucket)) !== null) {
      const year = Number(match[1]);
      if (Number.isFinite(year)) years.push(year);
    }
  }
  return years;
}

function earliestEraYear(eraBuckets?: readonly string[]): number | null {
  const years = extractEraYears(eraBuckets);
  return years.length > 0 ? Math.min(...years) : null;
}

function latestEraYear(eraBuckets?: readonly string[]): number | null {
  const years = extractEraYears(eraBuckets);
  return years.length > 0 ? Math.max(...years) : null;
}

function sortResultCards(
  cards: readonly SearchResultCardProps[],
  sort: ArchiveSortKey | null,
): readonly SearchResultCardProps[] {
  if (!sort || sort === 'relevance' || sort === 'nearest') return cards;
  const copy = cards.slice();
  if (sort === 'alpha') {
    return copy.sort(
      (a, b) => a.displayName.localeCompare(b.displayName) || a.id.localeCompare(b.id),
    );
  }
  if (sort === 'earliest') {
    return copy.sort((a, b) => {
      const ya = earliestEraYear(a.eraBuckets);
      const yb = earliestEraYear(b.eraBuckets);
      if (ya !== null && yb !== null && ya !== yb) return ya - yb;
      if (ya !== null && yb === null) return -1;
      if (ya === null && yb !== null) return 1;
      return a.displayName.localeCompare(b.displayName) || a.id.localeCompare(b.id);
    });
  }
  return copy.sort((a, b) => {
    const ya = latestEraYear(a.eraBuckets);
    const yb = latestEraYear(b.eraBuckets);
    if (ya !== null && yb !== null && ya !== yb) return yb - ya;
    if (ya !== null && yb === null) return -1;
    if (ya === null && yb !== null) return 1;
    return a.displayName.localeCompare(b.displayName) || a.id.localeCompare(b.id);
  });
}

function stripOptionCount(label: string): string {
  return label.replace(/\s\(\d+\)$/, '');
}

type ArchiveLens =
  | {
      readonly id: string;
      readonly label: string;
      readonly iconName: NavIconName;
      readonly href: '/law' | '/books' | '/presidents';
      readonly accessibilityHint: string;
    }
  | {
      readonly id: string;
      readonly label: string;
      readonly iconName: NavIconName;
      readonly filterKind: string;
      readonly accessibilityHint: string;
    };

/** Collection lenses matching the web Archive header so readers can jump straight in on mobile. */
const ARCHIVE_LENSES: readonly ArchiveLens[] = [
  {
    id: 'law',
    label: 'Law',
    iconName: 'law',
    href: '/law',
    accessibilityHint: 'Opens the Law collection',
  },
  {
    id: 'books',
    label: 'Banned books',
    iconName: 'books',
    href: '/books',
    accessibilityHint: 'Opens the Banned books collection',
  },
  {
    id: 'presidents',
    label: 'Presidents',
    iconName: 'institution',
    href: '/presidents',
    accessibilityHint: 'Opens the Presidents collection',
  },
  {
    id: 'inventions',
    label: 'Inventions',
    iconName: 'invention',
    filterKind: 'invention',
    accessibilityHint: 'Filters the archive list to inventions',
  },
];

/** The Archive tab's List view. The tab draws the title and the top safe area. */
export interface SearchScreenProps {
  readonly initialQuery?: string;
  readonly initialKind?: string;
  /** Decade-bucket label (e.g. `1950s`) carried by a `/history` or `/records` deep link. */
  readonly initialEra?: string;
  /** Full 7-facet Archive filter model shared with Map view. */
  readonly filters?: FilterState;
  /** Updates the shared Archive filter state (route params). */
  readonly onFiltersChange?: (filters: FilterState) => void;
  /** Already-loaded geo-anchored catalog for unified client-side facet + spatial filtering. */
  readonly catalogSource?: MapFeatureCollection;
  readonly runtime?: SearchRuntime;
  /** Live map feature count for the active release (geo-anchored records). */
  readonly pinnedRecordCount?: number;
  readonly archiveScopeLabel?: string;
  /** Switches the Archive tab back to Map view with active filters and spatial anchor intact. */
  readonly onShowFilteredMap?: () => void;
}

const VALID_CONFIDENCE_TIERS: ReadonlySet<string> = new Set(['high', 'medium', 'low', 'unrated']);

function toConfidenceTier(raw: string | undefined): ConfidenceTier | undefined {
  if (!raw) return undefined;
  return VALID_CONFIDENCE_TIERS.has(raw) ? (raw as ConfidenceTier) : undefined;
}

function hasExtendedCatalogFilters(filters: FilterState): boolean {
  return Boolean(
    filters.state || filters.status || filters.confidence || filters.theme || filters.tone,
  );
}

function matchesTextQuery(feature: ExploreFeature, rawQuery: string): boolean {
  const needle = rawQuery.trim().toLowerCase();
  if (needle.length < MIN_QUERY_LENGTH) return true;
  if (feature.label.toLowerCase().includes(needle)) return true;
  if (feature.kind.toLowerCase().includes(needle)) return true;
  const story = feature.properties.oneLineStory?.toLowerCase();
  if (story && story.includes(needle)) return true;
  const stateName = feature.properties.stateName?.toLowerCase();
  if (stateName && stateName.includes(needle)) return true;
  const stateCode = feature.properties.statePostalCode?.toLowerCase();
  if (stateCode && stateCode === needle) return true;
  const topics = feature.properties.topicTags ?? feature.properties.topicIds ?? [];
  return topics.some((topic) => topic.toLowerCase().includes(needle));
}

function exploreFeatureToCardProps(
  feature: ExploreFeature,
  options: {
    readonly distanceLabel?: string;
    readonly distanceA11y?: string;
    readonly onPress: (id: string) => void;
    readonly onShowOnMap: (id: string, kind: string) => void;
  },
): SearchResultCardProps {
  const placeExplanation = feature.properties.stateName
    ? `Documented in ${feature.properties.stateName}`
    : 'Documented archive record';
  const confidenceTier = toConfidenceTier(feature.properties.confidenceTier);
  return {
    id: feature.entityId,
    kind: feature.kind,
    displayName: feature.label,
    summary: feature.properties.oneLineStory,
    explanation: placeExplanation,
    status: feature.properties.status,
    eraBuckets: feature.properties.eraBuckets,
    ...(confidenceTier !== undefined ? { confidenceTier } : {}),
    ...(options.distanceLabel ? { distanceLabel: options.distanceLabel } : {}),
    ...(options.distanceA11y ? { distanceA11y: options.distanceA11y } : {}),
    onPress: options.onPress,
    onShowOnMap: options.onShowOnMap,
  };
}

/** One address key for every direction of the param sync, so an echo compares equal to itself. */
function paramsKey(
  query: string | undefined,
  kind: string | undefined,
  era: string | undefined,
): string {
  if (!query && !kind && !era) return '';
  return `${query ?? ''}\u0000${kind ?? ''}\u0000${era ?? ''}`;
}

function handlePressResult(id: string) {
  const safeId = parseEntityId(id);
  if (!safeId) return;
  router.push(`/entity/${safeId}`);
}

function handleShowOnMap(id: string, kind: string) {
  const safeId = parseEntityId(id);
  if (!safeId) return;
  router.push({
    pathname: '/archive',
    params: {
      view: 'map',
      selected: safeId,
      ...(kind.trim().length > 0 ? { kind } : {}),
    },
  });
}

function formatRelativeTime(fetchedAt: number, now: number): string {
  const diffMs = Math.max(0, now - fetchedAt);
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

export function SearchScreen({
  initialQuery,
  initialKind,
  initialEra,
  filters: routeFilters = {},
  onFiltersChange,
  catalogSource,
  runtime,
  pinnedRecordCount,
  archiveScopeLabel = 'Active release',
  onShowFilteredMap,
}: SearchScreenProps) {
  const insets = useScreenScrollInsets();
  const theme = useThemeColors();
  const { fontScale } = useWindowDimensions();
  const chipLines = linesForFontScale(1, fontScale);
  const spatial = useSpatialState();
  const [spatialBarRequested, setSpatialBarRequested] = useState(false);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [selectedSort, setSelectedSort] = useState<ArchiveSortKey | null>(null);
  const {
    draft,
    setDraft,
    filterKind,
    setFilterKind,
    filterEra,
    setFilterEra,
    state,
    loadMore,
    retry,
    recentSearches,
    selectRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
  } = useSearch({ initialQuery, initialKind, initialEra, runtime });

  const routeExtendedKey = `${routeFilters.state ?? ''}|${routeFilters.status ?? ''}|${routeFilters.confidence ?? ''}|${routeFilters.theme ?? ''}|${routeFilters.tone ?? ''}`;
  const [localExtendedFilters, setLocalExtendedFilters] = useState<ExtendedFilterState>(() =>
    pickExtendedFilters(routeFilters),
  );
  const lastRouteExtendedKeyRef = useRef(routeExtendedKey);
  useEffect(() => {
    if (routeExtendedKey === lastRouteExtendedKeyRef.current) return;
    lastRouteExtendedKeyRef.current = routeExtendedKey;
    setLocalExtendedFilters(pickExtendedFilters(routeFilters));
  }, [routeExtendedKey, routeFilters]);

  const catalogFeatures = useMemo<readonly ExploreFeature[]>(
    () => (catalogSource ? toExploreFeatures(catalogSource) : []),
    [catalogSource],
  );
  const catalogFacetOptions = useMemo(
    () => buildExploreFacetOptions(catalogFeatures),
    [catalogFeatures],
  );

  // Merge all 7 Archive filters so List and Map read and write one unified model.
  const unifiedFilters = useMemo<FilterState>(() => {
    const merged: FilterState = {
      ...localExtendedFilters,
      ...(filterKind ? { kind: filterKind as KindFilterValue } : {}),
      ...(filterEra ? { era: filterEra } : {}),
    };
    return merged;
  }, [filterEra, filterKind, localExtendedFilters]);

  const draftLength = draft.trim().length;
  const hasQuery = draftLength >= MIN_QUERY_LENGTH;
  const extendedFiltersActive = hasExtendedCatalogFilters(unifiedFilters);
  const spatialActive = spatial.anchor !== null;

  // Auto-select Nearest whenever a spatial anchor turns on, and release it when cleared.
  const prevSpatialActiveRef = useRef(spatialActive);
  useEffect(() => {
    const wasActive = prevSpatialActiveRef.current;
    prevSpatialActiveRef.current = spatialActive;
    if (spatialActive && !wasActive) {
      setSelectedSort('nearest');
    } else if (!spatialActive && wasActive && selectedSort === 'nearest') {
      setSelectedSort(null);
    }
  }, [spatialActive, selectedSort]);

  const useUnifiedCatalogMode =
    Boolean(catalogSource) && (extendedFiltersActive || spatialActive || !hasQuery);

  const effectiveSort: ArchiveSortKey | null = useMemo(() => {
    if (selectedSort !== null) {
      if (selectedSort === 'nearest' && !spatialActive) {
        return hasQuery ? 'relevance' : 'alpha';
      }
      if (selectedSort === 'relevance' && !hasQuery) {
        return spatialActive ? 'nearest' : 'alpha';
      }
      return selectedSort;
    }
    if (spatialActive) return 'nearest';
    if (hasQuery) return 'relevance';
    if (useUnifiedCatalogMode || state.kind === 'results') return 'alpha';
    return null;
  }, [hasQuery, selectedSort, spatialActive, state.kind, useUnifiedCatalogMode]);

  const visibleSortOptions = useMemo(
    () =>
      ARCHIVE_SORT_OPTIONS.filter((option) => {
        if (option.id === 'nearest') return spatialActive;
        if (option.id === 'relevance') return hasQuery;
        return true;
      }),
    [hasQuery, spatialActive],
  );

  const activeUnifiedChips = useMemo(
    () => activeFilterChips(unifiedFilters, catalogFacetOptions),
    [catalogFacetOptions, unifiedFilters],
  );
  const filterCount = activeFilterCount(unifiedFilters);

  const handleSelectSort = (nextSort: ArchiveSortKey) => {
    triggerSelectionHaptic();
    setSelectedSort(nextSort);
  };

  const handleKindChange = (nextKind: string | undefined) => {
    triggerSelectionHaptic();
    setFilterKind(nextKind);
    if (onFiltersChange) {
      const next = { ...unifiedFilters };
      if (nextKind) {
        onFiltersChange({ ...next, kind: nextKind as KindFilterValue });
      } else {
        const { kind: _k, ...rest } = next;
        onFiltersChange(rest);
      }
    }
  };

  const handleEraChange = (nextEra: string | undefined) => {
    triggerSelectionHaptic();
    setFilterEra(nextEra);
    if (onFiltersChange) {
      const next = { ...unifiedFilters };
      if (nextEra) {
        onFiltersChange({ ...next, era: nextEra });
      } else {
        const { era: _e, ...rest } = next;
        onFiltersChange(rest);
      }
    }
  };

  const updateExtendedFilter = <K extends keyof ExtendedFilterState>(
    key: K,
    value: ExtendedFilterState[K] | undefined,
  ) => {
    triggerSelectionHaptic();
    setLocalExtendedFilters((prev) => {
      const next = { ...prev };
      if (value === undefined) {
        delete (next as Record<string, unknown>)[key];
      } else {
        (next as Record<string, unknown>)[key] = value;
      }
      return next;
    });
    const stripped = clearFilterKey(unifiedFilters, key);
    const mergedNext: FilterState = value === undefined ? stripped : { ...stripped, [key]: value };
    if (onFiltersChange) {
      onFiltersChange(mergedNext);
    } else {
      router.setParams(filterStateToRouteParams(mergedNext));
    }
  };

  const handleRemoveFacetChip = (key: keyof FilterState) => {
    if (key === 'kind') {
      handleKindChange(undefined);
      return;
    }
    if (key === 'era') {
      handleEraChange(undefined);
      return;
    }
    updateExtendedFilter(key, undefined);
  };

  const handleClearAllFilters = () => {
    triggerSelectionHaptic();
    setFilterKind(undefined);
    setFilterEra(undefined);
    setLocalExtendedFilters({});
    if (onFiltersChange) {
      onFiltersChange({});
    } else {
      router.setParams(filterStateToRouteParams({}));
    }
  };

  const handleLocateNearMe = () => {
    triggerLightImpact();
    setSpatialBarRequested(true);
    void locateNearMe().then((outcome) => {
      if (outcome.kind === 'ok') {
        triggerSuccessHaptic();
      } else {
        triggerWarningHaptic();
      }
    });
  };

  const spatialBarVisible =
    spatialBarRequested ||
    spatial.anchor !== null ||
    spatial.status === 'locating' ||
    spatial.status === 'geocoding' ||
    spatial.errorMessage !== null;

  // Client-side unified catalog filtering (all 7 facets + optional text + spatial partition).
  const unifiedCatalogResults = useMemo(() => {
    if (!useUnifiedCatalogMode) return null;
    const filtered = applyFilters(catalogFeatures, unifiedFilters).filter((feature) =>
      matchesTextQuery(feature, draft),
    );
    const handlers = {
      onPress: handlePressResult,
      onShowOnMap: handleShowOnMap,
    };

    if (spatial.anchor) {
      const partition = partitionFeaturesByAnchor(filtered, spatial.anchor, spatial.radiusId);
      const rawSitedCards = partition.nearbySited.map((match) =>
        exploreFeatureToCardProps(match.feature, {
          distanceLabel: match.distanceLabel,
          distanceA11y: formatDistanceAccessibility(match.distanceMiles),
          ...handlers,
        }),
      );
      const rawAlsoCards = partition.alsoInPlace.map((feature) =>
        exploreFeatureToCardProps(feature, handlers),
      );
      const sitedCards = sortResultCards(rawSitedCards, effectiveSort);
      const alsoCards = sortResultCards(rawAlsoCards, effectiveSort);
      return {
        cards: [...sitedCards, ...alsoCards],
        sitedCount: sitedCards.length,
        alsoCount: alsoCards.length,
        alsoStartIndex: alsoCards.length > 0 ? sitedCards.length : undefined,
        alsoHeading:
          alsoCards.length > 0
            ? `Also on the record in ${placeHeadingName(spatial.anchor)}`
            : undefined,
      };
    }

    const rawCards = filtered.map((feature) => exploreFeatureToCardProps(feature, handlers));
    const cards = sortResultCards(rawCards, effectiveSort);
    return {
      cards,
      sitedCount: cards.length,
      alsoCount: 0,
      alsoStartIndex: undefined,
      alsoHeading: undefined,
    };
  }, [
    catalogFeatures,
    draft,
    effectiveSort,
    spatial.anchor,
    spatial.radiusId,
    unifiedFilters,
    useUnifiedCatalogMode,
  ]);

  // Reflect the SETTLED query/filter back into the route params so the deep link stays shareable
  // — but only when they actually change. The controller cycles loading→results→loading per
  // keystroke burst; writing the same params on every one of those transitions is wasted work.
  const settledQuery = 'query' in state ? state.query : undefined;
  const settledKind = 'filterKind' in state ? state.filterKind : undefined;
  const settledEra = 'filterEra' in state ? state.filterEra : undefined;
  const lastParamsRef = useRef<string | null>(null);
  useEffect(() => {
    if (state.kind === 'browse') {
      if (lastParamsRef.current && lastParamsRef.current.length > 0) {
        lastParamsRef.current = '';
        router.setParams({ q: '', kind: '', era: '' });
      }
      return;
    }
    const key = paramsKey(settledQuery, settledKind, settledEra);
    if (lastParamsRef.current === key) return;
    lastParamsRef.current = key;
    router.setParams({
      q: settledQuery ?? '',
      kind: settledKind ?? '',
      era: settledEra ?? '',
    });
  }, [state.kind, settledQuery, settledKind, settledEra]);

  // The reverse direction. `initialQuery` / `initialKind` / `initialEra` seed state at mount only,
  // and a deep link can land on a Records tab that is already mounted — which is exactly what the
  // `/search` and `/history` redirects do. Without this the link arrives, the tab shows, and the
  // reader's query is gone: the failure those redirects exist to prevent.
  //
  // Two changes must NOT re-seed. The echo written just above is this screen's own address
  // update, and adopting it would revert a reader who has kept typing since the query settled;
  // `lastParamsRef` identifies it. An absent param is a plain tab press, and clearing the field
  // on one would lose work the reader can see.
  const incomingParamsKey = paramsKey(initialQuery, initialKind, initialEra);
  const lastIncomingParamsRef = useRef(incomingParamsKey);
  useEffect(() => {
    if (incomingParamsKey.length === 0) return;
    if (incomingParamsKey === lastIncomingParamsRef.current) return;
    lastIncomingParamsRef.current = incomingParamsKey;
    if (incomingParamsKey === lastParamsRef.current) return;
    setDraft(initialQuery ?? '');
    setFilterKind(initialKind);
    setFilterEra(initialEra);
  }, [
    incomingParamsKey,
    initialQuery,
    initialKind,
    initialEra,
    setDraft,
    setFilterKind,
    setFilterEra,
  ]);

  const [now] = useState(() => Date.now());
  const [pullRefreshOrigin, setPullRefreshOrigin] = useState<typeof state | null>(null);

  const cardData = useMemo<readonly SearchResultCardProps[]>(() => {
    if (state.kind !== 'results') return [];
    const mapped = state.results.map((r: SearchResultV1) =>
      toSearchResultCardProps(r, {
        onPress: handlePressResult,
        onShowOnMap: handleShowOnMap,
      }),
    );
    return sortResultCards(mapped, effectiveSort);
  }, [effectiveSort, state]);

  const showUnifiedResults =
    useUnifiedCatalogMode &&
    unifiedCatalogResults !== null &&
    unifiedCatalogResults.cards.length > 0;
  const showUnifiedEmpty =
    useUnifiedCatalogMode &&
    unifiedCatalogResults !== null &&
    unifiedCatalogResults.cards.length === 0;
  const showResults = !useUnifiedCatalogMode && state.kind === 'results';
  useEffect(() => {
    if (showResults || showUnifiedResults) markPerf('search_results_shown');
  }, [showResults, showUnifiedResults]);
  const showLoading = !useUnifiedCatalogMode && state.kind === 'loading';
  const showEmpty = !useUnifiedCatalogMode && state.kind === 'empty';
  const showError = !useUnifiedCatalogMode && state.kind === 'error';
  const showOfflineEmpty = !useUnifiedCatalogMode && state.kind === 'offline-empty';
  const showBrowse = !useUnifiedCatalogMode && state.kind === 'browse';
  const renderedCards = useUnifiedCatalogMode ? (unifiedCatalogResults?.cards ?? []) : cardData;
  const canRefresh =
    !useUnifiedCatalogMode && (showResults || showError || showEmpty || showOfflineEmpty);
  const pullRefreshing =
    !useUnifiedCatalogMode &&
    pullRefreshOrigin !== null &&
    (pullRefreshOrigin === state ||
      state.kind === 'loading' ||
      (state.kind === 'results' && state.loadingMore));

  function handleRefresh() {
    if (!canRefresh) return;
    if (state.kind !== 'results' || Boolean(state.loadMoreError)) {
      setPullRefreshOrigin(state);
    }
    retry();
  }

  // Speak the settled outcome only. `results` and `empty` are what the controller lands on after
  // its debounce; typing and loading pass null, so nothing is spoken per keystroke. The error
  // states announce themselves through `ErrorState`.
  const shownCount = renderedCards.length;
  const unifiedAnnouncement = useMemo(() => {
    if (!useUnifiedCatalogMode || !unifiedCatalogResults) return null;
    if (spatial.anchor) {
      const { sitedCount, alsoCount } = unifiedCatalogResults;
      if (sitedCount === 0 && alsoCount === 0) {
        return `No matching records near ${spatial.anchor.label}`;
      }
      const miles = radiusMilesFor(spatial.radiusId);
      const radiusPhrase =
        miles === null ? 'any distance' : `within ${miles} ${miles === 1 ? 'mile' : 'miles'}`;
      const sitedPart = `${sitedCount} nearby ${sitedCount === 1 ? 'site' : 'sites'} ${radiusPhrase}`;
      const alsoPart =
        alsoCount > 0
          ? `, plus ${alsoCount} also on the record in ${placeHeadingName(spatial.anchor)}`
          : '';
      return `Nearby ${spatial.anchor.label}: ${sitedPart}${alsoPart}`;
    }
    return shownCount === 0
      ? 'No matching records'
      : `${shownCount} ${shownCount === 1 ? 'record' : 'records'} shown`;
  }, [shownCount, spatial.anchor, spatial.radiusId, unifiedCatalogResults, useUnifiedCatalogMode]);

  useAnnounceOnChange(
    useUnifiedCatalogMode
      ? unifiedAnnouncement
      : state.kind === 'results'
        ? `${shownCount} ${shownCount === 1 ? 'record' : 'records'} shown${state.hasMore ? ', more available' : ''}`
        : showEmpty
          ? 'No matching records'
          : null,
  );

  const headerElement = (
    <View
      style={[styles.header, showResults || showUnifiedResults ? styles.headerWithResults : null]}
    >
      <ApiStatusBanner compact />

      <SearchField
        value={draft}
        onChangeText={(next) => {
          setPullRefreshOrigin(null);
          setDraft(next);
        }}
        placeholder="Search names, places, events..."
        accessibilityLabel="Search"
        maxLength={MAX_RAW_INPUT_LENGTH}
      />

      {/* Row 1: Unified Action Strip (Near me, Find a place, Filters, Sort) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.actionStripRow}
        keyboardShouldPersistTaps="handled"
        testID="search-sort-filter-bar"
      >
        {!spatialBarVisible ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Near me"
              accessibilityHint="Finds documented history near your current location on this device only"
              onPress={handleLocateNearMe}
              hitSlop={ACTION_PILL_HIT_SLOP}
              testID="search-near-me-button"
              style={({ pressed }) => [
                styles.actionPill,
                {
                  backgroundColor: pressed ? theme.surfacePressed : theme.surfaceRaised,
                  borderColor: theme.accent,
                },
              ]}
            >
              <Ionicons
                name="locate"
                size={14}
                color={theme.accent}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
              <Text
                variant="caption"
                colorRole="accent"
                maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                numberOfLines={chipLines}
                style={styles.actionPillActiveLabel}
              >
                Near me
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Find a place"
              accessibilityHint="Search nearby records by city, state, or ZIP code"
              onPress={() => {
                triggerSelectionHaptic();
                setSpatialBarRequested(true);
              }}
              hitSlop={ACTION_PILL_HIT_SLOP}
              testID="search-find-place-button"
              style={({ pressed }) => [
                styles.actionPill,
                {
                  backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                  borderColor: theme.borderControl,
                },
              ]}
            >
              <Ionicons
                name="location-outline"
                size={14}
                color={theme.inkMuted}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
              <Text
                variant="caption"
                colorRole="ink"
                maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                numberOfLines={chipLines}
                style={styles.actionPillLabel}
              >
                Find a place
              </Text>
            </Pressable>
          </>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={filterCount > 0 ? `Filters, ${filterCount} active` : 'Filters'}
          accessibilityHint="Shows or hides archive filter options"
          accessibilityState={{ expanded: filtersExpanded }}
          onPress={() => {
            triggerSelectionHaptic();
            setFiltersExpanded((open) => !open);
          }}
          hitSlop={ACTION_PILL_HIT_SLOP}
          testID="search-filters-toggle"
          style={({ pressed }) => [
            styles.actionPill,
            {
              backgroundColor:
                filtersExpanded || filterCount > 0
                  ? theme.ink
                  : pressed
                    ? theme.surfacePressed
                    : theme.surface,
              borderColor: filtersExpanded || filterCount > 0 ? theme.ink : theme.borderControl,
              opacity: (filtersExpanded || filterCount > 0) && pressed ? 0.85 : 1,
            },
          ]}
        >
          <Ionicons
            name={filtersExpanded ? 'options' : 'options-outline'}
            size={14}
            color={filtersExpanded || filterCount > 0 ? theme.inverseInk : theme.accent}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
          <Text
            variant="caption"
            colorRole={filtersExpanded || filterCount > 0 ? 'inverseInk' : 'ink'}
            maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
            numberOfLines={chipLines}
            style={
              filtersExpanded || filterCount > 0
                ? styles.actionPillActiveLabel
                : styles.actionPillLabel
            }
          >
            Filters
          </Text>
          {filterCount > 0 ? (
            <View
              style={[styles.filterCountBadge, { backgroundColor: theme.accent }]}
              testID="search-filters-badge"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Text
                variant="meta"
                colorRole="inverseInk"
                maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                style={styles.filterCountBadgeText}
              >
                {filterCount}
              </Text>
            </View>
          ) : null}
          <Ionicons
            name={filtersExpanded ? 'chevron-up' : 'chevron-down'}
            size={12}
            color={filtersExpanded || filterCount > 0 ? theme.inverseInk : theme.inkMuted}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        </Pressable>

        <View
          style={[styles.toolbarDivider, { backgroundColor: theme.border }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />

        <View
          style={styles.sortGroup}
          accessibilityRole="radiogroup"
          accessibilityLabel="Sort archive"
        >
          {visibleSortOptions.map((option) => {
            const isSelected = effectiveSort === option.id;
            return (
              <Pressable
                key={option.id}
                testID={`search-sort-${option.id}`}
                accessibilityRole="radio"
                accessibilityLabel={
                  isSelected ? `Sort by ${option.label}, selected` : `Sort by ${option.label}`
                }
                accessibilityHint={option.accessibilityHint}
                accessibilityState={{ checked: isSelected }}
                onPress={() => handleSelectSort(option.id)}
                hitSlop={ACTION_PILL_HIT_SLOP}
                style={({ pressed }) => [
                  styles.actionPill,
                  {
                    backgroundColor: pressed
                      ? theme.surfacePressed
                      : isSelected
                        ? theme.surfaceRaised
                        : theme.surface,
                    borderColor: isSelected ? theme.accent : theme.borderControl,
                  },
                ]}
              >
                <Ionicons
                  name={isSelected ? option.activeIcon : option.icon}
                  size={14}
                  color={isSelected ? theme.accent : theme.inkMuted}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
                <Text
                  variant="caption"
                  colorRole={isSelected ? 'accent' : 'ink'}
                  maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                  numberOfLines={chipLines}
                  style={isSelected ? styles.actionPillActiveLabel : styles.actionPillLabel}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {spatialBarVisible ? (
        <SpatialBar
          surface="paper"
          onClear={() => setSpatialBarRequested(false)}
          testIDPrefix="search-spatial-bar"
        />
      ) : null}

      {filtersExpanded ? (
        <ArchiveFilterPanel
          filters={unifiedFilters}
          facetOptions={catalogFacetOptions}
          activeCount={filterCount}
          onKindChange={handleKindChange}
          onEraChange={handleEraChange}
          onConfidenceChange={(next) => updateExtendedFilter('confidence', next)}
          onStateChange={(next) => updateExtendedFilter('state', next)}
          onThemeChange={(next) => updateExtendedFilter('theme', next)}
          onStatusChange={(next) => updateExtendedFilter('status', next)}
          onToneChange={(next) => updateExtendedFilter('tone', next)}
          onClearAll={handleClearAllFilters}
          onClose={() => {
            triggerSelectionHaptic();
            setFiltersExpanded(false);
          }}
        />
      ) : null}

      {/* Always-visible Quick Kind bar with SF Symbol icons */}
      <QuickKindBar filterKind={filterKind} onChangeFilterKind={handleKindChange} />

      {activeUnifiedChips.length > 0 ? (
        <View style={styles.activeFiltersBlock} testID="search-active-filters">
          <LedgerSectionLabel meta={`${activeUnifiedChips.length} active`}>
            Active filters
          </LedgerSectionLabel>
          <View style={styles.activeChipRow}>
            {activeUnifiedChips.map((chip) => (
              <Chip
                key={chip.key}
                label={chip.label}
                selected
                accessibilityLabel={
                  chip.key === 'kind' || filtersExpanded
                    ? `Remove ${chip.label} filter`
                    : `${chip.label}, selected`
                }
                accessibilityHint={`Removes ${chip.label} filter`}
                onPress={() => handleRemoveFacetChip(chip.key)}
                style={styles.chip}
              />
            ))}
            <Button
              label="Clear all"
              variant="ghost"
              density="compact"
              onPress={handleClearAllFilters}
              accessibilityLabel="Clear all filters"
            />
            {onShowFilteredMap ? (
              <Button
                label="Show on map"
                variant="ghost"
                density="compact"
                onPress={() => {
                  triggerSelectionHaptic();
                  onShowFilteredMap();
                }}
                accessibilityLabel="Show filtered records on map"
              />
            ) : null}
          </View>
        </View>
      ) : null}

      {showBrowse ? (
        <BrowseModePanels
          draftLength={draftLength}
          recentSearches={recentSearches}
          pinnedRecordCount={pinnedRecordCount}
          archiveScopeLabel={archiveScopeLabel}
          onSelectCategory={handleKindChange}
          onSelectRecent={selectRecentSearch}
          onRemoveRecent={removeRecentSearch}
          onClearRecent={clearRecentSearches}
        />
      ) : null}

      {showLoading ? (
        <View>
          <LedgerSectionLabel>Working</LedgerSectionLabel>
          <View style={styles.centered}>
            <ActivityIndicator accessibilityLabel="Searching" />
          </View>
        </View>
      ) : null}

      {showEmpty || showUnifiedEmpty ? (
        <EmptyState
          compact
          title={spatial.anchor ? `No records near ${spatial.anchor.label}` : 'No matching records'}
          description={
            spatial.anchor
              ? 'Try widening the distance radius, clearing a filter, or typing another place.'
              : state.kind === 'empty' && state.degraded
                ? 'No saved results match this search while offline. Reconnect, or open Map to browse.'
                : 'Try a different spelling, clear a filter, or browse the map for places nearby.'
          }
        />
      ) : null}

      {showError ? (
        <ErrorState
          compact
          title="Search could not finish"
          description={
            state.message || 'Something went wrong. Try again, or open Explore to browse by place.'
          }
          retry={{ label: 'Try again', onPress: retry }}
        />
      ) : null}

      {showOfflineEmpty ? (
        <ErrorState
          compact
          title="You're offline"
          description="No saved copy of this search is available yet. Reconnect and try again."
          retry={{ label: 'Try again', onPress: retry }}
        />
      ) : null}

      {showUnifiedResults && unifiedCatalogResults ? (
        <View style={styles.resultsHeaderBlock}>
          <Divider weight="section" />
          <View style={styles.resultsHeaderRow}>
            <View
              style={styles.resultsHeaderLeft}
              accessible
              accessibilityRole="header"
              accessibilityLabel={`${
                spatial.anchor
                  ? `Nearby · ${spatial.anchor.label}`
                  : filterCount > 0
                    ? 'Filtered archive'
                    : 'Archive'
              }, ${
                spatial.anchor
                  ? `${unifiedCatalogResults.sitedCount} sited${
                      unifiedCatalogResults.alsoCount > 0
                        ? ` · ${unifiedCatalogResults.alsoCount} in place`
                        : ''
                    }`
                  : `${renderedCards.length.toLocaleString('en-US')} shown`
              }`}
            >
              <Text variant="meta" colorRole="ink" style={styles.resultsHeaderTitle}>
                {spatial.anchor
                  ? `Nearby · ${spatial.anchor.label}`
                  : filterCount > 0
                    ? 'Filtered archive'
                    : 'Archive'}
              </Text>
              <Text variant="meta" colorRole="inkMuted" style={styles.resultsHeaderMeta}>
                {`· ${
                  spatial.anchor
                    ? `${unifiedCatalogResults.sitedCount} sited${
                        unifiedCatalogResults.alsoCount > 0
                          ? ` · ${unifiedCatalogResults.alsoCount} in place`
                          : ''
                      }`
                    : `${renderedCards.length.toLocaleString('en-US')} shown`
                }`}
              </Text>
            </View>
            {onShowFilteredMap && (filterCount > 0 || Boolean(spatial.anchor)) ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Show on map"
                accessibilityHint="Switches to the Map view with your current filters and location"
                hitSlop={HEADER_MAP_PILL_HIT_SLOP}
                testID="search-show-on-map-pill"
                onPress={() => {
                  triggerSelectionHaptic();
                  onShowFilteredMap();
                }}
                style={({ pressed }) => [
                  styles.headerMapPill,
                  {
                    borderColor: theme.borderControl,
                    backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                  },
                ]}
              >
                <Ionicons
                  name="map-outline"
                  size={13}
                  color={theme.accent}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
                <Text
                  variant="caption"
                  colorRole="ink"
                  maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                  style={styles.headerMapPillLabel}
                >
                  Show on map
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={12}
                  color={theme.inkMuted}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </Pressable>
            ) : null}
          </View>
          {spatial.anchor &&
          unifiedCatalogResults.sitedCount === 0 &&
          unifiedCatalogResults.alsoCount > 0 ? (
            <Text variant="caption" colorRole="inkMuted" testID="search-nearby-sited-empty-note">
              {radiusMilesFor(spatial.radiusId) === null
                ? `No street-level sites recorded near ${spatial.anchor.label}.`
                : `No street-level sites within ${radiusMilesFor(spatial.radiusId)} ${
                    radiusMilesFor(spatial.radiusId) === 1 ? 'mile' : 'miles'
                  } of ${spatial.anchor.label}.`}
            </Text>
          ) : null}
        </View>
      ) : null}

      {showResults ? (
        <View style={styles.resultsHeaderBlock}>
          <Divider weight="section" />
          <View style={styles.resultsHeaderRow}>
            <View
              style={styles.resultsHeaderLeft}
              accessible
              accessibilityRole="header"
              accessibilityLabel={`Results, ${cardData.length.toLocaleString('en-US')} shown`}
            >
              <Text variant="meta" colorRole="ink" style={styles.resultsHeaderTitle}>
                Results
              </Text>
              <Text variant="meta" colorRole="inkMuted" style={styles.resultsHeaderMeta}>
                {`· ${cardData.length.toLocaleString('en-US')} shown`}
              </Text>
            </View>
            {filterKind ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Show on map"
                accessibilityHint="Opens Explore with this kind filter applied"
                hitSlop={HEADER_MAP_PILL_HIT_SLOP}
                testID="search-show-on-map-pill"
                onPress={() => {
                  triggerSelectionHaptic();
                  showCategoryOnMap(filterKind);
                }}
                style={({ pressed }) => [
                  styles.headerMapPill,
                  {
                    borderColor: theme.borderControl,
                    backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                  },
                ]}
              >
                <Ionicons
                  name="map-outline"
                  size={13}
                  color={theme.accent}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
                <Text
                  variant="caption"
                  colorRole="ink"
                  maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                  style={styles.headerMapPillLabel}
                >
                  Show on map
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={12}
                  color={theme.inkMuted}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </Pressable>
            ) : null}
          </View>
          {state.freshness.degraded ? (
            <Notice
              tone="info"
              compact
              title="Showing saved results"
              description={`Last updated ${formatRelativeTime(state.freshness.fetchedAt, now)}. You are offline or the server is unreachable. This is not a live search.`}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );

  const footerElement = showResults ? (
    <SearchListFooter
      hasMore={state.hasMore}
      loadingMore={state.loadingMore}
      loadMoreError={state.loadMoreError}
      onLoadMore={loadMore}
    />
  ) : null;

  return (
    <ScreenCanvas edges={['left', 'right']}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'android' ? 'height' : undefined}
        testID="search-keyboard-avoiding"
      >
        <FlatList
          data={showResults || showUnifiedResults ? renderedCards : []}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => {
            const showAlsoHeader =
              showUnifiedResults &&
              unifiedCatalogResults?.alsoStartIndex !== undefined &&
              index === unifiedCatalogResults.alsoStartIndex &&
              Boolean(unifiedCatalogResults.alsoHeading);

            return (
              <View>
                {showAlsoHeader ? (
                  <View testID="search-also-in-place-header">
                    <LedgerSectionLabel ruleAbove>
                      {unifiedCatalogResults!.alsoHeading!}
                    </LedgerSectionLabel>
                  </View>
                ) : null}
                <SearchResultCard
                  {...item}
                  position={{
                    index,
                    total: renderedCards.length,
                    partial: showResults ? state.hasMore : false,
                  }}
                />
              </View>
            );
          }}
          ListHeaderComponent={headerElement}
          ListFooterComponent={footerElement}
          accessibilityRole="list"
          testID="search-results-list"
          contentContainerStyle={{
            paddingHorizontal: insets.paddingHorizontal,
            paddingTop: insets.paddingTop,
            paddingBottom: insets.paddingBottom,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          refreshControl={
            canRefresh || pullRefreshing ? (
              <RefreshControl
                testID="search-refresh-control"
                refreshing={pullRefreshing}
                onRefresh={handleRefresh}
                tintColor={theme.accent}
                colors={[theme.accent]}
              />
            ) : undefined
          }
        />
      </KeyboardAvoidingView>
    </ScreenCanvas>
  );
}

function QuickKindBar({
  filterKind,
  onChangeFilterKind,
}: {
  readonly filterKind: string | undefined;
  readonly onChangeFilterKind: (kind: string | undefined) => void;
}) {
  const theme = useThemeColors();
  const { fontScale } = useWindowDimensions();
  const numberOfLines = linesForFontScale(1, fontScale);

  const items = useMemo<readonly QuickKindOption[]>(() => {
    if (!filterKind) return QUICK_KIND_OPTIONS;
    const alreadyPresent = QUICK_KIND_OPTIONS.some((option) => option.kind === filterKind);
    if (alreadyPresent) return QUICK_KIND_OPTIONS;
    const extra: QuickKindOption = {
      kind: filterKind,
      label: labelForEntityKind(filterKind),
      iconName: navIconForEntityKind(filterKind),
    };
    return [QUICK_KIND_OPTIONS[0]!, extra, ...QUICK_KIND_OPTIONS.slice(1)];
  }, [filterKind]);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.kindStripRow}
      keyboardShouldPersistTaps="handled"
      testID="search-quick-kind-bar"
    >
      {items.map((item) => {
        const selected = filterKind === item.kind;
        return (
          <Pressable
            key={item.kind ?? 'all'}
            accessibilityRole="button"
            accessibilityLabel={selected ? `${item.label}, selected` : item.label}
            accessibilityState={{ selected }}
            onPress={() => onChangeFilterKind(item.kind)}
            hitSlop={KIND_PILL_HIT_SLOP}
            testID={`search-kind-${item.kind ?? 'all'}`}
            style={({ pressed }) => [
              styles.kindPill,
              {
                backgroundColor: selected
                  ? theme.ink
                  : pressed
                    ? theme.surfacePressed
                    : theme.surface,
                borderColor: selected ? theme.ink : theme.borderControl,
                opacity: selected && pressed ? 0.85 : 1,
              },
            ]}
          >
            <NavIcon
              name={item.iconName}
              size={14}
              color={selected ? theme.inverseInk : theme.accent}
              selected={selected}
            />
            <Text
              variant="caption"
              colorRole={selected ? 'inverseInk' : 'ink'}
              maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
              numberOfLines={numberOfLines}
              style={selected ? styles.actionPillActiveLabel : styles.actionPillLabel}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function ArchiveFilterPanel({
  filters,
  facetOptions,
  activeCount,
  onKindChange,
  onEraChange,
  onConfidenceChange,
  onStateChange,
  onThemeChange,
  onStatusChange,
  onToneChange,
  onClearAll,
  onClose,
}: {
  readonly filters: FilterState;
  readonly facetOptions: ReturnType<typeof buildExploreFacetOptions>;
  readonly activeCount: number;
  readonly onKindChange: (kind: string | undefined) => void;
  readonly onEraChange: (era: string | undefined) => void;
  readonly onConfidenceChange: (confidence: ConfidenceTierFilter | undefined) => void;
  readonly onStateChange: (state: string | undefined) => void;
  readonly onThemeChange: (theme: string | undefined) => void;
  readonly onStatusChange: (status: FilterStatusValue | undefined) => void;
  readonly onToneChange: (tone: MapSemanticToneFilter | undefined) => void;
  readonly onClearAll: () => void;
  readonly onClose: () => void;
}) {
  const theme = useThemeColors();
  const { fontScale } = useWindowDimensions();
  const numberOfLines = linesForFontScale(1, fontScale);

  const decades = useMemo<readonly string[]>(
    () =>
      filters.era
        ? [filters.era, ...ERA_QUICK_OPTIONS.filter((era) => era !== filters.era)]
        : ERA_QUICK_OPTIONS,
    [filters.era],
  );

  const stateOptions = useMemo(
    () => facetOptions.state.filter((option) => option.value !== 'all'),
    [facetOptions.state],
  );
  const themeOptions = useMemo(
    () => facetOptions.theme.filter((option) => option.value !== 'all'),
    [facetOptions.theme],
  );
  const statusOptions = useMemo(
    () => facetOptions.status.filter((option) => option.value !== 'all'),
    [facetOptions.status],
  );
  const toneOptions = useMemo(
    () => facetOptions.tone.filter((option) => option.value !== 'all'),
    [facetOptions.tone],
  );

  return (
    <View
      testID="search-filters-panel"
      style={[
        styles.filterPanel,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderTopColor: theme.ink,
        },
      ]}
    >
      <View style={styles.filterPanelHeader}>
        <Text variant="meta" colorRole="inkMuted" style={styles.filterPanelKicker}>
          Refine archive
        </Text>
        <View style={styles.filterPanelActions}>
          {activeCount > 0 ? (
            <Button
              label="Clear all"
              variant="ghost"
              density="compact"
              onPress={onClearAll}
              accessibilityLabel="Clear all archive filters"
            />
          ) : null}
          <Button
            label="Done"
            variant="ghost"
            density="compact"
            onPress={onClose}
            accessibilityLabel="Hide archive filters"
          />
        </View>
      </View>

      <View style={styles.filterPanelGroup}>
        <Text variant="meta" colorRole="inkMuted" style={styles.filterGroupLabel}>
          Kind
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
          keyboardShouldPersistTaps="handled"
        >
          <Chip
            label="All kinds"
            iconName="records"
            accessibilityLabel={
              filters.kind === undefined ? 'Kind: All kinds, selected' : 'Kind: All kinds'
            }
            selected={filters.kind === undefined}
            onPress={() => onKindChange(undefined)}
            numberOfLines={numberOfLines}
            style={styles.chip}
          />
          {BROWSE_CATEGORIES.map((category) => {
            const selected = filters.kind === category.kind;
            return (
              <Chip
                key={category.kind}
                label={category.label}
                iconName={navIconForEntityKind(category.kind)}
                accessibilityLabel={
                  selected ? `Kind: ${category.label}, selected` : `Kind: ${category.label}`
                }
                selected={selected}
                onPress={() => onKindChange(selected ? undefined : category.kind)}
                numberOfLines={numberOfLines}
                style={styles.chip}
                testID={`search-panel-kind-${category.kind}`}
              />
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.filterPanelGroup}>
        <Text variant="meta" colorRole="inkMuted" style={styles.filterGroupLabel}>
          Decade
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
          keyboardShouldPersistTaps="handled"
        >
          <Chip
            label="All decades"
            accessibilityLabel={filters.era === undefined ? 'All decades, selected' : 'All decades'}
            selected={filters.era === undefined}
            onPress={() => onEraChange(undefined)}
            numberOfLines={numberOfLines}
            style={styles.chip}
          />
          {decades.map((era) => {
            const selected = filters.era === era;
            return (
              <Chip
                key={era}
                label={era}
                iconName="time"
                accessibilityLabel={selected ? `${era}, selected` : era}
                accessibilityHint={
                  selected ? 'Clears the decade filter' : `Filters records to ${era}`
                }
                selected={selected}
                onPress={() => onEraChange(selected ? undefined : era)}
                numberOfLines={numberOfLines}
                style={styles.chip}
                testID={`search-panel-era-${era}`}
              />
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.filterPanelGroup}>
        <Text variant="meta" colorRole="inkMuted" style={styles.filterGroupLabel}>
          Evidence grade
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
          keyboardShouldPersistTaps="handled"
        >
          <Chip
            label="Any grade"
            iconName="evidence"
            accessibilityLabel={
              filters.confidence === undefined ? 'Any grade, selected' : 'Any grade'
            }
            selected={filters.confidence === undefined}
            onPress={() => onConfidenceChange(undefined)}
            numberOfLines={numberOfLines}
            style={styles.chip}
          />
          {EVIDENCE_GRADE_OPTIONS.map((grade) => {
            const selected = filters.confidence === grade.value;
            return (
              <Chip
                key={grade.value}
                label={grade.label}
                iconName="evidence"
                accessibilityLabel={
                  selected
                    ? `Evidence grade: ${grade.label}, selected`
                    : `Evidence grade: ${grade.label}`
                }
                selected={selected}
                onPress={() => onConfidenceChange(selected ? undefined : grade.value)}
                numberOfLines={numberOfLines}
                style={styles.chip}
                testID={`search-panel-confidence-${grade.value}`}
              />
            );
          })}
        </ScrollView>
      </View>

      {stateOptions.length > 0 ? (
        <View style={styles.filterPanelGroup}>
          <Text variant="meta" colorRole="inkMuted" style={styles.filterGroupLabel}>
            State
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
            keyboardShouldPersistTaps="handled"
          >
            <Chip
              label="All states"
              iconName="place"
              accessibilityLabel={
                filters.state === undefined ? 'All states, selected' : 'All states'
              }
              selected={filters.state === undefined}
              onPress={() => onStateChange(undefined)}
              numberOfLines={numberOfLines}
              style={styles.chip}
            />
            {stateOptions.map((option) => {
              const selected = filters.state === option.value;
              const label = stripOptionCount(option.label);
              return (
                <Chip
                  key={option.value}
                  label={label}
                  iconName="place"
                  accessibilityLabel={selected ? `State: ${label}, selected` : `State: ${label}`}
                  selected={selected}
                  onPress={() => onStateChange(selected ? undefined : option.value)}
                  numberOfLines={numberOfLines}
                  style={styles.chip}
                  testID={`search-panel-state-${option.value}`}
                />
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {themeOptions.length > 0 ? (
        <View style={styles.filterPanelGroup}>
          <Text variant="meta" colorRole="inkMuted" style={styles.filterGroupLabel}>
            Theme
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
            keyboardShouldPersistTaps="handled"
          >
            <Chip
              label="All themes"
              iconName="collection"
              accessibilityLabel={
                filters.theme === undefined ? 'All themes, selected' : 'All themes'
              }
              selected={filters.theme === undefined}
              onPress={() => onThemeChange(undefined)}
              numberOfLines={numberOfLines}
              style={styles.chip}
            />
            {themeOptions.map((option) => {
              const selected = filters.theme === option.value;
              const label = stripOptionCount(option.label);
              return (
                <Chip
                  key={option.value}
                  label={label}
                  iconName="collection"
                  accessibilityLabel={selected ? `Theme: ${label}, selected` : `Theme: ${label}`}
                  selected={selected}
                  onPress={() => onThemeChange(selected ? undefined : option.value)}
                  numberOfLines={numberOfLines}
                  style={styles.chip}
                  testID={`search-panel-theme-${option.value}`}
                />
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {statusOptions.length > 0 ? (
        <View style={styles.filterPanelGroup}>
          <Text variant="meta" colorRole="inkMuted" style={styles.filterGroupLabel}>
            Status
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
            keyboardShouldPersistTaps="handled"
          >
            <Chip
              label="Any status"
              iconName="records"
              accessibilityLabel={
                filters.status === undefined ? 'Any status, selected' : 'Any status'
              }
              selected={filters.status === undefined}
              onPress={() => onStatusChange(undefined)}
              numberOfLines={numberOfLines}
              style={styles.chip}
            />
            {statusOptions.map((option) => {
              const selected = filters.status === option.value;
              const label = stripOptionCount(option.label);
              return (
                <Chip
                  key={option.value}
                  label={label}
                  iconName="records"
                  accessibilityLabel={selected ? `Status: ${label}, selected` : `Status: ${label}`}
                  selected={selected}
                  onPress={() =>
                    onStatusChange(selected ? undefined : (option.value as FilterStatusValue))
                  }
                  numberOfLines={numberOfLines}
                  style={styles.chip}
                  testID={`search-panel-status-${option.value}`}
                />
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {toneOptions.length > 0 ? (
        <View style={styles.filterPanelGroup}>
          <Text variant="meta" colorRole="inkMuted" style={styles.filterGroupLabel}>
            Tone
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
            keyboardShouldPersistTaps="handled"
          >
            <Chip
              label="Any tone"
              iconName="memorial"
              accessibilityLabel={filters.tone === undefined ? 'Any tone, selected' : 'Any tone'}
              selected={filters.tone === undefined}
              onPress={() => onToneChange(undefined)}
              numberOfLines={numberOfLines}
              style={styles.chip}
            />
            {toneOptions.map((option) => {
              const selected = filters.tone === option.value;
              const label = stripOptionCount(option.label);
              return (
                <Chip
                  key={option.value}
                  label={label}
                  iconName="memorial"
                  accessibilityLabel={selected ? `Tone: ${label}, selected` : `Tone: ${label}`}
                  selected={selected}
                  onPress={() =>
                    onToneChange(selected ? undefined : (option.value as MapSemanticToneFilter))
                  }
                  numberOfLines={numberOfLines}
                  style={styles.chip}
                  testID={`search-panel-tone-${option.value}`}
                />
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

/** Curated documented records used if FEATURED_EXHIBITS is empty. */
const SURPRISE_FALLBACK_ENTITY_IDS = [
  'inv_goode_cabinet_bed',
  'inv_morgan_traffic_signal',
  'ent_hayti_durham_001',
] as const;

type QuickAccessItem = {
  readonly id: string;
  readonly testID: string;
  readonly label: string;
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly accessibilityHint: string;
  readonly onPress: () => void;
};

function pickSurpriseEntityId(): string {
  const pool =
    FEATURED_EXHIBITS.length > 0
      ? FEATURED_EXHIBITS.map((exhibit) => exhibit.entityId)
      : SURPRISE_FALLBACK_ENTITY_IDS;
  const index = Math.floor(Math.random() * pool.length);
  return pool[index] ?? pool[0]!;
}

function QuickAccessRow() {
  const theme = useThemeColors();
  const { fontScale } = useWindowDimensions();
  const numberOfLines = linesForFontScale(1, fontScale);

  const items: readonly QuickAccessItem[] = [
    {
      id: 'surprise',
      testID: 'archive-quick-surprise',
      label: 'Surprise me',
      icon: 'shuffle-outline',
      accessibilityHint: 'Opens a featured documented record',
      onPress: () => handlePressResult(pickSurpriseEntityId()),
    },
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipRow}
      keyboardShouldPersistTaps="handled"
    >
      {items.map((item) => (
        <Pressable
          key={item.id}
          testID={item.testID}
          accessibilityRole="button"
          accessibilityLabel={item.label}
          accessibilityHint={item.accessibilityHint}
          onPress={item.onPress}
          style={({ pressed }) => [
            styles.quickChip,
            {
              backgroundColor: pressed ? theme.surfacePressed : theme.surface,
              borderColor: theme.borderControl,
            },
          ]}
        >
          <Ionicons
            name={item.icon}
            size={15}
            color={theme.inkMuted}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
          <Text variant="caption" colorRole="ink" numberOfLines={numberOfLines}>
            {item.label}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function ArchiveLensesRow({ onSelectKind }: { onSelectKind: (kind: string) => void }) {
  const { fontScale } = useWindowDimensions();
  const numberOfLines = linesForFontScale(1, fontScale);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipRow}
      keyboardShouldPersistTaps="handled"
    >
      {ARCHIVE_LENSES.map((lens) => (
        <Chip
          key={lens.id}
          label={lens.label}
          accessibilityLabel={lens.label}
          accessibilityHint={lens.accessibilityHint}
          iconName={lens.iconName}
          selected={false}
          onPress={() => {
            if ('href' in lens) {
              router.push(lens.href as never);
            } else {
              onSelectKind(lens.filterKind);
            }
          }}
          numberOfLines={numberOfLines}
          style={styles.chip}
          testID={`archive-lens-${lens.id}`}
        />
      ))}
    </ScrollView>
  );
}

function formatArchiveCount(count: number): string {
  return count.toLocaleString('en-US');
}

function BrowseModePanels({
  draftLength,
  recentSearches,
  pinnedRecordCount,
  archiveScopeLabel,
  onSelectCategory,
  onSelectRecent,
  onRemoveRecent,
  onClearRecent,
}: {
  draftLength: number;
  recentSearches: readonly { readonly term: string; readonly savedAt: number }[];
  pinnedRecordCount?: number;
  archiveScopeLabel: string;
  onSelectCategory: (kind: string) => void;
  onSelectRecent: (term: string) => void;
  onRemoveRecent: (term: string) => void;
  onClearRecent: () => void;
}) {
  const archiveMeta =
    pinnedRecordCount != null && pinnedRecordCount > 0
      ? `${formatArchiveCount(pinnedRecordCount)} records pinned on the map`
      : undefined;

  return (
    <>
      {archiveMeta ? (
        <View>
          <LedgerSectionLabel meta={`${archiveScopeLabel} · ${archiveMeta}`}>
            Scale
          </LedgerSectionLabel>
        </View>
      ) : null}

      <QuickAccessRow />

      <View>
        <LedgerSectionLabel ruleAbove>Lenses</LedgerSectionLabel>
        <ArchiveLensesRow onSelectKind={onSelectCategory} />
      </View>

      <View>
        <LedgerSectionLabel ruleAbove>By category</LedgerSectionLabel>
        {draftLength > 0 && draftLength < MIN_QUERY_LENGTH ? (
          <Text variant="caption" colorRole="inkMuted" style={styles.hint}>
            Keep typing to search ({MIN_QUERY_LENGTH}+ characters).
          </Text>
        ) : null}
        <BrowseCategoryList categories={BROWSE_CATEGORIES} onSelectCategory={onSelectCategory} />
      </View>

      {recentSearches.length > 0 ? (
        <View>
          <LedgerSectionLabel ruleAbove>Recent searches</LedgerSectionLabel>
          <View>
            {recentSearches.map((entry, index) => (
              <View key={entry.term}>
                <View style={styles.recentRow}>
                  <View style={styles.recentRowMain}>
                    <ListRow
                      density="compact"
                      title={entry.term}
                      leading={<NavIcon name="search" size={18} />}
                      showChevron
                      onPress={() => onSelectRecent(entry.term)}
                      accessibilityLabel={`Search again for ${entry.term}`}
                      showDivider={false}
                    />
                  </View>
                  <Button
                    label="Remove"
                    variant="ghost"
                    density="compact"
                    onPress={() => onRemoveRecent(entry.term)}
                    accessibilityLabel={`Remove ${entry.term} from recent searches`}
                  />
                </View>
                {index < recentSearches.length - 1 ? <Divider /> : null}
              </View>
            ))}
          </View>
          <Button label="Clear all" variant="ghost" density="compact" onPress={onClearRecent} />
        </View>
      ) : (
        <View>
          <LedgerSectionLabel ruleAbove>Start searching</LedgerSectionLabel>
          <EmptyState
            compact
            title="No recent searches yet"
            description="Type a name, place, or event to search the archive."
          />
        </View>
      )}
    </>
  );
}

function SearchListFooter({
  hasMore,
  loadingMore,
  loadMoreError,
  onLoadMore,
}: {
  hasMore: boolean;
  loadingMore: boolean;
  loadMoreError: string | undefined;
  onLoadMore: () => void;
}) {
  useAnnounceOnChange(loadingMore ? null : loadMoreError);
  if (loadingMore) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator accessibilityLabel="Loading more results" />
      </View>
    );
  }
  if (loadMoreError) {
    return (
      <View style={[styles.centered, { gap: space['2'] }]}>
        <Text variant="bodySmall" colorRole="inkMuted">
          {loadMoreError}
        </Text>
        <Button label="Try again" variant="secondary" density="compact" onPress={onLoadMore} />
      </View>
    );
  }
  if (hasMore) {
    return (
      <View style={styles.centered}>
        <Button label="Load more" variant="secondary" density="compact" onPress={onLoadMore} />
      </View>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  keyboardAvoid: {
    flex: 1,
  },
  header: {
    gap: space['2'],
  },
  headerWithResults: {
    marginBottom: space['2'],
  },
  actionStripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingVertical: 2,
  },
  sortGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  actionPill: {
    minHeight: ACTION_PILL_HEIGHT,
    minWidth: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
    paddingHorizontal: space['3'],
    paddingVertical: space['1'],
    borderRadius: radius.full,
    borderWidth: 1,
  },
  actionPillLabel: {
    fontWeight: '500',
  },
  actionPillActiveLabel: {
    fontWeight: '600',
  },
  filterCountBadge: {
    minWidth: 16,
    height: 16,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space['1'],
  },
  filterCountBadgeText: {
    fontWeight: '700',
  },
  toolbarDivider: {
    width: StyleSheet.hairlineWidth,
    height: 18,
  },
  kindStripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingVertical: 2,
  },
  kindPill: {
    minHeight: KIND_PILL_HEIGHT,
    minWidth: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
    paddingHorizontal: space['3'],
    paddingVertical: space['1'],
    borderRadius: radius.full,
    borderWidth: 1,
  },
  resultsHeaderBlock: {
    marginTop: space['3'],
    gap: space['2'],
  },
  resultsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  resultsHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: space['2'],
    rowGap: 2,
    minWidth: 0,
  },
  resultsHeaderTitle: {
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  resultsHeaderMeta: {
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  headerMapPill: {
    minHeight: HEADER_MAP_PILL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
    paddingHorizontal: space['2'],
    paddingVertical: space['1'],
    borderRadius: radius.full,
    borderWidth: 1,
    flexShrink: 0,
  },
  headerMapPillLabel: {
    fontWeight: '600',
  },
  filterPanel: {
    borderRadius: radius.none,
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 2,
    padding: space['3'],
    gap: space['3'],
  },
  filterPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  filterPanelKicker: {
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  filterPanelActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  filterPanelGroup: {
    gap: space['1'],
  },
  filterGroupLabel: {
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  activeFiltersBlock: {
    gap: space['1'],
  },
  activeChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space['2'],
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingVertical: space['1'],
  },
  chip: {
    gap: space['2'],
    paddingHorizontal: space['2'],
  },
  quickChip: {
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['2'],
    paddingHorizontal: space['3'],
    paddingVertical: space['1'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  hint: {
    marginBottom: space['1'],
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  recentRowMain: {
    flex: 1,
  },
  centered: {
    paddingVertical: space['3'],
    alignItems: 'center',
  },
});
