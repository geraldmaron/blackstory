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
  type ViewStyle,
} from 'react-native';
import {
  CHROME_MAX_FONT_SCALE,
  Text,
  brandCore,
  space,
  radius,
  MIN_TOUCH_TARGET,
  themeColors,
  useAnnounceOnChange,
  useFloatShadowStyle,
  useThemeName,
  Z_LAYER,
} from '@/ui';
import { hasActiveFilters, type FilterState } from '@/lib/route-params';
import { SpatialBar } from '@/lib/spatial';
import { exploreContentInset, useExploreChromeColors } from './explore-chrome';
import { formatExploreCountLabel } from './explore-count-label';
import { activeFilterCount } from './active-filter-chips';
import { shouldShowSparseViewportCoach, SPARSE_VIEWPORT_COACH_COPY } from './sparse-viewport-coach';

const ICON_SIZE = 18;
const GHOST_SIZE = MIN_TOUCH_TARGET;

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

function GhostIconButton({
  ref,
  icon,
  accessibilityLabel,
  onPress,
  selected,
  badgeCount,
  testID,
  chrome,
  floatShadow,
}: {
  readonly ref?: Ref<View>;
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly accessibilityLabel: string;
  readonly onPress: () => void;
  readonly selected?: boolean;
  readonly badgeCount?: number;
  readonly testID?: string;
  readonly chrome: ReturnType<typeof useExploreChromeColors>;
  readonly floatShadow: ViewStyle;
}) {
  const showBadge = typeof badgeCount === 'number' && badgeCount > 0;
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: Boolean(selected) }}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.ghostBtn,
        floatShadow,
        {
          backgroundColor: selected
            ? chrome.mapGhostActive
            : pressed
              ? chrome.mapGhostPressed
              : chrome.mapGhostBg,
          borderColor: selected ? chrome.mapAccent : chrome.mapGhostBorder,
          opacity: pressed ? 0.92 : 1,
        },
      ]}
    >
      <Ionicons
        name={icon}
        size={ICON_SIZE}
        color={selected ? chrome.mapGhostActiveInk : chrome.mapInk}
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
            size={ICON_SIZE}
            color={chrome.mapAccent}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
          {/* Deliberately no `numberOfLines`: this chip shares a fixed-width row
              with four icon buttons that do not scale, so on one line the text
              box shrinks until the release total is truncated away ("4,154 /
              4,161" reads "4,154 /..." at accessibility-extra-large and
              "4,154..." one size up) — dropping the very number the chip exists
              to show (explore-count-label.ts). Wrapping trades a taller chip for
              keeping both counts at every Dynamic Type size. */}
          <Text
            variant="caption"
            maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
            style={[styles.countInline, { color: chrome.mapAccent }]}
          >
            {countLabel.railInline}
          </Text>
        </View>

        <View style={styles.actions}>
          <GhostIconButton
            icon="search-outline"
            accessibilityLabel="Open search"
            onPress={() => onOpenSearch?.()}
            testID="explore-chip-search"
            chrome={chrome}
            floatShadow={floatShadow}
          />
          <GhostIconButton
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
            floatShadow={floatShadow}
          />
          <GhostIconButton
            icon="globe-outline"
            accessibilityLabel="Reset to national view"
            onPress={onNationalView}
            testID="explore-chip-national"
            chrome={chrome}
            floatShadow={floatShadow}
          />
        </View>
      </View>

      {spatialBarOpen ? (
        <View style={styles.spatialWrap} pointerEvents="box-none">
          <SpatialBar surface="map" onClear={onClearSpatial} testIDPrefix="explore-spatial-bar" />
        </View>
      ) : onLocateNearMe ? (
        <View style={styles.nearMeRow} pointerEvents="box-none" testID="explore-near-me-row">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={spatialLocating ? 'Finding your location' : 'Near me'}
            accessibilityHint="Finds documented history near your current location on this device only"
            disabled={spatialLocating}
            onPress={onLocateNearMe}
            testID="explore-chip-near-me"
            style={({ pressed }) => [
              styles.nearMePill,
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
                size={16}
                color={nearMeInk}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
            )}
            <Text
              variant="caption"
              maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
              style={[styles.nearMeLabel, { color: nearMeInk }]}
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
              testID="explore-chip-find-place"
              style={({ pressed }) => [
                styles.nearMePill,
                floatShadow,
                {
                  backgroundColor: pressed ? chrome.mapGhostPressed : chrome.mapGhostBg,
                  borderColor: chrome.mapGhostBorder,
                },
              ]}
            >
              <Ionicons
                name="location-outline"
                size={16}
                color={chrome.mapInkMuted}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
              <Text
                variant="caption"
                maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                style={{ color: chrome.mapInk }}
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
    paddingHorizontal: exploreContentInset,
  },
  mastRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
    minHeight: MIN_TOUCH_TARGET,
  },
  countChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    flexShrink: 1,
    paddingHorizontal: space['3'],
    paddingVertical: space['1'],
    borderRadius: radius.sm,
    borderWidth: 1,
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
  },
  countInline: {
    letterSpacing: 0.3,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  sparseCoach: {
    marginTop: space['2'],
    alignSelf: 'flex-start',
    maxWidth: '88%',
    paddingHorizontal: space['3'],
    paddingVertical: space['1'],
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  nearMeRow: {
    marginTop: space['2'],
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: space['2'],
  },
  nearMePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    paddingVertical: space['1'],
    borderRadius: radius.full,
    borderWidth: 1,
  },
  nearMeLabel: {
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  spatialWrap: {
    marginTop: space['2'],
  },
  sparseCoachText: {
    letterSpacing: 0.2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  ghostBtn: {
    width: GHOST_SIZE,
    height: GHOST_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  filterBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 16,
    height: 16,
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
