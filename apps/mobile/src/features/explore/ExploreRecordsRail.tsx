/**
 * Explore records rail — Pin Pulse browse list: kind glyph, title, one caption
 * (where · era). Selection draws a copper left rule plus a persistent, ink-colored
 * checkmark mark, so which row is selected reads by shape/presence rather than by
 * color perception — copper is never the only selection signal. The list owns scroll:
 * `BottomSheetFlatList` inside the phone sheet, a plain `FlatList` in the wide layout's
 * side rail, where there is no sheet to hand the gesture to (`listHost`).
 */
import { memo, useCallback, useMemo } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { BottomSheetFlatList } from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import { evidenceLabel, evidenceMeterLabel } from '@/lib/evidence-words';

import {
  Accent,
  linesForFontScale,
  NavIcon,
  navIconForEntityKind,
  NightClothStrip,
  resolveFontFamily,
  Text,
  space,
  radius,
  useThemeColors,
  MIN_TOUCH_TARGET,
} from '@/ui';
import { useReaderLibrary } from '@/features/saved';
import { triggerLightImpact } from '@/lib/haptics';
import { exploreContentInset } from './explore-chrome';
import type { ExploreFeature } from '@/features/explore/explore-feature';
import type { FilterState } from '@/lib/route-params';
import type { SpatialAnchor } from '@/lib/spatial';
import { exploreStoryMeta } from './explore-story-meta';
import { formatExploreCountLabel } from './explore-count-label';

export type ExploreRecordsRailProps = {
  /** Reports the header's laid-out height so the sheet can size its peek detent to it. */
  readonly onHeaderLayout?: (height: number) => void;
  readonly features: readonly ExploreFeature[];
  readonly selectedId?: string;
  /** "Nearby" once the map reports a region; "All pinned" before that. */
  readonly scopeLabel?: string;
  /** Full loaded release total for dual count copy when viewport-scoped. */
  readonly releaseCount?: number;
  readonly filters?: FilterState;
  /** Active in-memory spatial anchor (device GPS or geocoded place). */
  readonly spatialAnchor?: SpatialAnchor | null;
  /** Formatted numeric mileage strictly for sited records (`site`/`campus`/`neighborhood`). */
  readonly distanceByEntityId?: ReadonlyMap<string, string>;
  /** Spoken distance phrase strictly for sited records (VoiceOver). */
  readonly distanceA11yByEntityId?: ReadonlyMap<string, string>;
  /** Index in `features` where city/county `alsoInPlace` rows begin (no mileage). */
  readonly alsoInPlaceStartIndex?: number;
  /** Heading for city/county rows: `"Also on the record in [Place]"`. */
  readonly alsoInPlaceHeading?: string;
  /** Optional precision-honest note when no sited records match within the chosen radius. */
  readonly nearbyEmptyNote?: string;
  readonly onSelect: (feature: ExploreFeature) => void;
  readonly onUserScroll?: () => void;
  readonly emptyTitle?: string;
  readonly emptyDescription?: string;
  readonly testID?: string;
  /**
   * Enters the immersive map posture. Omitted while the map is already immersive — the sheet is
   * collapsed toward peek and the floating control at the top is the way back, not this list.
   */
  readonly onExpandMap?: () => void;
  /**
   * Raises or toggles the phone bottom sheet when the reader taps the peek header invitation.
   */
  readonly onExpandSheet?: () => void;
  /**
   * Which list this rail scrolls with.
   *
   * `'sheet'` (the default) uses `BottomSheetFlatList`, which hands its scroll gesture to the
   * gorhom sheet so dragging the list at the top of its range moves the sheet instead. That
   * component reads the sheet's context and cannot be mounted outside one.
   *
   * `'plain'` uses a bare `FlatList`, for the wide layout where the rail is a pane beside the
   * map rather than a sheet over it, and there is no sheet for a gesture to hand off to.
   */
  readonly listHost?: 'sheet' | 'plain';
};

const RecordRow = memo(function RecordRow({
  feature,
  selected,
  position,
  distanceLabel,
  distanceA11y,
  onSelect,
}: {
  readonly feature: ExploreFeature;
  readonly selected: boolean;
  /** "3 of 12". The list role does not carry a position on either platform, so the row does. */
  readonly position: string;
  /** Numeric mileage for sited records only (`site`/`campus`/`neighborhood`). */
  readonly distanceLabel?: string;
  /** Spoken mileage for VoiceOver on sited records only. */
  readonly distanceA11y?: string;
  readonly onSelect: (feature: ExploreFeature) => void;
}) {
  const theme = useThemeColors();
  const { isSaved, toggleSaved } = useReaderLibrary();
  const saved = isSaved('entity', feature.entityId);
  const story = exploreStoryMeta(feature);
  const snippet = feature.properties.oneLineStory?.trim();
  // One line at ordinary text sizes; more once the OS text size makes one line unreadable.
  // See `ui/large-type.ts` — at 3.1x a title in this rail had room for about four characters, so
  // every row rendered as four characters and an ellipsis.
  const { fontScale } = useWindowDimensions();
  const titleLines = linesForFontScale(1, fontScale);
  // The row is one accessible element, so the meter is decorative and the sentence it would have
  // spoken is composed into the row's own label instead.
  const a11yMeta = [
    distanceA11y,
    story.caption,
    evidenceMeterLabel(story.confidenceTier, story.sourceCount),
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <View style={styles.cardWrap}>
      <View
        style={[
          styles.rowCard,
          {
            borderColor: selected ? theme.accent : theme.border,
            backgroundColor: theme.surface,
          },
        ]}
      >
        <NightClothStrip kind={feature.kind} height={3} />
        <View style={styles.rowContainer}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${feature.label}${a11yMeta ? `. ${a11yMeta}` : ''}${
              selected ? '. Selected' : ''
            }. ${position}`}
            onPress={() => onSelect(feature)}
            style={({ pressed }) => [
              styles.rowInner,
              {
                backgroundColor: pressed ? theme.surfaceRaised : 'transparent',
              },
            ]}
          >
            <View
              style={[
                styles.kindGlyph,
                {
                  borderColor: selected ? theme.accent : theme.border,
                  borderWidth: 1,
                  backgroundColor: theme.surfaceRaised,
                },
              ]}
              testID="explore-record-kind-tile"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <NavIcon
                name={navIconForEntityKind(feature.kind)}
                size={16}
                color={theme.accent}
                selected={selected}
              />
            </View>
            <View style={styles.rowText}>
              <View style={styles.rowTitleLine}>
                <Text variant="bodyEmphasis" numberOfLines={titleLines} style={styles.rowTitle}>
                  {feature.label}
                </Text>
                {distanceLabel ? (
                  <View
                    style={[
                      styles.distancePill,
                      { borderColor: theme.accent, backgroundColor: theme.surfaceRaised },
                    ]}
                    testID="explore-record-distance"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                  >
                    <Text variant="meta" colorRole="accent" style={styles.distanceText}>
                      {distanceLabel}
                    </Text>
                  </View>
                ) : null}
              </View>
              {story.caption ? (
                <Text
                  variant="caption"
                  colorRole="inkMuted"
                  numberOfLines={titleLines}
                  style={styles.rowMeta}
                >
                  {story.caption}
                </Text>
              ) : null}
              {snippet ? (
                <Text
                  variant="caption"
                  colorRole="ink"
                  numberOfLines={titleLines}
                  style={styles.rowSummary}
                >
                  {snippet}
                </Text>
              ) : null}
              <View style={styles.evidenceLine} testID="explore-record-evidence-line">
                <Ionicons
                  name="shield-checkmark-outline"
                  size={12}
                  color={theme.accent}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
                <Text
                  variant="caption"
                  colorRole="inkMuted"
                  numberOfLines={titleLines}
                  style={styles.rowMeta}
                >
                  {evidenceLabel(story.confidenceTier, story.sourceCount)}
                </Text>
              </View>
            </View>
            {selected ? (
              <Ionicons
                testID="explore-record-selected-mark"
                name="checkmark-circle"
                size={16}
                color={theme.borderStrong}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
            ) : null}
          </Pressable>
          <View style={styles.rowTrailing}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={saved ? 'Remove from Saved' : 'Save record'}
              hitSlop={8}
              onPress={() => {
                triggerLightImpact();
                toggleSaved({
                  id: feature.entityId,
                  kind: 'entity',
                  title: feature.label,
                  subtitle: story.caption || undefined,
                  route: `/entity/${encodeURIComponent(feature.entityId)}`,
                });
              }}
              style={[
                styles.bookmarkButton,
                { backgroundColor: theme.surfaceSunken },
              ]}
            >
              <NavIcon
                name="bookmark"
                size={15}
                selected={saved}
                color={saved ? theme.accent : theme.inkMuted}
              />
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
});

export function ExploreRecordsRail({
  features,
  selectedId,
  scopeLabel = 'Nearby',
  releaseCount,
  filters = {},
  spatialAnchor = null,
  distanceByEntityId,
  distanceA11yByEntityId,
  alsoInPlaceStartIndex,
  alsoInPlaceHeading,
  nearbyEmptyNote,
  onSelect,
  onUserScroll,
  emptyTitle = 'No places nearby',
  emptyDescription = 'Pan or zoom the map, or clear a filter, to see pins here.',
  testID = 'explore-records-rail',
  onExpandMap,
  onExpandSheet,
  onHeaderLayout,
  listHost = 'sheet',
}: ExploreRecordsRailProps) {
  const theme = useThemeColors();
  const { fontScale } = useWindowDimensions();
  const headerLines = linesForFontScale(1, fontScale);
  const headerCount = formatExploreCountLabel({
    inViewCount: features.length,
    releaseCount: releaseCount ?? features.length,
    scopeLabel,
    filters,
  });

  const total = features.length;
  const placesSummary =
    total === 0
      ? 'No places'
      : `${total.toLocaleString('en-US')} ${total === 1 ? 'place' : 'places'}`;
  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<ExploreFeature>) => {
      const distanceLabel = distanceByEntityId?.get(item.entityId);
      const distanceA11y = distanceA11yByEntityId?.get(item.entityId);
      const showAlsoHeader =
        alsoInPlaceStartIndex !== undefined &&
        index === alsoInPlaceStartIndex &&
        Boolean(alsoInPlaceHeading);

      const row = (
        <RecordRow
          feature={item}
          selected={item.entityId === selectedId}
          position={`${index + 1} of ${total}`}
          distanceLabel={distanceLabel}
          distanceA11y={distanceA11y}
          onSelect={onSelect}
        />
      );

      if (!showAlsoHeader) return row;

      return (
        <View>
          {nearbyEmptyNote && alsoInPlaceStartIndex === 0 ? (
            <View
              style={[
                styles.sectionDivider,
                { borderBottomColor: theme.border, backgroundColor: theme.surface },
              ]}
              testID="explore-nearby-empty-note"
            >
              <Text variant="caption" colorRole="inkMuted">
                {nearbyEmptyNote}
              </Text>
            </View>
          ) : null}
          <View
            style={[
              styles.sectionDivider,
              styles.alsoSectionHeader,
              {
                borderTopWidth: alsoInPlaceStartIndex && alsoInPlaceStartIndex > 0 ? 1 : 0,
                borderTopColor: theme.border,
                borderBottomColor: theme.border,
                backgroundColor: theme.surfaceRaised,
              },
            ]}
            accessible
            accessibilityRole="header"
            testID="explore-also-in-place-header"
          >
            <Ionicons
              name="location-outline"
              size={13}
              color={theme.accent}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
            <Text variant="meta" colorRole="ink" style={styles.sectionDividerText}>
              {alsoInPlaceHeading}
            </Text>
          </View>
          {row}
        </View>
      );
    },
    [
      alsoInPlaceHeading,
      alsoInPlaceStartIndex,
      distanceA11yByEntityId,
      distanceByEntityId,
      nearbyEmptyNote,
      onSelect,
      selectedId,
      theme.accent,
      theme.border,
      theme.surface,
      theme.surfaceRaised,
      total,
    ],
  );

  const listHeader = useMemo(
    () =>
      listHost === 'plain' ? (
        /*
         * Pane header. The sheet header below cannot be reused here: its whole job is to be
         * the one thing visible at the peek detent, so it spends its width on a pull-up
         * invitation and a full-bleed copper "Expand the map". A pane does not pull up, and
         * that button is the least important control in a rail that is already open — as the
         * loudest thing in it, it was reading as the rail's title.
         *
         * So the pane states what the list is showing (the count the sheet leaves to the
         * floating mast, which a pane reader should not have to look across the window for)
         * and demotes expanding to a ghost square beside it.
         */
        <View
          style={[styles.header, { borderBottomColor: theme.border }]}
          onLayout={(event) => onHeaderLayout?.(event.nativeEvent.layout.height)}
        >
          <View
            style={styles.paneHeaderText}
            accessible
            accessibilityRole="header"
            accessibilityLabel={headerCount.accessibilityLabel}
          >
            <View style={styles.scopeLabelRow}>
              {spatialAnchor ? (
                <Ionicons
                  name="locate"
                  size={13}
                  color={theme.accent}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              ) : null}
              <Text
                variant="meta"
                colorRole={spatialAnchor ? 'accent' : 'inkMuted'}
                numberOfLines={1}
                style={styles.rowLabel}
              >
                {spatialAnchor ? `Nearby · ${spatialAnchor.label}` : scopeLabel}
              </Text>
            </View>
            <Text variant="bodyEmphasis" numberOfLines={1}>
              {headerCount.railInline}
            </Text>
          </View>
          {onExpandMap ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Expand the map"
              accessibilityHint="Hides this list so the map fills the window"
              testID="explore-map-expand"
              onPress={onExpandMap}
              style={({ pressed }) => [
                styles.expandGhost,
                {
                  borderColor: theme.border,
                  backgroundColor: pressed ? theme.surfacePressed : theme.surfaceRaised,
                },
              ]}
            >
              <Ionicons
                name="expand-outline"
                size={18}
                color={theme.ink}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View
          style={[styles.header, { borderBottomColor: theme.border }]}
          onLayout={(event) => onHeaderLayout?.(event.nativeEvent.layout.height)}
        >
          {/* Carries the count/scope label as its own accessible "header" landmark
              (a11y contract §4) without swallowing the controls below
              into one opaque VoiceOver stop — an `accessible` container would make
              the buttons unreachable in tab order (spec §4). */}
          <View
            style={styles.headerLabel}
            accessible
            accessibilityRole="header"
            accessibilityLabel={headerCount.accessibilityLabel}
          />
          <Pressable
            testID="explore-sheet-expand"
            accessibilityRole="button"
            accessibilityLabel="Pull up for places"
            accessibilityHint="Opens the list of places on the map"
            onPress={onExpandSheet}
            style={({ pressed }) => [
              styles.peekInviteButton,
              pressed && onExpandSheet ? { backgroundColor: theme.surfacePressed } : null,
            ]}
          >
            <Ionicons
              name="chevron-up"
              size={16}
              color={theme.accent}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
            <View style={styles.peekInviteText}>
              {spatialAnchor ? (
                <>
                  <Text variant="bodyEmphasis" numberOfLines={headerLines} style={styles.rowLabel}>
                    {placesSummary}
                  </Text>
                  <Text
                    variant="meta"
                    colorRole="accent"
                    numberOfLines={headerLines}
                    style={styles.rowLabel}
                  >
                    {`Nearby · ${spatialAnchor.label}`}
                  </Text>
                </>
              ) : (
                <>
                  <Text
                    variant="title"
                    isHeading={false}
                    numberOfLines={headerLines}
                    style={[styles.rowLabel, styles.peekBrandHeadline]}
                  >
                    History, pinned to <Accent>place.</Accent>
                  </Text>
                  <Text
                    variant="caption"
                    colorRole="inkMuted"
                    numberOfLines={linesForFontScale(2, fontScale, 2)}
                    style={styles.rowLabel}
                  >
                    {total > 0
                      ? `${placesSummary} of Black American history · Pull up to browse`
                      : 'A sourced archive of Black American history'}
                  </Text>
                </>
              )}
            </View>
          </Pressable>
          {onExpandMap ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Expand the map"
              accessibilityHint="Hides the filters and this list so the map fills the screen"
              testID="explore-map-expand"
              onPress={onExpandMap}
              style={({ pressed }) => [
                styles.fullMapButton,
                {
                  backgroundColor: pressed ? theme.surfacePressed : 'transparent',
                },
              ]}
            >
              <Ionicons
                name="expand-outline"
                size={18}
                color={theme.inkMuted}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
            </Pressable>
          ) : null}
        </View>
      ),
    [
      headerCount.accessibilityLabel,
      headerCount.railInline,
      fontScale,
      headerLines,
      total,
      listHost,
      onExpandMap,
      onExpandSheet,
      onHeaderLayout,
      placesSummary,
      scopeLabel,
      spatialAnchor,
      theme.accent,
      theme.border,
      theme.ink,
      theme.inkMuted,
      theme.surfacePressed,
      theme.surfaceRaised,
    ],
  );

  const listEmpty = useMemo(
    () => (
      <View testID="explore-records-empty" style={styles.emptyWrap}>
        <View
          style={[
            styles.emptyGlyph,
            { borderColor: theme.border, backgroundColor: theme.surfaceRaised },
          ]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Ionicons name="map-outline" size={22} color={theme.inkMuted} />
        </View>
        <Text variant="title" style={styles.emptyTitle}>
          {emptyTitle}
        </Text>
        <Text variant="body" colorRole="inkMuted" style={styles.emptyDescription}>
          {emptyDescription}
        </Text>
      </View>
    ),
    [emptyDescription, emptyTitle, theme.border, theme.inkMuted, theme.surfaceRaised],
  );

  // Both take the same props for everything this rail passes; the cast picks one call
  // signature so `keyExtractor`'s item stays typed instead of widening to `any`.
  const List = (
    listHost === 'plain' ? FlatList : BottomSheetFlatList
  ) as typeof FlatList<ExploreFeature>;

  return (
    <List
      style={styles.root}
      testID={testID}
      accessibilityRole="list"
      accessibilityLabel="Places visible on the map"
      data={features}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      ListHeaderComponent={listHeader}
      ListEmptyComponent={listEmpty}
      onScrollBeginDrag={onUserScroll}
      keyboardShouldPersistTaps="handled"
      initialNumToRender={12}
      windowSize={7}
    />
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
    paddingHorizontal: exploreContentInset,
    paddingVertical: space['2'],
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: MIN_TOUCH_TARGET,
  },
  // Zero-size: exists only to carry the "header" a11y role/label without
  // taking layout space or intercepting touches.
  headerLabel: {
    position: 'absolute',
    width: 0,
    height: 0,
  },
  paneHeaderText: {
    flexShrink: 1,
    gap: space['1'],
  },
  scopeLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  expandGhost: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  peekInviteButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    paddingVertical: space['1'],
    paddingRight: space['2'],
    minWidth: 0,
  },
  peekInviteText: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  peekBrandHeadline: {
    fontFamily: resolveFontFamily('editorial', '500'),
    fontWeight: '500',
    letterSpacing: -0.25,
  },
  fullMapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    paddingHorizontal: space['2'],
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    flexShrink: 0,
  },
  // Mono labels sit in a row beside fixed-size icons. Without `flexShrink` the
  // text box keeps its full intrinsic width at accessibility content sizes and
  // runs off the right edge instead of wrapping ("Pull up for places" lost its
  // last word off-screen at accessibility-extra-large).
  rowLabel: {
    flexShrink: 1,
  },
  emptyWrap: {
    flexGrow: 1,
    minHeight: 120,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: exploreContentInset,
    paddingVertical: space['4'],
    gap: space['2'],
  },
  emptyGlyph: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space['1'],
  },
  emptyTitle: {
    textAlign: 'center',
  },
  emptyDescription: {
    textAlign: 'center',
  },
  cardWrap: {
    paddingHorizontal: exploreContentInset,
    paddingVertical: space['1'],
  },
  rowCard: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  rowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: space['3'],
  },
  rowInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['3'],
    paddingLeft: space['3'],
    paddingRight: space['2'],
    paddingVertical: space['3'],
    minHeight: MIN_TOUCH_TARGET,
  },
  bookmarkButton: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kindGlyph: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rowText: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  rowTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  rowTitle: {
    flex: 1,
    flexShrink: 1,
    fontSize: 15,
    lineHeight: 20,
  },
  rowSummary: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  rowMeta: {
    fontSize: 11.5,
    lineHeight: 15,
    flexShrink: 1,
  },
  evidenceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  distancePill: {
    paddingHorizontal: space['2'],
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
    flexShrink: 0,
  },
  distanceText: {
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
    fontSize: 12,
    lineHeight: 16,
  },
  sectionDivider: {
    paddingHorizontal: exploreContentInset,
    paddingVertical: space['2'],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  alsoSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionDividerText: {
    letterSpacing: 0.4,
    flexShrink: 1,
  },
  rowTrailing: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space['2'],
  },
});
