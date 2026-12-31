/**
 * Clean-slate Google Maps / Yelp spatial archive (Tab 1: Explore).
 *
 * Dual-mode architecture (reconciles map speed with full archive truth):
 * - Map browse mode (no text query and no server-only filters): renders the live `/v1/map`
 *   Night Stage pins with Near me partitioning, sorting, and progressive pagination (no silent
 *   120-row blind spot).
 * - Server search mode (query length >= MIN_QUERY_LENGTH, or era/status/state, or a kind outside
 *   the 6 quick map pills): calls real `GET /v1/search` via `useSearch` / `createSearchController`,
 *   returning unmapped records alongside mapped ones, live 7-facet counts, cursor pagination, and
 *   honest map/list membership accounting.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import BottomSheet, { BottomSheetFlatList } from '@gorhom/bottom-sheet';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useIsFocused } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openExternalMaps } from '@/features/entity/maps-handoff';
import {
  MAP_FAILURE_COPY,
  MapAttribution,
  MapScreen,
  US_BOUNDS,
  zoomForLocationPrecision,
  type Bbox,
  type CameraTarget,
  type MapCameraCommand,
  type MapFeatureCollection,
  type MapLoadState,
} from '@/features/map';
import { entityLibraryRoute, useReaderLibrary } from '@/features/saved';
import {
  MIN_QUERY_LENGTH,
  SearchResultCard,
  labelForEntityKind,
  normalizeSearchQuery,
  toSearchResultCardProps,
  useSearch,
  type SearchResultV1,
  type SearchRuntime,
} from '@/features/search';
import { triggerLightImpact, triggerSelectionHaptic, triggerSuccessHaptic } from '@/lib/haptics';
import type { KindFilterValue } from '@/lib/route-params';
import {
  clearSpatialAnchor,
  hydrateSpatialIfGranted,
  isSitedPrecision,
  locateNearMe,
  partitionFeaturesByAnchor,
  placeHeadingName,
  useSpatialState,
  zoomForSpatialRadius,
} from '@/lib/spatial';
import {
  CHROME_MAX_FONT_SCALE,
  EvidenceBadge,
  MIN_TOUCH_TARGET,
  NavIcon,
  NightGlassSurface,
  Text,
  UtilityHeaderButton,
  WhatThisMeans,
  Z_LAYER,
  navIconForEntityKind,
  nightStage,
  radius,
  space,
  typeScale,
  useBackDismiss,
  useFloatShadowStyle,
  useLayoutSize,
  useReduceMotion,
  useThemeColors,
  type NavIconName,
} from '@/ui';

import { ExploreFacetPanel } from './ExploreFacetPanel';
import { toExploreFeatures, toMapFeatureCollection, type ExploreFeature } from './explore-feature';
import { applyFilters } from './explore-filter';
import { exploreStoryMeta } from './explore-story-meta';

export type PocketExploreScreenProps = {
  readonly source: MapFeatureCollection;
  readonly loadState: MapLoadState;
  readonly onRetryMap?: () => void;
  readonly initialQuery?: string;
  readonly initialKind?: KindFilterValue;
  readonly initialEra?: string;
  readonly initialStatus?: string;
  readonly initialState?: string;
  /** Test-only injection for `useSearch` runtime. */
  readonly searchRuntime?: SearchRuntime;
  readonly onOpenEntity: (entityId: string) => void;
  readonly onOpenUtility: () => void;
};

type ExploreSortMode = 'evidence' | 'earliest' | 'title';

const EXPLORE_SORT_OPTIONS: readonly {
  readonly id: ExploreSortMode;
  readonly label: string;
  readonly reversedLabel: string;
}[] = [
  { id: 'evidence', label: 'Strongest evidence', reversedLabel: 'Least evidenced' },
  { id: 'earliest', label: 'Earliest', reversedLabel: 'Latest' },
  { id: 'title', label: 'A to Z', reversedLabel: 'Z to A' },
];

const BROWSE_PAGE_STEP = 40;

function earliestYearForFeature(feature: ExploreFeature): number {
  let earliest = Number.POSITIVE_INFINITY;
  for (const bucket of feature.properties.eraBuckets ?? []) {
    const match = /(\d{4})/.exec(bucket);
    if (match) {
      const yr = Number(match[1]);
      if (yr < earliest) earliest = yr;
    }
  }
  return earliest;
}

function confidenceRank(tier: string | undefined): number {
  if (tier === 'high') return 3;
  if (tier === 'medium') return 2;
  if (tier === 'low') return 1;
  return 0;
}

export function sortExploreFeatures(
  features: readonly ExploreFeature[],
  sortMode: ExploreSortMode,
  reversed = false,
): readonly ExploreFeature[] {
  const copy = [...features];
  const dir = reversed ? -1 : 1;
  switch (sortMode) {
    case 'earliest':
      return copy.sort((a, b) => {
        const aYr = earliestYearForFeature(a);
        const bYr = earliestYearForFeature(b);
        const aFinite = Number.isFinite(aYr);
        const bFinite = Number.isFinite(bYr);
        if (aFinite !== bFinite) return aFinite ? -1 : 1;
        if (aFinite && bFinite && aYr !== bYr) return (aYr - bYr) * dir;
        return a.label.localeCompare(b.label);
      });
    case 'title':
      return copy.sort((a, b) => a.label.localeCompare(b.label) * dir);
    case 'evidence':
    default:
      return copy.sort((a, b) => {
        const tierDiff =
          (confidenceRank(b.properties.confidenceTier) -
            confidenceRank(a.properties.confidenceTier)) *
          dir;
        if (tierDiff !== 0) return tierDiff;
        const countDiff =
          ((b.properties.evidenceCount ?? 0) - (a.properties.evidenceCount ?? 0)) * dir;
        if (countDiff !== 0) return countDiff;
        return a.label.localeCompare(b.label);
      });
  }
}

type CategoryLens = {
  readonly id: KindFilterValue | undefined;
  readonly label: string;
  readonly icon: NavIconName;
};

const CATEGORY_LENSES: readonly CategoryLens[] = [
  { id: undefined, label: 'All', icon: 'compass' },
  { id: 'place', label: 'Places', icon: 'place' },
  { id: 'person', label: 'People', icon: 'person' },
  { id: 'school', label: 'Schools', icon: 'school' },
  { id: 'organization', label: 'Orgs', icon: 'organization' },
  { id: 'invention', label: 'Inventions', icon: 'invention' },
  { id: 'law', label: 'Laws', icon: 'law' },
];

const QUICK_MAP_KINDS = new Set<string>(
  CATEGORY_LENSES.map((lens) => lens.id).filter((id): id is KindFilterValue => id !== undefined),
);

const SNAP_POINTS = ['16%', '46%', '100%'];

function insideBbox(feature: ExploreFeature, bbox: Bbox): boolean {
  const [lng, lat] = feature.coordinates;
  return lng >= bbox.west && lng <= bbox.east && lat >= bbox.south && lat <= bbox.north;
}

const PlaceCard = memo(function PlaceCard({
  feature,
  selected,
  distanceLabel,
  onOpen,
  onSelectOnMap,
}: {
  readonly feature: ExploreFeature;
  readonly selected: boolean;
  readonly distanceLabel?: string;
  readonly onOpen: (entityId: string) => void;
  readonly onSelectOnMap: (feature: ExploreFeature) => void;
}) {
  const theme = useThemeColors();
  const { isSaved, toggleSaved } = useReaderLibrary();
  const saved = isSaved('entity', feature.entityId);
  const story = exploreStoryMeta(feature);
  const snippet = feature.properties.oneLineStory?.trim();
  const canNavigate = isSitedPrecision(feature.properties.precision);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: selected ? theme.surfaceRaised : 'transparent',
          borderBottomColor: theme.border,
          borderLeftColor: selected ? theme.accent : 'transparent',
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${feature.label}. ${story.caption}. Open record`}
        onPress={() => {
          triggerSelectionHaptic();
          onOpen(feature.entityId);
        }}
        style={({ pressed }) => [
          styles.cardMain,
          pressed ? { backgroundColor: theme.surfacePressed } : null,
        ]}
      >
        <View style={styles.cardTop}>
          <View style={[styles.kindBadge, { backgroundColor: theme.surfaceSunken }]}>
            <NavIcon
              name={navIconForEntityKind(feature.kind)}
              size={16}
              color={theme.accent}
              selected={selected}
            />
          </View>
          <View style={styles.cardHeading}>
            <View style={styles.cardMetaRow}>
              <Text variant="meta" colorRole="accent" numberOfLines={1} style={styles.kindLabel}>
                {feature.kind.toUpperCase()}
                {feature.properties.eraBuckets?.[0] ? ` · ${feature.properties.eraBuckets[0]}` : ''}
              </Text>
              {distanceLabel ? (
                <View
                  style={[
                    styles.distanceChip,
                    { backgroundColor: theme.surfaceSunken, borderColor: theme.accent },
                  ]}
                >
                  <Text variant="meta" colorRole="accent" style={styles.distanceChipText}>
                    {distanceLabel}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text variant="title" numberOfLines={2}>
              {feature.label}
            </Text>
          </View>
        </View>

        {snippet ? (
          <Text variant="bodySmall" colorRole="inkMuted" numberOfLines={2} style={styles.cardBody}>
            {snippet}
          </Text>
        ) : story.caption ? (
          <Text variant="bodySmall" colorRole="inkMuted" numberOfLines={2} style={styles.cardBody}>
            {story.caption}
          </Text>
        ) : null}

        <View style={styles.cardReceiptRow}>
          <EvidenceBadge tier={story.confidenceTier} sourceCount={story.sourceCount} decorative />
          <Text variant="meta" colorRole="inkMuted">
            {canNavigate ? 'Exact site' : 'Area record'}
          </Text>
        </View>
      </Pressable>

      <View style={styles.cardActions}>
        {canNavigate ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Directions to ${feature.label}`}
            onPress={() => {
              triggerLightImpact();
              void openExternalMaps({
                lat: feature.coordinates[1],
                lng: feature.coordinates[0],
                label: feature.label,
              });
            }}
            style={styles.cardActionBtn}
          >
            <NavIcon name="directions" size={15} color={theme.accent} />
            <Text variant="caption" colorRole="accent" style={styles.cardActionText}>
              Directions
            </Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Focus ${feature.label} on map`}
            onPress={() => {
              triggerLightImpact();
              onSelectOnMap(feature);
            }}
            style={styles.cardActionBtn}
          >
            <NavIcon name="place" size={15} color={theme.inkMuted} />
            <Text variant="caption" colorRole="inkMuted" style={styles.cardActionText}>
              Pin on map
            </Text>
          </Pressable>
        )}

        <View style={[styles.actionSep, { backgroundColor: theme.border }]} />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Remove from Saved' : 'Save record'}
          onPress={() => {
            if (saved) {
              triggerLightImpact();
            } else {
              triggerSuccessHaptic();
            }
            toggleSaved({
              id: feature.entityId,
              kind: 'entity',
              title: feature.label,
              subtitle: story.caption || undefined,
              route: entityLibraryRoute(feature.entityId),
            });
          }}
          style={styles.cardActionBtn}
        >
          <NavIcon
            name="bookmark"
            size={15}
            selected={saved}
            color={saved ? theme.accent : theme.inkMuted}
          />
          <Text
            variant="caption"
            colorRole={saved ? 'accent' : 'inkMuted'}
            style={styles.cardActionText}
          >
            {saved ? 'Saved' : 'Save'}
          </Text>
        </Pressable>

        <View style={[styles.actionSep, { backgroundColor: theme.border }]} />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open details for ${feature.label}`}
          onPress={() => {
            triggerSelectionHaptic();
            onOpen(feature.entityId);
          }}
          style={styles.cardActionBtn}
        >
          <Text variant="caption" style={styles.cardActionText}>
            Open
          </Text>
          <Ionicons name="chevron-forward" size={14} color={theme.ink} />
        </Pressable>
      </View>
    </View>
  );
});

export function PocketExploreScreen({
  source,
  loadState,
  onRetryMap,
  initialQuery,
  initialKind,
  initialEra,
  initialStatus,
  initialState,
  searchRuntime,
  onOpenEntity,
  onOpenUtility,
}: PocketExploreScreenProps) {
  const insets = useSafeAreaInsets();
  const theme = useThemeColors();
  const { widthClass } = useLayoutSize();
  const isTablet = widthClass !== 'compact';
  const floatShadow = useFloatShadowStyle();
  const reduceMotion = useReduceMotion();
  const sheetRef = useRef<BottomSheet>(null);
  const cameraTokenRef = useRef(0);

  const shouldQueryServer = useCallback(
    (params: {
      readonly query: string;
      readonly kind?: string;
      readonly era?: string;
      readonly status?: string;
      readonly state?: string;
    }) =>
      params.query.length >= MIN_QUERY_LENGTH ||
      Boolean(params.era || params.status || params.state) ||
      (params.kind !== undefined && !QUICK_MAP_KINDS.has(params.kind)),
    [],
  );

  const search = useSearch({
    initialQuery,
    initialKind,
    initialEra,
    initialStatus,
    initialState,
    shouldQuery: shouldQueryServer,
    runtime: searchRuntime,
  });

  const {
    draft: query,
    setDraft: setQuery,
    filterKind: selectedKind,
    setFilterKind: setSelectedKind,
    filterEra: selectedEra,
    setFilterEra: setSelectedEra,
    filterStatus: selectedStatus,
    setFilterStatus: setSelectedStatus,
    filterState: selectedState,
    setFilterState: setSelectedState,
  } = search;

  // Keep local search state synchronized if deep-link route params change while mounted.
  const paramKey = `${initialQuery ?? ''}|${initialKind ?? ''}|${initialEra ?? ''}|${initialStatus ?? ''}|${initialState ?? ''}`;
  const prevParamKeyRef = useRef(paramKey);
  useEffect(() => {
    if (prevParamKeyRef.current === paramKey) return;
    prevParamKeyRef.current = paramKey;
    setQuery(initialQuery ?? '');
    setSelectedKind(initialKind);
    setSelectedEra(initialEra);
    setSelectedStatus(initialStatus);
    setSelectedState(initialState);
  }, [
    initialEra,
    initialKind,
    initialQuery,
    initialState,
    initialStatus,
    paramKey,
    setQuery,
    setSelectedEra,
    setSelectedKind,
    setSelectedState,
    setSelectedStatus,
  ]);

  const [sortMode, setSortMode] = useState<ExploreSortMode>('evidence');
  const [sortReversed, setSortReversed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [viewportBbox, setViewportBbox] = useState<Bbox | null>(null);
  const [sheetIndex, setSheetIndex] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [chromeHeight, setChromeHeight] = useState(() => insets.top + 114);
  const [cameraCommand, setCameraCommand] = useState<MapCameraCommand | null>(null);
  const isFocused = useIsFocused();

  const spatial = useSpatialState();
  const normalizedQuery = normalizeSearchQuery(query);
  const hasSearchQuery = normalizedQuery.length >= MIN_QUERY_LENGTH;
  const hasServerFilter = Boolean(
    selectedEra ||
    selectedStatus ||
    selectedState ||
    (selectedKind !== undefined && !QUICK_MAP_KINDS.has(selectedKind)),
  );
  const isServerSearch = hasSearchQuery || hasServerFilter;

  const activeFacetCount =
    (selectedKind ? 1 : 0) +
    (selectedEra ? 1 : 0) +
    (selectedStatus ? 1 : 0) +
    (selectedState ? 1 : 0);

  const resetAllFilters = useCallback(() => {
    setQuery('');
    setSelectedKind(undefined);
    setSelectedEra(undefined);
    setSelectedStatus(undefined);
    setSelectedState(undefined);
    setSelectedId(undefined);
  }, [setQuery, setSelectedEra, setSelectedKind, setSelectedState, setSelectedStatus]);

  const hasBackDismissState =
    isFocused &&
    (filtersOpen ||
      sheetIndex === 2 ||
      query.trim().length > 0 ||
      hasServerFilter ||
      selectedId !== undefined);

  const handleBackDismiss = useCallback(() => {
    Keyboard.dismiss();
    if (filtersOpen) {
      setFiltersOpen(false);
      return;
    }
    if (sheetIndex === 2) {
      sheetRef.current?.snapToIndex(1);
      setSheetIndex(1);
      return;
    }
    if (query.trim().length > 0) {
      setQuery('');
      return;
    }
    if (hasServerFilter) {
      setSelectedKind(undefined);
      setSelectedEra(undefined);
      setSelectedStatus(undefined);
      setSelectedState(undefined);
      return;
    }
    if (selectedId !== undefined) {
      setSelectedId(undefined);
    }
  }, [
    filtersOpen,
    hasServerFilter,
    query,
    selectedId,
    setQuery,
    setSelectedEra,
    setSelectedKind,
    setSelectedState,
    setSelectedStatus,
    sheetIndex,
  ]);

  useBackDismiss(hasBackDismissState, handleBackDismiss);

  // Only auto-hydrate location on launch when the user explicitly opted in (default OFF).
  useEffect(() => {
    void hydrateSpatialIfGranted();
  }, []);

  const allFeatures = useMemo(() => toExploreFeatures(source), [source]);
  const featureById = useMemo(() => {
    const map = new Map<string, ExploreFeature>();
    for (const feature of allFeatures) map.set(feature.entityId, feature);
    return map;
  }, [allFeatures]);

  const filteredFeatures = useMemo(() => {
    if (!selectedKind || !QUICK_MAP_KINDS.has(selectedKind)) return allFeatures;
    return applyFilters(allFeatures, { kind: selectedKind as KindFilterValue });
  }, [allFeatures, selectedKind]);

  const matchedServerFeatures = useMemo(() => {
    if (!isServerSearch) return undefined;
    if (search.state.kind === 'results') {
      const matched: ExploreFeature[] = [];
      for (const row of search.state.results) {
        const feature = featureById.get(row.id);
        if (feature) matched.push(feature);
      }
      return matched;
    }
    if (
      search.state.kind === 'empty' ||
      search.state.kind === 'offline-empty' ||
      search.state.kind === 'error'
    ) {
      return [];
    }
    return undefined;
  }, [featureById, isServerSearch, search.state]);

  const mapSource = useMemo(() => {
    if (matchedServerFeatures !== undefined) {
      return toMapFeatureCollection(matchedServerFeatures);
    }
    return toMapFeatureCollection(filteredFeatures);
  }, [filteredFeatures, matchedServerFeatures]);

  const { listFeatures, distanceByEntityId, sectionHeadersByIndex, isEmptyViewport } =
    useMemo(() => {
      if (isServerSearch) {
        return {
          listFeatures: [] as readonly ExploreFeature[],
          distanceByEntityId: undefined,
          sectionHeadersByIndex: undefined,
          isEmptyViewport: false,
        };
      }

      if (spatial.anchor) {
        const partitioned = partitionFeaturesByAnchor(
          filteredFeatures,
          spatial.anchor,
          spatial.radiusId,
        );
        const distanceMap = new Map<string, string>();
        for (const row of partitioned.nearbySited) {
          distanceMap.set(row.feature.entityId, row.distanceLabel);
        }
        const headers = new Map<number, string>();
        let cursor = partitioned.nearbySited.length;
        if (partitioned.alsoInCity.length > 0) {
          headers.set(
            cursor,
            `Also documented in ${placeHeadingName(spatial.anchor)} · City-level`,
          );
          cursor += partitioned.alsoInCity.length;
        }
        if (partitioned.nearbyArea.length > 0) {
          headers.set(cursor, 'Nearby area records · No exact mileage');
        }
        const combined = [
          ...partitioned.nearbySited.map((r) => r.feature),
          ...partitioned.alsoInCity,
          ...partitioned.nearbyArea,
        ];
        return {
          listFeatures: combined,
          distanceByEntityId: distanceMap,
          sectionHeadersByIndex: headers,
          isEmptyViewport: false,
        };
      }

      const nonSpatialKind = selectedKind === 'invention' || selectedKind === 'law';
      const isViewportScoped = Boolean(!nonSpatialKind && viewportBbox);
      const scoped = isViewportScoped
        ? filteredFeatures.filter((f) => insideBbox(f, viewportBbox!))
        : filteredFeatures;
      const sorted = sortExploreFeatures(scoped, sortMode, sortReversed);
      const emptyViewport = isViewportScoped && scoped.length === 0 && filteredFeatures.length > 0;

      if (selectedId) {
        const picked = sorted.find((f) => f.entityId === selectedId);
        if (picked) {
          return {
            listFeatures: [picked, ...sorted.filter((f) => f.entityId !== selectedId)],
            distanceByEntityId: undefined,
            sectionHeadersByIndex: undefined,
            isEmptyViewport: false,
          };
        }
      }
      return {
        listFeatures: sorted,
        distanceByEntityId: undefined,
        sectionHeadersByIndex: undefined,
        isEmptyViewport: emptyViewport,
      };
    }, [
      filteredFeatures,
      isServerSearch,
      selectedId,
      selectedKind,
      sortMode,
      sortReversed,
      spatial.anchor,
      spatial.radiusId,
      viewportBbox,
    ]);

  // Progressive paging for map-browse mode so no row past 120 is silently dropped.
  const browsePageKey = `${selectedKind ?? ''}|${sortMode}|${sortReversed ? 'rev' : 'fwd'}|${spatial.anchor?.label ?? ''}`;
  const [browsePager, setBrowsePager] = useState<{ readonly key: string; readonly limit: number }>(
    () => ({ key: browsePageKey, limit: BROWSE_PAGE_STEP }),
  );
  const visibleBrowseLimit =
    browsePager.key === browsePageKey ? browsePager.limit : BROWSE_PAGE_STEP;
  const visibleBrowseFeatures = useMemo(
    () => listFeatures.slice(0, visibleBrowseLimit),
    [listFeatures, visibleBrowseLimit],
  );
  const hasMoreBrowse = !isServerSearch && visibleBrowseFeatures.length < listFeatures.length;

  const handleLoadMoreBrowse = useCallback(() => {
    setBrowsePager((prev) => {
      const currentLimit = prev.key === browsePageKey ? prev.limit : BROWSE_PAGE_STEP;
      if (currentLimit >= listFeatures.length) return prev;
      return {
        key: browsePageKey,
        limit: Math.min(listFeatures.length, currentLimit + BROWSE_PAGE_STEP),
      };
    });
  }, [browsePageKey, listFeatures.length]);

  const moveCamera = useCallback((cmd: CameraTarget) => {
    cameraTokenRef.current += 1;
    setCameraCommand({ ...cmd, token: cameraTokenRef.current });
  }, []);

  const handleLocateNearMe = useCallback(async () => {
    triggerSelectionHaptic();
    if (spatial.anchor) {
      clearSpatialAnchor();
      moveCamera({ kind: 'bounds', bounds: US_BOUNDS });
      return;
    }
    const result = await locateNearMe();
    if (result.kind === 'ok') {
      triggerSuccessHaptic();
      moveCamera({
        kind: 'center',
        center: [result.anchor.lng, result.anchor.lat],
        zoom: zoomForSpatialRadius(spatial.radiusId),
      });
      sheetRef.current?.snapToIndex(1);
    }
  }, [moveCamera, spatial.anchor, spatial.radiusId]);

  const handleSelectKind = useCallback(
    (kind: KindFilterValue | undefined) => {
      triggerSelectionHaptic();
      const next = selectedKind === kind && kind !== undefined ? undefined : kind;
      setSelectedKind(next);
      if (next === 'invention' || next === 'law') {
        sheetRef.current?.snapToIndex(2);
      } else if (sheetIndex === 0) {
        sheetRef.current?.snapToIndex(1);
      }
    },
    [selectedKind, setSelectedKind, sheetIndex],
  );

  const handleFeaturePress = useCallback(
    (entityId: string) => {
      triggerSelectionHaptic();
      setSelectedId(entityId);
      const found = featureById.get(entityId);
      if (found) {
        moveCamera({
          kind: 'center',
          center: found.coordinates,
          zoom: zoomForLocationPrecision(found.properties.precision),
        });
      }
      sheetRef.current?.snapToIndex(1);
    },
    [featureById, moveCamera],
  );

  const handlePinOnMap = useCallback(
    (feature: ExploreFeature) => {
      setSelectedId(feature.entityId);
      moveCamera({
        kind: 'center',
        center: feature.coordinates,
        zoom: zoomForLocationPrecision(feature.properties.precision),
      });
      sheetRef.current?.snapToIndex(0);
    },
    [moveCamera],
  );

  const handleLocateSearchResult = useCallback(
    (entityId: string) => {
      const feature = featureById.get(entityId);
      if (!feature) return;
      handlePinOnMap(feature);
    },
    [featureById, handlePinOnMap],
  );

  const sheetTitle = useMemo(() => {
    if (hasSearchQuery) return `Results for "${normalizedQuery}"`;
    if (hasServerFilter) {
      const parts: string[] = [];
      if (selectedKind) parts.push(labelForEntityKind(selectedKind));
      if (selectedEra) parts.push(selectedEra);
      if (selectedStatus) parts.push(selectedStatus.replace(/[_-]+/g, ' '));
      if (selectedState) parts.push(selectedState);
      return parts.join(' · ') || 'Filtered archive';
    }
    if (spatial.anchor) return placeHeadingName(spatial.anchor);
    if (selectedKind) {
      const match = CATEGORY_LENSES.find((l) => l.id === selectedKind);
      return match ? `${match.label} in the archive` : labelForEntityKind(selectedKind);
    }
    return 'Explore the archive';
  }, [
    hasSearchQuery,
    hasServerFilter,
    normalizedQuery,
    selectedEra,
    selectedKind,
    selectedState,
    selectedStatus,
    spatial.anchor,
  ]);

  const mapReady = loadState.kind === 'ready';

  const sheetCountLabel = useMemo(() => {
    if (isServerSearch) {
      if (search.state.kind === 'browse' || search.state.kind === 'loading') {
        return 'Searching full archive...';
      }
      if (search.state.kind === 'error') return 'Search unavailable';
      if (search.state.kind === 'offline-empty') return 'Offline with no cached results';
      if (search.state.kind === 'empty') return '0 matching records';
      if (search.state.kind === 'results') {
        const loaded = search.state.results.length;
        const total = search.state.totalMatched.toLocaleString('en-US');
        const totalWord = search.state.totalMatched === 1 ? 'record' : 'records';
        if (!mapReady) {
          return `${total} ${totalWord} · map snapshot unavailable`;
        }
        const onMap = matchedServerFeatures?.length ?? 0;
        const listOnly = loaded - onMap;
        if (onMap === 0) {
          return `${total} ${totalWord} · list only (no map pin in loaded results)`;
        }
        return `${total} ${totalWord} · ${onMap} of ${loaded} loaded on map · ${listOnly} list only`;
      }
      return 'Searching full archive...';
    }
    if (loadState.kind === 'loading') return 'Loading archive...';
    if (loadState.kind === 'error') return MAP_FAILURE_COPY[loadState.mode].title;
    return `${listFeatures.length.toLocaleString('en-US')} ${
      listFeatures.length === 1 ? 'record' : 'records'
    } on map`;
  }, [
    isServerSearch,
    listFeatures.length,
    loadState,
    mapReady,
    matchedServerFeatures,
    search.state,
  ]);

  const renderBrowseItem = useCallback(
    ({ item, index }: ListRenderItemInfo<ExploreFeature>) => {
      const sectionHeader = sectionHeadersByIndex?.get(index);
      return (
        <View>
          {sectionHeader ? (
            <View style={styles.alsoHeader}>
              <NavIcon name="place" size={14} color={theme.accent} />
              <Text variant="meta" colorRole="accent" style={styles.alsoHeaderText}>
                {sectionHeader}
              </Text>
            </View>
          ) : null}
          <PlaceCard
            feature={item}
            selected={item.entityId === selectedId}
            distanceLabel={distanceByEntityId?.get(item.entityId)}
            onOpen={onOpenEntity}
            onSelectOnMap={handlePinOnMap}
          />
        </View>
      );
    },
    [
      distanceByEntityId,
      handlePinOnMap,
      onOpenEntity,
      sectionHeadersByIndex,
      selectedId,
      theme.accent,
    ],
  );

  const serverResults = useMemo(
    () => (search.state.kind === 'results' ? search.state.results : []),
    [search.state],
  );

  const renderServerItem = useCallback(
    ({ item, index }: ListRenderItemInfo<SearchResultV1>) => {
      const mapped = featureById.get(item.id);
      const totalMatched =
        search.state.kind === 'results' ? search.state.totalMatched : serverResults.length;
      const hasMore = search.state.kind === 'results' ? search.state.hasMore : false;
      const cardProps = toSearchResultCardProps(item, {
        onPress: onOpenEntity,
        ...(mapped ? { onShowOnMap: handleLocateSearchResult } : {}),
      });
      return (
        <SearchResultCard
          {...cardProps}
          noMapPin={mapReady && !mapped}
          position={{ index, total: totalMatched, partial: hasMore }}
        />
      );
    },
    [
      featureById,
      handleLocateSearchResult,
      mapReady,
      onOpenEntity,
      search.state,
      serverResults.length,
    ],
  );

  const serverFacets = search.state.kind === 'results' ? search.state.facets : undefined;

  return (
    <View style={styles.root} testID="pocket-explore-root">
      <MapScreen
        source={mapSource}
        loadState={loadState}
        onRetry={onRetryMap}
        colorScheme="dark"
        selectedEntityId={selectedId}
        userLocation={spatial.anchor ? [spatial.anchor.lng, spatial.anchor.lat] : null}
        cameraCommand={cameraCommand}
        reduceMotion={reduceMotion}
        showAttribution={false}
        showZoomControls={false}
        onViewportChange={setViewportBbox}
        onFeaturePress={handleFeaturePress}
        accessibilityLabel="Interactive map of documented Black history records"
      />

      <View
        style={[styles.topChrome, { paddingTop: insets.top + space['2'] }]}
        pointerEvents="box-none"
        testID="pocket-explore-chrome"
        onLayout={(event) => {
          const next = Math.ceil(event.nativeEvent.layout.height);
          if (next > 0 && Math.abs(next - chromeHeight) >= 2) {
            setChromeHeight(next);
          }
        }}
      >
        <View
          style={[styles.topChromeInner, isTablet ? styles.tabletFrame : undefined]}
          pointerEvents="box-none"
          testID="pocket-explore-chrome-inner"
        >
          <View style={styles.searchRow}>
            <NightGlassSurface radiusKey="full" style={[styles.searchBar, floatShadow]}>
              <NavIcon name="search" size={17} color={nightStage.ember} />
              <TextInput
                value={query}
                onChangeText={(text) => {
                  setQuery(text);
                  if (text.trim().length > 0 && sheetIndex < 2) {
                    sheetRef.current?.snapToIndex(2);
                  }
                }}
                placeholder="Search the archive..."
                placeholderTextColor={nightStage.paperMuted}
                returnKeyType="search"
                onSubmitEditing={() => Keyboard.dismiss()}
                accessibilityLabel="Search the archive"
                testID="pocket-explore-search-input"
                style={[styles.searchInput, { color: nightStage.paper }]}
              />
              {query.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  onPress={() => {
                    setQuery('');
                    Keyboard.dismiss();
                  }}
                  hitSlop={8}
                  style={styles.clearBtn}
                >
                  <Ionicons name="close-circle" size={18} color={nightStage.paperMuted} />
                </Pressable>
              ) : null}
            </NightGlassSurface>

            <UtilityHeaderButton
              overMap
              onPress={onOpenUtility}
              testID="pocket-explore-utility-button"
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillRow}
            keyboardShouldPersistTaps="handled"
            testID="pocket-explore-pills"
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                spatial.status === 'locating'
                  ? 'Finding your location'
                  : spatial.anchor
                    ? `Near ${placeHeadingName(spatial.anchor)}. Tap to clear.`
                    : 'Near me'
              }
              disabled={spatial.status === 'locating'}
              hitSlop={6}
              onPress={() => {
                void handleLocateNearMe();
              }}
              testID="pocket-explore-near-me"
              style={({ pressed }) => [
                styles.pill,
                floatShadow,
                {
                  backgroundColor: spatial.anchor
                    ? nightStage.ember
                    : pressed
                      ? nightStage.sand
                      : nightStage.ember,
                  borderColor: nightStage.ember,
                },
              ]}
            >
              {spatial.status === 'locating' ? (
                <ActivityIndicator size="small" color={nightStage.ink} />
              ) : (
                <Ionicons
                  name={spatial.anchor ? 'close-circle' : 'locate'}
                  size={15}
                  color={nightStage.ink}
                />
              )}
              <Text
                variant="caption"
                maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                style={[styles.pillText, { color: nightStage.ink }]}
              >
                {spatial.status === 'locating'
                  ? 'Locating...'
                  : spatial.anchor
                    ? placeHeadingName(spatial.anchor)
                    : 'Near me'}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: filtersOpen, selected: activeFacetCount > 0 }}
              accessibilityLabel={
                activeFacetCount > 0
                  ? `Filters (${activeFacetCount} active)`
                  : 'Open archive filters'
              }
              hitSlop={6}
              testID="pocket-explore-filters-toggle"
              onPress={() => {
                triggerSelectionHaptic();
                const next = !filtersOpen;
                setFiltersOpen(next);
                if (next && sheetIndex < 2) {
                  sheetRef.current?.snapToIndex(2);
                }
              }}
              style={({ pressed }) => [
                styles.pill,
                floatShadow,
                {
                  backgroundColor:
                    filtersOpen || activeFacetCount > 0
                      ? nightStage.paper
                      : pressed
                        ? nightStage.glass
                        : nightStage.glassFill,
                  borderColor:
                    filtersOpen || activeFacetCount > 0 ? nightStage.paper : nightStage.glassRim,
                  borderWidth: filtersOpen || activeFacetCount > 0 ? 1.5 : 1,
                },
              ]}
            >
              <Ionicons
                name="options-outline"
                size={15}
                color={filtersOpen || activeFacetCount > 0 ? nightStage.ink : nightStage.sand}
              />
              <Text
                variant="caption"
                maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                style={[
                  styles.pillText,
                  {
                    color: filtersOpen || activeFacetCount > 0 ? nightStage.ink : nightStage.paper,
                  },
                ]}
              >
                {activeFacetCount > 0 ? `Filters (${activeFacetCount})` : 'Filters'}
              </Text>
            </Pressable>

            {CATEGORY_LENSES.map((lens) => {
              const active = selectedKind === lens.id;
              return (
                <Pressable
                  key={lens.label}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`Filter by ${lens.label}`}
                  hitSlop={6}
                  onPress={() => handleSelectKind(lens.id)}
                  testID={`pocket-explore-lens-${lens.id ?? 'all'}`}
                  style={({ pressed }) => [
                    styles.pill,
                    floatShadow,
                    {
                      backgroundColor: active
                        ? nightStage.paper
                        : pressed
                          ? nightStage.glass
                          : nightStage.glassFill,
                      borderColor: active ? nightStage.paper : nightStage.glassRim,
                      borderWidth: active ? 1.5 : 1,
                    },
                  ]}
                >
                  {active ? (
                    <Ionicons
                      name="checkmark"
                      size={14}
                      color={nightStage.ink}
                      accessibilityElementsHidden
                      importantForAccessibility="no"
                    />
                  ) : (
                    <NavIcon name={lens.icon} size={15} selected={false} color={nightStage.sand} />
                  )}
                  <Text
                    variant="caption"
                    maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                    style={[styles.pillText, { color: active ? nightStage.ink : nightStage.paper }]}
                  >
                    {lens.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {sheetIndex < 2 ? (
        <>
          <MapAttribution
            compact
            colorScheme="dark"
            style={[styles.mapAttributionBadge, { top: chromeHeight + space['2'] }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reset map to United States"
            onPress={() => {
              triggerLightImpact();
              setSelectedId(undefined);
              moveCamera({ kind: 'bounds', bounds: US_BOUNDS });
            }}
            style={[styles.resetFab, { top: chromeHeight + space['2'] }]}
          >
            <NightGlassSurface radiusKey="full" style={[styles.resetFabInner, floatShadow]}>
              <Ionicons name="globe-outline" size={18} color={nightStage.paper} />
            </NightGlassSurface>
          </Pressable>
        </>
      ) : null}

      <BottomSheet
        ref={sheetRef}
        index={1}
        snapPoints={SNAP_POINTS}
        topInset={chromeHeight + space['2']}
        onChange={setSheetIndex}
        enablePanDownToClose={false}
        backgroundStyle={[
          styles.sheetBackground,
          { backgroundColor: theme.canvas, borderColor: theme.border },
        ]}
        handleIndicatorStyle={{ backgroundColor: theme.borderControl, width: 40 }}
      >
        <View style={[styles.sheetHeaderBorder, { borderBottomColor: theme.border }]}>
          <View
            style={[styles.sheetHeader, isTablet ? styles.tabletFrame : undefined]}
            testID="pocket-explore-sheet-header"
          >
            <View style={styles.sheetHeaderLeft}>
              <Text variant="title" isHeading numberOfLines={1}>
                {sheetTitle}
              </Text>
              <Text variant="meta" colorRole="inkMuted" testID="pocket-explore-count-label">
                {sheetCountLabel}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={sheetIndex === 2 ? 'Show map' : 'Expand list'}
              hitSlop={6}
              testID="pocket-explore-sheet-toggle"
              onPress={() => {
                triggerLightImpact();
                sheetRef.current?.snapToIndex(sheetIndex === 2 ? 0 : 2);
              }}
              style={[
                styles.sheetTogglePill,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <NavIcon
                name={sheetIndex === 2 ? 'explore' : 'records'}
                size={14}
                color={theme.accent}
              />
              <Text variant="caption" colorRole="accent" style={styles.sheetToggleText}>
                {sheetIndex === 2 ? 'Map' : 'List'}
              </Text>
            </Pressable>
          </View>

          <View style={[styles.sheetMeaningWrap, isTablet ? styles.tabletFrame : undefined]}>
            {!isServerSearch && !spatial.anchor ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.sortRow}
                testID="pocket-explore-sort-row"
              >
                {EXPLORE_SORT_OPTIONS.map((option) => {
                  const active = sortMode === option.id;
                  const displayLabel = active && sortReversed ? option.reversedLabel : option.label;
                  return (
                    <Pressable
                      key={option.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`Sort records by ${displayLabel}`}
                      accessibilityHint={active ? 'Tap again to reverse sort order' : undefined}
                      hitSlop={6}
                      testID={`pocket-explore-sort-${option.id}`}
                      onPress={() => {
                        triggerSelectionHaptic();
                        if (active) {
                          setSortReversed((prev) => !prev);
                        } else {
                          setSortMode(option.id);
                          setSortReversed(false);
                        }
                      }}
                      style={[
                        styles.sortPill,
                        {
                          backgroundColor: active ? theme.ink : theme.surface,
                          borderColor: active ? theme.ink : theme.borderControl,
                        },
                      ]}
                    >
                      <Text
                        variant="caption"
                        style={{
                          color: active ? theme.inverseInk : theme.ink,
                          fontWeight: active ? '600' : '500',
                        }}
                      >
                        {displayLabel}
                      </Text>
                      {active ? (
                        <Ionicons
                          name={sortReversed ? 'arrow-up' : 'arrow-down'}
                          size={12}
                          color={theme.inverseInk}
                          accessibilityElementsHidden
                          importantForAccessibility="no-hide-descendants"
                        />
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            {!isServerSearch &&
            sheetIndex === 2 &&
            query.trim().length === 0 &&
            search.recentSearches.length > 0 ? (
              <View style={styles.recentRow} testID="pocket-explore-recent-searches">
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.sortRow}
                  keyboardShouldPersistTaps="handled"
                >
                  <Text variant="meta" colorRole="inkMuted">
                    Recent:
                  </Text>
                  {search.recentSearches.map((entry) => (
                    <Pressable
                      key={entry.term}
                      accessibilityRole="button"
                      accessibilityLabel={`Search again for ${entry.term}`}
                      hitSlop={6}
                      onPress={() => search.selectRecentSearch(entry.term)}
                      style={[
                        styles.sortPill,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                      ]}
                    >
                      <Text variant="meta" colorRole="ink">
                        {entry.term}
                      </Text>
                    </Pressable>
                  ))}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Clear recent searches"
                    hitSlop={6}
                    onPress={search.clearRecentSearches}
                    style={styles.recentClearBtn}
                  >
                    <Text variant="meta" colorRole="accent">
                      Clear
                    </Text>
                  </Pressable>
                </ScrollView>
              </View>
            ) : null}

            {isServerSearch &&
            search.state.kind === 'results' &&
            search.state.freshness.degraded ? (
              <View
                testID="pocket-explore-offline-notice"
                style={[
                  styles.noticeBanner,
                  { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
                ]}
              >
                <Text variant="meta" colorRole="inkMuted">
                  Showing saved offline results while the archive API is unreachable.
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {filtersOpen ? (
          <View style={isTablet ? styles.tabletFrame : undefined}>
            <ExploreFacetPanel
              allFeatures={allFeatures}
              serverFacets={serverFacets}
              selectedKind={selectedKind}
              selectedEra={selectedEra}
              selectedStatus={selectedStatus}
              selectedState={selectedState}
              onSelectKind={(kind) => setSelectedKind(kind)}
              onSelectEra={(era) => setSelectedEra(era)}
              onSelectStatus={(status) => setSelectedStatus(status)}
              onSelectState={(stateValue) => setSelectedState(stateValue)}
              onResetAll={resetAllFilters}
              onClose={() => setFiltersOpen(false)}
            />
          </View>
        ) : null}

        {isServerSearch ? (
          <BottomSheetFlatList
            data={serverResults}
            keyExtractor={(item: SearchResultV1) => item.id}
            renderItem={renderServerItem}
            contentContainerStyle={[
              styles.sheetListContent,
              isTablet ? styles.tabletFrame : undefined,
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            testID="pocket-explore-sheet-list"
            onEndReachedThreshold={0.4}
            onEndReached={() => {
              if (
                search.state.kind === 'results' &&
                search.state.hasMore &&
                !search.state.loadingMore &&
                !search.state.loadMoreError
              ) {
                search.loadMore();
              }
            }}
            ListFooterComponent={
              search.state.kind === 'results' && search.state.hasMore ? (
                <View style={styles.footerBox}>
                  {search.state.loadMoreError ? (
                    <Text variant="meta" colorRole="inkMuted">
                      {search.state.loadMoreError}
                    </Text>
                  ) : null}
                  {search.state.loadingMore ? (
                    <ActivityIndicator size="small" color={theme.accent} />
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      testID="pocket-explore-load-more"
                      onPress={search.loadMore}
                      style={[
                        styles.footerBtn,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                      ]}
                    >
                      <Text variant="caption" colorRole="accent" style={styles.sheetToggleText}>
                        Load more ({search.state.results.length} of{' '}
                        {search.state.totalMatched.toLocaleString('en-US')})
                      </Text>
                    </Pressable>
                  )}
                </View>
              ) : null
            }
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                {search.state.kind === 'browse' || search.state.kind === 'loading' ? (
                  <ActivityIndicator size="small" color={theme.accent} />
                ) : (
                  <NavIcon name="compass" size={28} color={theme.accent} />
                )}
                <Text variant="bodyEmphasis">
                  {search.state.kind === 'browse' || search.state.kind === 'loading'
                    ? 'Searching the full archive...'
                    : search.state.kind === 'error'
                      ? 'Could not complete search'
                      : search.state.kind === 'offline-empty'
                        ? 'No cached results offline'
                        : 'No matching records found'}
                </Text>
                <Text variant="caption" colorRole="inkMuted" style={styles.emptyText}>
                  {search.state.kind === 'browse' || search.state.kind === 'loading'
                    ? 'Checking mapped and unmapped records.'
                    : search.state.kind === 'error'
                      ? search.state.message
                      : search.state.kind === 'offline-empty'
                        ? 'Reconnect to search the full archive, or clear search to browse the map snapshot.'
                        : 'Try a broader name, place, or clear active filters.'}
                </Text>
                {search.state.kind === 'error' || search.state.kind === 'offline-empty' ? (
                  <Pressable
                    accessibilityRole="button"
                    testID="pocket-explore-retry-search"
                    onPress={search.retry}
                    style={[styles.resetBtn, { backgroundColor: theme.accent }]}
                  >
                    <Text variant="caption" style={{ color: theme.inverseInk, fontWeight: '600' }}>
                      Retry
                    </Text>
                  </Pressable>
                ) : search.state.kind === 'empty' ? (
                  <Pressable
                    accessibilityRole="button"
                    testID="pocket-explore-reset-filters"
                    onPress={resetAllFilters}
                    style={[styles.resetBtn, { backgroundColor: theme.accent }]}
                  >
                    <Text variant="caption" style={{ color: theme.inverseInk, fontWeight: '600' }}>
                      Reset filters
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            }
          />
        ) : (
          <BottomSheetFlatList
            data={visibleBrowseFeatures}
            keyExtractor={(item: ExploreFeature) => item.entityId}
            renderItem={renderBrowseItem}
            contentContainerStyle={[
              styles.sheetListContent,
              isTablet ? styles.tabletFrame : undefined,
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            testID="pocket-explore-sheet-list"
            onEndReachedThreshold={0.5}
            onEndReached={handleLoadMoreBrowse}
            ListHeaderComponent={
              <View style={styles.listMeaningRow}>
                <WhatThisMeans meaningKey="locationPrecision" triggerLabel="About map pins" />
              </View>
            }
            ListFooterComponent={
              hasMoreBrowse ? (
                <View style={styles.footerBox}>
                  <Pressable
                    accessibilityRole="button"
                    testID="pocket-explore-browse-more"
                    onPress={handleLoadMoreBrowse}
                    style={[
                      styles.footerBtn,
                      { backgroundColor: theme.surface, borderColor: theme.border },
                    ]}
                  >
                    <Text variant="caption" colorRole="accent" style={styles.sheetToggleText}>
                      Show more ({visibleBrowseFeatures.length.toLocaleString('en-US')} of{' '}
                      {listFeatures.length.toLocaleString('en-US')})
                    </Text>
                  </Pressable>
                </View>
              ) : null
            }
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <NavIcon name="compass" size={28} color={theme.accent} />
                <Text variant="bodyEmphasis">
                  {loadState.kind === 'loading'
                    ? 'Loading documented records...'
                    : loadState.kind === 'error'
                      ? MAP_FAILURE_COPY[loadState.mode].title
                      : isEmptyViewport
                        ? 'No documented records in this map view'
                        : 'No matching records here'}
                </Text>
                <Text variant="caption" colorRole="inkMuted" style={styles.emptyText}>
                  {loadState.kind === 'error'
                    ? MAP_FAILURE_COPY[loadState.mode].description
                    : isEmptyViewport
                      ? 'Coverage may be missing in this area. Zoom out or browse all U.S. records.'
                      : 'Pan the map or reset filters to browse the national archive.'}
                </Text>
                {loadState.kind === 'error' && onRetryMap ? (
                  <Pressable
                    accessibilityRole="button"
                    testID="pocket-explore-retry-map"
                    onPress={onRetryMap}
                    style={[styles.resetBtn, { backgroundColor: theme.accent }]}
                  >
                    <Text variant="caption" style={{ color: theme.inverseInk, fontWeight: '600' }}>
                      Retry
                    </Text>
                  </Pressable>
                ) : isEmptyViewport ? (
                  <Pressable
                    accessibilityRole="button"
                    testID="pocket-explore-show-all-us"
                    onPress={() => {
                      setViewportBbox(null);
                      moveCamera({ kind: 'bounds', bounds: US_BOUNDS });
                    }}
                    style={[styles.resetBtn, { backgroundColor: theme.accent }]}
                  >
                    <Text variant="caption" style={{ color: theme.inverseInk, fontWeight: '600' }}>
                      Show all U.S. records
                    </Text>
                  </Pressable>
                ) : selectedKind ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={resetAllFilters}
                    style={[styles.resetBtn, { backgroundColor: theme.accent }]}
                  >
                    <Text variant="caption" style={{ color: theme.inverseInk, fontWeight: '600' }}>
                      Reset filters
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            }
          />
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: nightStage.ink,
  },
  tabletFrame: {
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  topChrome: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: Z_LAYER.overlay,
    paddingHorizontal: space['3'],
  },
  topChromeInner: {
    gap: space['2'],
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  searchBar: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: space['3'],
    paddingRight: space['2'],
    gap: space['1'],
  },
  searchInput: {
    flex: 1,
    fontSize: typeScale.body.size,
    paddingVertical: space['2'],
  },
  clearBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingRight: space['4'],
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    minHeight: 36,
    paddingLeft: space['2'],
    paddingRight: space['3'],
    borderRadius: radius.full,
    borderWidth: 1,
  },
  pillText: {
    fontWeight: '600',
  },
  mapAttributionBadge: {
    position: 'absolute',
    left: space['3'],
    bottom: 'auto',
    right: 'auto',
    zIndex: Z_LAYER.mapChrome,
  },
  resetFab: {
    position: 'absolute',
    right: space['3'],
    zIndex: Z_LAYER.mapChrome,
  },
  sheetMeaningWrap: {
    paddingHorizontal: space['4'],
    paddingBottom: space['1'],
    gap: 0,
  },
  resetFabInner: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBackground: {
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sheetHeaderBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space['4'],
    paddingBottom: space['3'],
    gap: space['2'],
  },
  sheetHeaderLeft: {
    flex: 1,
    gap: 2,
  },
  sheetTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sheetToggleText: {
    fontWeight: '600',
  },
  sheetListContent: {
    paddingTop: space['1'],
    paddingBottom: space['12'],
  },
  alsoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    paddingHorizontal: space['4'],
    paddingTop: space['2'],
    paddingBottom: space['2'],
  },
  alsoHeaderText: {
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  card: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 2,
    paddingHorizontal: space['2'],
    paddingVertical: space['1'],
  },
  cardMain: {
    paddingHorizontal: space['2'],
    paddingTop: space['3'],
    paddingBottom: space['1'],
    gap: space['2'],
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space['3'],
  },
  kindBadge: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardHeading: {
    flex: 1,
    gap: 2,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  kindLabel: {
    flex: 1,
    letterSpacing: 0.7,
  },
  distanceChip: {
    paddingHorizontal: space['2'],
    paddingVertical: 1,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  distanceChipText: {
    fontWeight: '700',
  },
  cardBody: {
    lineHeight: 19,
  },
  cardReceiptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
    marginTop: 2,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: space['1'],
  },
  cardActionBtn: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
  },
  cardActionText: {
    fontWeight: '600',
  },
  actionSep: {
    width: StyleSheet.hairlineWidth,
    height: 20,
  },
  emptyBox: {
    alignItems: 'center',
    paddingHorizontal: space['6'],
    paddingVertical: space['8'],
    gap: space['2'],
  },
  emptyText: {
    textAlign: 'center',
  },
  resetBtn: {
    marginTop: space['2'],
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: space['4'],
    paddingVertical: space['2'],
    borderRadius: radius.full,
  },
  footerBox: {
    paddingVertical: space['3'],
    paddingHorizontal: space['4'],
    alignItems: 'center',
    gap: space['2'],
  },
  footerBtn: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: space['4'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  noticeBanner: {
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  listMeaningRow: {
    paddingHorizontal: space['4'],
  },
  recentClearBtn: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: space['2'],
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingBottom: space['2'],
  },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: space['3'],
    paddingVertical: space['1'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
  },
});
