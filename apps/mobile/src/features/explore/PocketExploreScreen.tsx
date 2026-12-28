/**
 * Clean-slate Google Maps / Yelp spatial archive (Tab 1: Explore).
 *
 * Replaces the legacy 3-row floating chrome and "Pull up to browse" peek bar with:
 * - One Night Glass floating search bar (live inline filtering right over the map, never leaving it)
 *   paired with the top-right UtilityHeaderButton (Saved, Memorial, Appearance, Trust).
 * - One horizontal icon-led category & "Near me" pill strip directly beneath the search bar.
 * - Full-bleed live MapLibre Night Stage map with 5,000+ real pins.
 * - Real Gorhom bottom sheet starting at half-height so rich zero-photo-first place cards
 *   (NightCloth motif strip, kind icon, distance pill for exact sites, honest city-level grouping,
 *   evidence shield, and inline bookmarking) are visible right away.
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
import { evidenceLabel } from '@/lib/evidence-words';
import { triggerLightImpact, triggerSelectionHaptic, triggerSuccessHaptic } from '@/lib/haptics';
import type { KindFilterValue } from '@/lib/route-params';
import {
  clearSpatialAnchor,
  hydrateSpatialIfGranted,
  locateNearMe,
  partitionFeaturesByAnchor,
  placeHeadingName,
  useSpatialState,
  zoomForSpatialRadius,
} from '@/lib/spatial';
import {
  CHROME_MAX_FONT_SCALE,
  MIN_TOUCH_TARGET,
  WhatThisMeans,
  NavIcon,
  NightClothStrip,
  NightGlassSurface,
  Text,
  UtilityHeaderButton,
  Z_LAYER,
  navIconForEntityKind,
  nightStage,
  radius,
  space,
  typeScale,
  useConfidenceColors,
  useFloatShadowStyle,
  useLayoutSize,
  useReduceMotion,
  useThemeColors,
  useBackDismiss,
  type NavIconName,
} from '@/ui';

import { toExploreFeatures, toMapFeatureCollection, type ExploreFeature } from './explore-feature';
import { applyFilters } from './explore-filter';
import { exploreStoryMeta } from './explore-story-meta';

export type PocketExploreScreenProps = {
  readonly source: MapFeatureCollection;
  readonly loadState: MapLoadState;
  readonly onRetryMap?: () => void;
  readonly onOpenEntity: (entityId: string) => void;
  readonly onOpenUtility: () => void;
};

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

const SNAP_POINTS = ['16%', '46%', '88%'];

const EXPLORE_QUERY_ALIASES: readonly (readonly [RegExp, string])[] = [
  [/\bg\.?i\.?\s+bill\b/g, 'servicemen readjustment gi bill'],
  [/\bvra\b/g, 'voting rights act'],
  [/\bfha\b/g, 'fair housing act'],
  [/\b13th\b/g, 'thirteenth'],
  [/\b14th\b/g, 'fourteenth'],
  [/\b15th\b/g, 'fifteenth'],
];

function tokenizeExploreQuery(raw: string): readonly string[] {
  let normalized = raw
    .normalize('NFKC')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .trim();
  for (const [pattern, replacement] of EXPLORE_QUERY_ALIASES) {
    normalized = normalized.replace(pattern, replacement);
  }
  return normalized.split(/\s+/).filter(Boolean);
}

const SITED_PRECISIONS = new Set(['exact', 'street', 'address', 'site', 'institution', 'building']);

function isSitedPrecision(precision: string | undefined): boolean {
  return Boolean(precision && SITED_PRECISIONS.has(precision.toLowerCase()));
}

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
  const confidence = useConfidenceColors();
  const { isSaved, toggleSaved } = useReaderLibrary();
  const saved = isSaved('entity', feature.entityId);
  const story = exploreStoryMeta(feature);
  const snippet = feature.properties.oneLineStory?.trim();
  const canNavigate = isSitedPrecision(feature.properties.precision);

  const badgeColors =
    story.confidenceTier === 'high'
      ? confidence.high
      : story.confidenceTier === 'medium'
        ? confidence.medium
        : confidence.low;

  return (
    <View style={styles.cardOuter}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: selected ? theme.surfaceRaised : theme.surface,
            borderColor: selected ? theme.accent : theme.border,
          },
        ]}
      >
        <NightClothStrip kind={feature.kind} height={4} />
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
                  {feature.properties.eraBuckets?.[0]
                    ? ` · ${feature.properties.eraBuckets[0]}`
                    : ''}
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
            <Text
              variant="bodySmall"
              colorRole="inkMuted"
              numberOfLines={2}
              style={styles.cardBody}
            >
              {snippet}
            </Text>
          ) : story.caption ? (
            <Text
              variant="bodySmall"
              colorRole="inkMuted"
              numberOfLines={2}
              style={styles.cardBody}
            >
              {story.caption}
            </Text>
          ) : null}

          <View style={styles.cardReceiptRow}>
            <View
              style={[
                styles.confidencePill,
                { backgroundColor: badgeColors.bg, borderColor: badgeColors.border },
              ]}
            >
              <Ionicons name="shield-checkmark" size={12} color={badgeColors.fg} />
              <Text variant="meta" style={{ color: badgeColors.fg }}>
                {evidenceLabel(story.confidenceTier, story.sourceCount)}
              </Text>
            </View>
            <Text variant="meta" colorRole="inkMuted">
              {canNavigate ? 'Exact site' : 'Area record'}
            </Text>
          </View>
        </Pressable>

        {/* Quick Yelp-style Footer Action Bar (sibling of main card pressable for clean a11y) */}
        <View style={[styles.cardActions, { borderTopColor: theme.border }]}>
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
    </View>
  );
});

export function PocketExploreScreen({
  source,
  loadState,
  onRetryMap,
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

  const [query, setQuery] = useState('');
  const [selectedKind, setSelectedKind] = useState<KindFilterValue | undefined>(undefined);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [viewportBbox, setViewportBbox] = useState<Bbox | null>(null);
  const [sheetIndex, setSheetIndex] = useState(1);
  const [cameraCommand, setCameraCommand] = useState<MapCameraCommand | null>(null);
  const isFocused = useIsFocused();

  const spatial = useSpatialState();

  const hasSearchQuery = query.trim().length > 0;
  const hasBackDismissState =
    isFocused && (sheetIndex === 2 || hasSearchQuery || selectedId !== undefined);

  const handleBackDismiss = useCallback(() => {
    Keyboard.dismiss();
    if (sheetIndex === 2) {
      sheetRef.current?.snapToIndex(1);
      setSheetIndex(1);
      return;
    }
    if (hasSearchQuery) {
      setQuery('');
      return;
    }
    if (selectedId !== undefined) {
      setSelectedId(undefined);
    }
  }, [hasSearchQuery, selectedId, sheetIndex]);

  useBackDismiss(hasBackDismissState, handleBackDismiss);

  // Hydrate previously granted location silently once on mount
  useEffect(() => {
    void hydrateSpatialIfGranted();
  }, []);

  const allFeatures = useMemo(() => toExploreFeatures(source), [source]);

  const filteredFeatures = useMemo(() => {
    const kindFiltered = selectedKind
      ? applyFilters(allFeatures, { kind: selectedKind })
      : allFeatures;
    const tokens = tokenizeExploreQuery(query);
    if (tokens.length === 0) return kindFiltered;
    return kindFiltered.filter((feature) => {
      const p = feature.properties;
      const haystack = [
        feature.label,
        p.oneLineStory,
        p.stateName,
        p.statePostalCode,
        feature.kind,
        ...(p.eraBuckets ?? []),
        ...(p.topicIds ?? []),
      ]
        .filter(Boolean)
        .join(' ')
        .normalize('NFKC')
        .toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    });
  }, [allFeatures, query, selectedKind]);

  const mapSource = useMemo(() => toMapFeatureCollection(filteredFeatures), [filteredFeatures]);

  const { listFeatures, distanceByEntityId, alsoInPlaceStartIndex, alsoInPlaceHeading } =
    useMemo(() => {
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
        const combined = [
          ...partitioned.nearbySited.map((r) => r.feature),
          ...partitioned.alsoInPlace,
        ];
        return {
          listFeatures: combined,
          distanceByEntityId: distanceMap,
          alsoInPlaceStartIndex:
            partitioned.alsoInPlace.length > 0 ? partitioned.nearbySited.length : undefined,
          alsoInPlaceHeading: `Also documented in ${placeHeadingName(spatial.anchor)} · City-level`,
        };
      }

      const trimmed = query.trim();
      const nonSpatialKind = selectedKind === 'invention' || selectedKind === 'law';
      const scoped =
        !trimmed && !nonSpatialKind && viewportBbox
          ? filteredFeatures.filter((f) => insideBbox(f, viewportBbox))
          : filteredFeatures;

      const list = scoped.length > 0 ? scoped : filteredFeatures;
      if (selectedId) {
        const picked = list.find((f) => f.entityId === selectedId);
        if (picked) {
          return {
            listFeatures: [picked, ...list.filter((f) => f.entityId !== selectedId)],
            distanceByEntityId: undefined,
            alsoInPlaceStartIndex: undefined,
            alsoInPlaceHeading: undefined,
          };
        }
      }
      return {
        listFeatures: list,
        distanceByEntityId: undefined,
        alsoInPlaceStartIndex: undefined,
        alsoInPlaceHeading: undefined,
      };
    }, [
      filteredFeatures,
      query,
      selectedId,
      selectedKind,
      spatial.anchor,
      spatial.radiusId,
      viewportBbox,
    ]);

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
      setSelectedKind((prev) => (prev === kind && kind !== undefined ? undefined : kind));
      if (kind === 'invention' || kind === 'law') {
        sheetRef.current?.snapToIndex(2);
      } else if (sheetIndex === 0) {
        sheetRef.current?.snapToIndex(1);
      }
    },
    [sheetIndex],
  );

  const handleFeaturePress = useCallback(
    (entityId: string) => {
      triggerSelectionHaptic();
      setSelectedId(entityId);
      const found = filteredFeatures.find((f) => f.entityId === entityId);
      if (found) {
        moveCamera({
          kind: 'center',
          center: found.coordinates,
          zoom: zoomForLocationPrecision(found.properties.precision),
        });
      }
      sheetRef.current?.snapToIndex(1);
    },
    [filteredFeatures, moveCamera],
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

  const sheetTitle = useMemo(() => {
    if (query.trim()) return `Results for "${query.trim()}"`;
    if (spatial.anchor) return placeHeadingName(spatial.anchor);
    if (selectedKind) {
      const match = CATEGORY_LENSES.find((l) => l.id === selectedKind);
      return match ? `${match.label} in the archive` : 'Archive';
    }
    return 'Explore the archive';
  }, [query, selectedKind, spatial.anchor]);

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<ExploreFeature>) => {
      const showAlsoHeader =
        alsoInPlaceStartIndex !== undefined &&
        index === alsoInPlaceStartIndex &&
        Boolean(alsoInPlaceHeading);

      return (
        <View>
          {showAlsoHeader ? (
            <View style={styles.alsoHeader}>
              <NavIcon name="place" size={14} color={theme.accent} />
              <Text variant="meta" colorRole="accent" style={styles.alsoHeaderText}>
                {alsoInPlaceHeading}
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
      alsoInPlaceHeading,
      alsoInPlaceStartIndex,
      distanceByEntityId,
      handlePinOnMap,
      onOpenEntity,
      selectedId,
      theme.accent,
    ],
  );

  return (
    <View style={styles.root} testID="pocket-explore-root">
      {/* Full-bleed live Night Stage Map */}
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

      {/* Google Maps / Yelp 2-row Floating Chrome: (1) Search bar + Utility, (2) Icon Pills */}
      <View
        style={[styles.topChrome, { paddingTop: insets.top + space['2'] }]}
        pointerEvents="box-none"
        testID="pocket-explore-chrome"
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
                placeholder={`Search ${allFeatures.length > 0 ? allFeatures.length.toLocaleString('en-US') : 'archive'} places, people, laws...`}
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
            {/* 1-tap Near Me pill right at the front of the category row */}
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

      {/* Subtle Floating Reset-to-US Map Button & OSM ODbL Attribution when sheet is lowered */}
      {sheetIndex < 2 ? (
        <>
          <MapAttribution
            compact
            colorScheme="dark"
            style={[styles.mapAttributionBadge, { top: insets.top + 114 }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reset map to United States"
            onPress={() => {
              triggerLightImpact();
              setSelectedId(undefined);
              moveCamera({ kind: 'bounds', bounds: US_BOUNDS });
            }}
            style={[styles.resetFab, { top: insets.top + 114 }]}
          >
            <NightGlassSurface radiusKey="full" style={[styles.resetFabInner, floatShadow]}>
              <Ionicons name="globe-outline" size={18} color={nightStage.paper} />
            </NightGlassSurface>
          </Pressable>
        </>
      ) : null}

      {/* Real Google Maps / Yelp Bottom Sheet showing cards immediately */}
      <BottomSheet
        ref={sheetRef}
        index={1}
        snapPoints={SNAP_POINTS}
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
              <Text variant="meta" colorRole="inkMuted">
                {loadState.kind === 'loading'
                  ? 'Loading archive...'
                  : `${listFeatures.length.toLocaleString('en-US')} ${
                      listFeatures.length === 1 ? 'record' : 'records'
                    }`}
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
            <WhatThisMeans meaningKey="locationPrecision" />
          </View>
        </View>

        <BottomSheetFlatList
          data={listFeatures.slice(0, 120)}
          keyExtractor={(item: ExploreFeature) => item.entityId}
          renderItem={renderItem}
          contentContainerStyle={[
            styles.sheetListContent,
            isTablet ? styles.tabletFrame : undefined,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          testID="pocket-explore-sheet-list"
          ListFooterComponent={
            listFeatures.length > 120 ? (
              <View style={{ paddingVertical: space['3'], alignItems: 'center' }}>
                <Text variant="meta" colorRole="inkMuted">
                  Showing first 120 of {listFeatures.length.toLocaleString('en-US')} records. Search
                  or zoom in to narrow.
                </Text>
              </View>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <NavIcon name="compass" size={28} color={theme.accent} />
              <Text variant="bodyEmphasis">
                {loadState.kind === 'loading'
                  ? 'Loading documented records...'
                  : 'No matching records here'}
              </Text>
              <Text variant="caption" colorRole="inkMuted" style={styles.emptyText}>
                {query.trim()
                  ? 'Try a broader place name, person, or decade.'
                  : 'Pan the map or reset filters to browse the national archive.'}
              </Text>
              {query.trim() || selectedKind ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setQuery('');
                    setSelectedKind(undefined);
                  }}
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
    width: 32,
    height: 32,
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
    paddingBottom: space['3'],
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
    paddingTop: space['3'],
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
  cardOuter: {
    paddingHorizontal: space['3'],
    paddingBottom: space['3'],
  },
  card: {
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  cardMain: {
    padding: space['3'],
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
  confidencePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    paddingHorizontal: space['2'],
    paddingVertical: space['1'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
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
});
