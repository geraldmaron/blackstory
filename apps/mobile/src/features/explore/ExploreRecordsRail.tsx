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
  linesForFontScale,
  NavIcon,
  navIconForEntityKind,
  RecordMeter,
  Text,
  space,
  radius,
  useThemeColors,
  MIN_TOUCH_TARGET,
} from '@/ui';
import { exploreContentInset } from './explore-chrome';
import type { ExploreFeature } from '@/features/explore/explore-feature';
import type { FilterState } from '@/lib/route-params';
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
  onSelect,
}: {
  readonly feature: ExploreFeature;
  readonly selected: boolean;
  /** "3 of 12". The list role does not carry a position on either platform, so the row does. */
  readonly position: string;
  readonly onSelect: (feature: ExploreFeature) => void;
}) {
  const theme = useThemeColors();
  const story = exploreStoryMeta(feature);
  const snippet = feature.properties.oneLineStory?.trim();
  // One line at ordinary text sizes; more once the OS text size makes one line unreadable.
  // See `ui/large-type.ts` — at 3.1x a title in this rail had room for about four characters, so
  // every row rendered as four characters and an ellipsis.
  const { fontScale } = useWindowDimensions();
  const titleLines = linesForFontScale(1, fontScale);
  // The row is one accessible element, so the meter is decorative and the sentence it would have
  // spoken is composed into the row's own label instead.
  const a11yMeta = [story.caption, evidenceMeterLabel(story.confidenceTier, story.sourceCount)]
    .filter(Boolean)
    .join('. ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${feature.label}${a11yMeta ? `. ${a11yMeta}` : ''}${
        selected ? '. Selected' : ''
      }. ${position}`}
      onPress={() => onSelect(feature)}
      style={({ pressed }) => [
        styles.row,
        {
          borderLeftColor: selected ? theme.accent : 'transparent',
          backgroundColor: pressed ? theme.surfaceRaised : theme.surface,
          borderBottomColor: theme.border,
        },
      ]}
    >
      <View
        style={[
          styles.kindGlyph,
          { borderColor: theme.border, backgroundColor: theme.surfaceRaised },
        ]}
      >
        <NavIcon name={navIconForEntityKind(feature.kind)} size={18} selected={selected} />
      </View>
      <View style={styles.rowText}>
        <Text variant="bodyEmphasis" numberOfLines={titleLines} style={styles.rowTitle}>
          {feature.label}
        </Text>
        {story.caption ? (
          <Text variant="caption" colorRole="inkMuted" numberOfLines={titleLines}>
            {story.caption}
          </Text>
        ) : null}
        {snippet ? (
          <Text variant="caption" colorRole="ink" numberOfLines={titleLines}>
            {snippet}
          </Text>
        ) : null}
        {/* The grade in words; the bars beside the row are its glyph. */}
        <Text variant="caption" colorRole="inkMuted">
          {evidenceLabel(story.confidenceTier, story.sourceCount)}
        </Text>
      </View>
      <View style={styles.rowTrailing}>
        {selected ? (
          <Ionicons
            testID="explore-record-selected-mark"
            name="checkmark-circle"
            size={16}
            // Ink-based (not accent/copper): presence of this mark is the selection signal, so
            // it still reads for a viewer who cannot distinguish the copper left rule by hue.
            color={theme.borderStrong}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        ) : null}
        <RecordMeter
          tier={story.confidenceTier}
          {...(story.sourceCount !== undefined ? { sourceCount: story.sourceCount } : {})}
          decorative
        />
        <Ionicons
          name="chevron-forward"
          size={16}
          color={selected ? theme.accent : theme.inkSubtle}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      </View>
    </Pressable>
  );
});

export function ExploreRecordsRail({
  features,
  selectedId,
  scopeLabel = 'Nearby',
  releaseCount,
  filters = {},
  onSelect,
  onUserScroll,
  emptyTitle = 'No places nearby',
  emptyDescription = 'Pan or zoom the map, or clear a filter, to see pins here.',
  testID = 'explore-records-rail',
  onExpandMap,
  onHeaderLayout,
  listHost = 'sheet',
}: ExploreRecordsRailProps) {
  const theme = useThemeColors();
  const headerCount = formatExploreCountLabel({
    inViewCount: features.length,
    releaseCount: releaseCount ?? features.length,
    scopeLabel,
    filters,
  });

  const total = features.length;
  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<ExploreFeature>) => (
      <RecordRow
        feature={item}
        selected={item.entityId === selectedId}
        position={`${index + 1} of ${total}`}
        onSelect={onSelect}
      />
    ),
    [onSelect, selectedId, total],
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
            <Text variant="meta" colorRole="inkMuted" numberOfLines={1}>
              {scopeLabel}
            </Text>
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
              (a11y contract §4) without swallowing the Explore/Close button below
              into one opaque VoiceOver stop — an `accessible` container would make
              the button unreachable in tab order (spec §4). */}
          <View
            style={styles.headerLabel}
            accessible
            accessibilityRole="header"
            accessibilityLabel={headerCount.accessibilityLabel}
          />
          {onExpandMap ? null : (
            <View style={styles.inviteRow}>
              <Ionicons
                name="chevron-up"
                size={14}
                color={theme.accent}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
              <Ionicons
                name="location-outline"
                size={14}
                color={theme.inkMuted}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
              <Text variant="meta" colorRole="inkMuted" style={styles.rowLabel}>
                Pull up for places
              </Text>
            </View>
          )}
          {onExpandMap ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Expand the map"
              accessibilityHint="Hides the filters and this list so the map fills the screen"
              testID="explore-map-expand"
              onPress={onExpandMap}
              style={({ pressed }) => [
                styles.exploreButton,
                { backgroundColor: pressed ? theme.accentGraphic : theme.accent },
              ]}
            >
              <Ionicons
                name="navigate-outline"
                size={16}
                color={theme.inverseInk}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
              <Text variant="meta" style={[styles.rowLabel, { color: theme.inverseInk }]}>
                Expand the map
              </Text>
            </Pressable>
          ) : null}
        </View>
      ),
    [
      headerCount.accessibilityLabel,
      headerCount.railInline,
      listHost,
      onExpandMap,
      onHeaderLayout,
      scopeLabel,
      theme.accent,
      theme.accentGraphic,
      theme.border,
      theme.ink,
      theme.inkMuted,
      theme.inverseInk,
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
  expandGhost: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exploreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    paddingHorizontal: space['3'],
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    flexShrink: 1,
  },
  inviteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    flexShrink: 1,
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    borderLeftWidth: 3,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: exploreContentInset,
    paddingVertical: space['2'],
    minHeight: MIN_TOUCH_TARGET,
  },
  kindGlyph: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  rowTitle: {
    flexShrink: 1,
  },
  rowTrailing: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space['2'],
  },
});
