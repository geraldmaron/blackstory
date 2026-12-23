/**
 * v7 Explore floating chrome over the full-bleed map: Pin Pulse mast (copper count
 * chip + ghost icon affordances). Map dominates first glance — no opaque Surface slab.
 * Copper accent on the count chip and active filters (~10–15% copper budget).
 */
import { useEffect, useRef, useState, type Ref } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import {
  CHROME_MAX_FONT_SCALE,
  Text,
  brandCore,
  space,
  radius,
  themeColors,
  useAnnounceOnChange,
  useFloatShadowStyle,
  useThemeName,
  Z_LAYER,
} from '@/ui';
import { hasActiveFilters, type FilterState } from '@/lib/route-params';
import { SpatialBar } from '@/lib/spatial';
import { useExploreChromeColors } from './explore-chrome';
import { formatExploreCountLabel } from './explore-count-label';
import { activeFilterCount } from './active-filter-chips';
import { shouldShowSparseViewportCoach, SPARSE_VIEWPORT_COACH_COPY } from './sparse-viewport-coach';

const MAST_HEIGHT = 36;
const MAST_PIN_ICON_SIZE = 14;
const MAST_ACTION_ICON_SIZE = 16;
const MAST_ACTION_WIDTH = 36;
const SPATIAL_PILL_HEIGHT = 34;
const SPATIAL_ICON_SIZE = 14;
const MAST_ACTION_HIT_SLOP = { top: 6, bottom: 6, left: 4, right: 4 } as const;
const SPATIAL_PILL_HIT_SLOP = { top: 5, bottom: 5, left: 4, right: 4 } as const;

export type ExploreFloatingChromeProps = {
  /** Viewport-scoped visible count — same source as the records rail list. */
  readonly inViewCount: number;
  /** Full loaded release total (geo-anchored features in the active source). */
  readonly releaseCount: number;
  /** "Nearby" once the map reports a region; "All pinned" before that. */
  readonly scopeLabel: string;
  readonly filters: FilterState;
  readonly showDemoHint?: boolean;
  readonly instrumentsOpen?: boolean;
  readonly onToggleInstruments: () => void;
  readonly onNationalView: () => void;
  readonly onOpenSearch?: () => void;
  /** 1-tap GPS crosshair "Near me" action. */
  readonly onLocateNearMe?: () => void;
  /** Opens the persistent spatial bar for typing a city, state, or ZIP. */
  readonly onOpenSpatialBar?: () => void;
  /** Called after the reader clears the persistent spatial bar. */
  readonly onClearSpatial?: () => void;
  /** True while the persistent spatial bar should stay visible over the map. */
  readonly spatialBarOpen?: boolean;
  /** True while device location is being resolved. */
  readonly spatialLocating?: boolean;
  /** Settled spatial announcement for VoiceOver (null when nothing new to speak). */
  readonly spatialAnnouncement?: string | null;
  /** Reports the mast's laid-out height so the host can offset overlays below it. */
  readonly onLayout?: (event: LayoutChangeEvent) => void;
  /** The instruments toggle, so the host can hand focus back to it when the panel is hidden. */
  readonly instrumentsToggleRef?: Ref<View>;
  /** @deprecated Modal route fallback — prefer in-map instruments panel. */
  readonly onOpenFilters?: () => void;
  /** @deprecated Modal route fallback — prefer in-map instruments panel. */
  readonly onOpenColorKey?: () => void;
};

function MastActionSegment({
  ref,
  icon,
  accessibilityLabel,
  onPress,
  selected,
  badgeCount,
  edge,
  testID,
  chrome,
}: {
  readonly ref?: Ref<View>;
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly accessibilityLabel: string;
  readonly onPress: () => void;
  readonly selected?: boolean;
  readonly badgeCount?: number;
  readonly edge?: 'first' | 'last';
  readonly testID?: string;
  readonly chrome: ReturnType<typeof useExploreChromeColors>;
}) {
  const showBadge = typeof badgeCount === 'number' && badgeCount > 0;
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: Boolean(selected) }}
      onPress={onPress}
      hitSlop={MAST_ACTION_HIT_SLOP}
      testID={testID}
      style={({ pressed }) => [
        styles.actionSegment,
        edge === 'first' ? styles.actionSegmentFirst : null,
        edge === 'last' ? styles.actionSegmentLast : null,
        {
          backgroundColor: selected
            ? chrome.mapGhostActive
            : pressed
              ? chrome.mapGhostPressed
              : 'transparent',
          opacity: pressed ? 0.92 : 1,
        },
      ]}
    >
      <Ionicons
        name={icon}
        size={MAST_ACTION_ICON_SIZE}
        color={selected ? chrome.mapGhostActiveInk : chrome.mapInk}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      {showBadge ? (
        <View
          style={[styles.filterBadge, { backgroundColor: chrome.mapAccent }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          testID={`${testID ?? 'ghost'}-badge`}
        >
          <Text variant="meta" style={[styles.filterBadgeText, { color: chrome.mapBadgeInk }]}>
            {badgeCount > 9 ? '9+' : String(badgeCount)}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Long enough for the filtered list to re-count, short enough to feel like the answer. */
const FILTER_SETTLE_MS = 500;

export function ExploreFloatingChrome({
  inViewCount,
  releaseCount,
  scopeLabel,
  filters,
  showDemoHint = false,
  instrumentsOpen = false,
  onToggleInstruments,
  onNationalView,
  onOpenSearch,
  onLocateNearMe,
  onOpenSpatialBar,
  onClearSpatial,
  spatialBarOpen = false,
  spatialLocating = false,
  spatialAnnouncement = null,
  onLayout,
  instrumentsToggleRef,
}: ExploreFloatingChromeProps) {
  const chrome = useExploreChromeColors();
  const themeName = useThemeName();
  const floatShadow = useFloatShadowStyle();
  const isDark = themeName === 'dark';
  const nearMeBg = isDark ? brandCore.copperPin : chrome.mapGhostActive;
  const nearMePressedBg = isDark ? themeColors.dark.accent : chrome.mapGhostPressed;
  const nearMeInk = isDark ? brandCore.ebonyInk : chrome.mapGhostActiveInk;
  const nearMeBorder = isDark ? brandCore.copperPin : chrome.mapAccent;
  const filtersActive = hasActiveFilters(filters);
  const filterCount = activeFilterCount(filters);
  const countLabel = formatExploreCountLabel({
    inViewCount,
    releaseCount,
    scopeLabel,
    filters,
    showDemoHint,
  });
  const showSparseCoach = shouldShowSparseViewportCoach({ inViewCount, releaseCount });

  // Speak the count once a filter change has settled. The count also moves on every pan, and
  // that must stay silent, so the announcement is keyed to the filters, not to the number.
  const filterKey = JSON.stringify(filters);
  const countSpoken = useRef(countLabel.accessibilityLabel);
  useEffect(() => {
    countSpoken.current = countLabel.accessibilityLabel;
  }, [countLabel.accessibilityLabel]);
  const mountedKey = useRef(filterKey);
  const [settledCount, setSettledCount] = useState<{ key: string; label: string } | null>(null);
  useEffect(() => {
    if (filterKey === mountedKey.current) return;
    mountedKey.current = '';
    const timer = setTimeout(
      () => setSettledCount({ key: filterKey, label: countSpoken.current }),
      FILTER_SETTLE_MS,
    );
    return () => clearTimeout(timer);
  }, [filterKey]);
  useAnnounceOnChange(settledCount?.key === filterKey ? settledCount.label : null);
  useAnnounceOnChange(spatialAnnouncement);

  return (
    <View
      style={styles.overlay}
      pointerEvents="box-none"
      testID="explore-floating-chrome"
      onLayout={onLayout}
    >
      <View style={styles.mastRow} pointerEvents="box-none">
        <View
          style={[
            styles.countChip,
            floatShadow,
            {
              // Solid, like every map control: a map label must not show through the count.
              backgroundColor: chrome.mapGhostBg,
              borderColor: chrome.mapAccent,
            },
          ]}
          accessible
          accessibilityRole="text"
          accessibilityLabel={countLabel.accessibilityLabel}
          testID="explore-mast-count"
        >
          <Ionicons
            name="location"
            size={MAST_PIN_ICON_SIZE}
            color={chrome.mapAccent}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
          {/* Deliberately no `numberOfLines`: this chip shares a fixed-width row
              with the grouped actions pill, so on one line the text box shrinks
              until the release total is truncated away at large Dynamic Type sizes. */}
          <Text
            variant="caption"
            maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
            style={[styles.countInline, { color: chrome.mapAccent }]}
          >
            {countLabel.railInline}
          </Text>
        </View>

        <View
          style={[
            styles.actionsPill,
            floatShadow,
            {
              backgroundColor: chrome.mapGhostBg,
              borderColor: chrome.mapGhostBorder,
            },
          ]}
          testID="explore-mast-actions"
        >
          <MastActionSegment
            icon="search-outline"
            accessibilityLabel="Open search"
            onPress={() => onOpenSearch?.()}
            edge="first"
            testID="explore-chip-search"
            chrome={chrome}
          />
          <View
            style={[styles.actionDivider, { backgroundColor: chrome.mapGhostBorder }]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
          <MastActionSegment
            ref={instrumentsToggleRef}
            icon="options-outline"
            accessibilityLabel={
              instrumentsOpen
                ? 'Hide map instruments'
                : filtersActive
                  ? `Map instruments, ${filterCount} filter${filterCount === 1 ? '' : 's'} active`
                  : 'Open map filters'
            }
            onPress={onToggleInstruments}
            selected={instrumentsOpen || filtersActive}
            badgeCount={filtersActive && !instrumentsOpen ? filterCount : undefined}
            testID="explore-chip-instruments"
            chrome={chrome}
          />
          <View
            style={[styles.actionDivider, { backgroundColor: chrome.mapGhostBorder }]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
          <MastActionSegment
            icon="globe-outline"
            accessibilityLabel="Reset to national view"
            onPress={onNationalView}
            edge="last"
            testID="explore-chip-national"
            chrome={chrome}
          />
        </View>
      </View>

      {spatialBarOpen ? (
        <View style={styles.spatialWrap} pointerEvents="box-none">
          <SpatialBar surface="map" onClear={onClearSpatial} testIDPrefix="explore-spatial-bar" />
        </View>
      ) : onLocateNearMe ? (
        <View style={styles.spatialRow} pointerEvents="box-none" testID="explore-near-me-row">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={spatialLocating ? 'Finding your location' : 'Near me'}
            accessibilityHint="Finds documented history near your current location on this device only"
            disabled={spatialLocating}
            onPress={onLocateNearMe}
            hitSlop={SPATIAL_PILL_HIT_SLOP}
            testID="explore-chip-near-me"
            style={({ pressed }) => [
              styles.spatialPill,
              floatShadow,
              {
                backgroundColor: pressed ? nearMePressedBg : nearMeBg,
                borderColor: nearMeBorder,
              },
            ]}
          >
            {spatialLocating ? (
              <ActivityIndicator size="small" color={nearMeInk} />
            ) : (
              <Ionicons
                name="locate"
                size={SPATIAL_ICON_SIZE}
                color={nearMeInk}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
            )}
            <Text
              variant="caption"
              maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
              style={[styles.spatialLabel, { color: nearMeInk }]}
            >
              {spatialLocating ? 'Locating...' : 'Near me'}
            </Text>
          </Pressable>

          {onOpenSpatialBar ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Find a place"
              accessibilityHint="Opens place search by city, state, or ZIP code"
              onPress={onOpenSpatialBar}
              hitSlop={SPATIAL_PILL_HIT_SLOP}
              testID="explore-chip-find-place"
              style={({ pressed }) => [
                styles.spatialPill,
                floatShadow,
                {
                  backgroundColor: pressed ? chrome.mapGhostPressed : chrome.mapGhostBg,
                  borderColor: chrome.mapGhostBorder,
                },
              ]}
            >
              <Ionicons
                name="location-outline"
                size={SPATIAL_ICON_SIZE}
                color={chrome.mapInkMuted}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
              <Text
                variant="caption"
                maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                style={[styles.spatialSecondaryLabel, { color: chrome.mapInk }]}
              >
                Find a place
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {showSparseCoach ? (
        <View
          style={[
            styles.sparseCoach,
            floatShadow,
            {
              borderColor: chrome.mapGhostBorder,
              backgroundColor: chrome.mapGhostBg,
            },
          ]}
          accessible
          accessibilityRole="text"
          accessibilityLabel={SPARSE_VIEWPORT_COACH_COPY}
          testID="explore-sparse-viewport-coach"
        >
          <Text
            variant="caption"
            numberOfLines={2}
            style={[styles.sparseCoachText, { color: chrome.mapInkMuted }]}
          >
            {SPARSE_VIEWPORT_COACH_COPY}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: space['1'],
    left: 0,
    right: 0,
    zIndex: Z_LAYER.overlay,
    paddingHorizontal: 14,
    gap: 8,
  },
  mastRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  countChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
    minHeight: MAST_HEIGHT,
    justifyContent: 'center',
  },
  countInline: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  actionsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: MAST_HEIGHT,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  actionSegment: {
    width: MAST_ACTION_WIDTH,
    height: MAST_HEIGHT - 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionSegmentFirst: {
    borderTopLeftRadius: radius.full,
    borderBottomLeftRadius: radius.full,
  },
  actionSegmentLast: {
    borderTopRightRadius: radius.full,
    borderBottomRightRadius: radius.full,
  },
  actionDivider: {
    width: StyleSheet.hairlineWidth,
    height: 18,
  },
  sparseCoach: {
    alignSelf: 'flex-start',
    maxWidth: '88%',
    paddingHorizontal: space['3'],
    paddingVertical: space['1'],
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  spatialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  spatialPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: SPATIAL_PILL_HEIGHT,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  spatialLabel: {
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  spatialSecondaryLabel: {
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '500',
    letterSpacing: 0.1,
  },
  spatialWrap: {},
  sparseCoachText: {
    letterSpacing: 0.2,
  },
  filterBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 15,
    height: 15,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  filterBadgeText: {
    fontSize: 11,
    lineHeight: 13,
    letterSpacing: 0,
  },
});
