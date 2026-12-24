/**
 * Explore entity preview (Pin Pulse story card): kind glyph, clear title hierarchy, story line,
 * meta chips (where / era / evidence), linked theme hooks, and Open place. Hosted by the Explore
 * sheet. Drives assistive-tech focus on selection change.
 *
 * Evidence is the shared meter plus the shared label, not a "High confidence" chip beside a
 * "3 claims" chip. The header block is `accessible` with one composed label, so the meter is
 * decorative here and the sentence rides in `factsSummary`.
 *
 * "Cited in" mirrors web's `RecordSheet` group of the same name, including its rule: it renders
 * only when a story actually cites this record. Most of the catalog has no long-form written
 * about it yet, and a permanent empty heading would read as a gap in the archive rather than as
 * the ordinary state of a record no story has reached.
 */
import { useEffect } from 'react';
import {
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Button,
  linesForFontScale,
  NavIcon,
  navIconForEntityKind,
  RecordMeter,
  Text,
  useAccessibilityFocus,
  useThemeColors,
  space,
  radius,
  MIN_TOUCH_TARGET,
} from '@/ui';
import { ExploreChromeFrame, exploreContentInset } from './explore-chrome';
import { exploreRecordFacts } from './explore-preview-facts';
import { exploreStoryMeta } from './explore-story-meta';
import { featureMetaLine, type PreviewMetaFeature } from './explore-meta';
import { kindFamilyEncodingFor, isKnownMapKindFamily } from '@/features/map/kind-encoding';
import type { MapFeatureStoryCitation } from '@/features/map/demoMapSource';
import { recordKindLabel } from '@/features/record-facts/record-facts';
import { openExternalMaps, supportsWalkingDirections } from '@/features/entity/maps-handoff';
import { triggerLightImpact } from '@/lib/haptics';

export type EntityPreviewPreviewFeature = PreviewMetaFeature & {
  readonly entityId: string;
  readonly label: string;
  /** Redacted [lng, lat] from the map source when available for external maps hand-off. */
  readonly coordinates?: readonly [number, number];
  readonly properties: PreviewMetaFeature['properties'] & {
    readonly oneLineStory?: string;
    readonly evidenceCount?: number;
    readonly confidenceTier?: string;
    readonly kindFamily?: string;
    readonly topicTags?: readonly string[];
    readonly topicIds?: readonly string[];
    readonly status?: string;
    readonly citingStories?: readonly MapFeatureStoryCitation[];
  };
};

export type EntityPreviewSheetProps = {
  readonly feature: EntityPreviewPreviewFeature | null;
  readonly onOpenEntity: (entityId: string) => void;
  /** Opens a published story by slug. Omitted, the "Cited in" list reads rather than navigates. */
  readonly onOpenStory?: (slug: string) => void;
  readonly onClose: () => void;
  readonly onBrowsePrevious?: () => void;
  readonly onBrowseNext?: () => void;
  readonly browsePosition?: { readonly index: number; readonly total: number };
  /**
   * Where this preview is mounted.
   *
   * `'sheet'` is the phone: a full-width bottom sheet, where the header row has room for the
   * kicker, the browse stepper and the close button side by side.
   *
   * `'rail'` is the wide layout's side pane, which is 300-400pt. There, those three do not fit
   * on one line: the stepper and the close button are both fixed-width, so the kicker is what
   * gives, and "Pinned here" / "Place · Active" collapsed to "Pi…" / "Pla…" on an iPad. In
   * `'rail'` the stepper moves to its own row under the header and the kicker gets its width
   * back.
   */
  readonly layout?: 'sheet' | 'rail';
  readonly style?: StyleProp<ViewStyle>;
};

const MIN_TOUCH = MIN_TOUCH_TARGET;

function kindDisplayLabel(feature: EntityPreviewPreviewFeature): string {
  const family = feature.properties.kindFamily;
  if (typeof family === 'string' && isKnownMapKindFamily(family)) {
    return kindFamilyEncodingFor(family).label;
  }
  return recordKindLabel(feature.kind);
}

function MetaChip({
  icon,
  label,
  color,
}: {
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly label: string;
  readonly color: string;
}) {
  const { fontScale } = useWindowDimensions();
  return (
    <View
      style={styles.metaChip}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Ionicons name={icon} size={14} color={color} />
      <Text
        variant="caption"
        colorRole="inkMuted"
        numberOfLines={linesForFontScale(1, fontScale, 2)}
        style={styles.metaChipLabel}
      >
        {label}
      </Text>
    </View>
  );
}

export function EntityPreviewSheet({
  feature,
  onOpenEntity,
  onOpenStory,
  onClose,
  onBrowsePrevious,
  onBrowseNext,
  browsePosition,
  layout = 'sheet',
  style,
}: EntityPreviewSheetProps) {
  const theme = useThemeColors();
  const { fontScale } = useWindowDimensions();
  const { ref: sheetRef, focus } = useAccessibilityFocus();
  const featureId = feature?.entityId;

  useEffect(() => {
    if (featureId) focus();
  }, [featureId, focus]);

  if (!feature) return null;

  const selected = feature;
  const kindLabel = kindDisplayLabel(selected);
  const meta = featureMetaLine(selected);
  const dek = selected.properties.oneLineStory?.trim();
  const storyMeta = exploreStoryMeta(selected);
  const facts = exploreRecordFacts(selected);
  const factsSummary = [
    `Kind: ${kindLabel}`,
    ...facts.map((fact) => `${fact.label}: ${fact.value}`),
  ].join('. ');
  const canBrowse =
    browsePosition !== undefined &&
    browsePosition.total > 1 &&
    onBrowsePrevious !== undefined &&
    onBrowseNext !== undefined;
  // Same stepper, two places. See the `layout` prop for why the rail cannot host it inline.
  const browseStepper =
    canBrowse && browsePosition ? (
      <>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous place nearby"
          onPress={onBrowsePrevious}
          hitSlop={8}
          style={({ pressed }) => [styles.browseButton, { opacity: pressed ? 0.75 : 1 }]}
        >
          <Ionicons name="chevron-back" size={18} color={theme.accent} />
        </Pressable>
        <Text variant="meta" colorRole="inkMuted">
          {browsePosition.index + 1}/{browsePosition.total}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next place nearby"
          onPress={onBrowseNext}
          hitSlop={8}
          style={({ pressed }) => [styles.browseButton, { opacity: pressed ? 0.75 : 1 }]}
        >
          <Ionicons name="chevron-forward" size={18} color={theme.accent} />
        </Pressable>
      </>
    ) : null;
  const mapCoords = selected.coordinates;
  const hasPublicCoords =
    Array.isArray(mapCoords) &&
    mapCoords.length === 2 &&
    Number.isFinite(mapCoords[0]) &&
    Number.isFinite(mapCoords[1]);
  const canWalk = hasPublicCoords && supportsWalkingDirections(selected.properties.precision);
  const hasMetaChips = Boolean(
    storyMeta.where || storyMeta.era || storyMeta.evidence || storyMeta.status,
  );
  const linkedThemes = storyMeta.themes;
  const citingStories = selected.properties.citingStories ?? [];

  async function handleOpenInMaps() {
    if (!hasPublicCoords || !mapCoords) return;
    triggerLightImpact();
    const [lng, lat] = mapCoords;
    await openExternalMaps({
      lat,
      lng,
      label: selected.label,
    });
  }

  async function handleWalkDirections() {
    if (!hasPublicCoords || !mapCoords || !canWalk) return;
    triggerLightImpact();
    const [lng, lat] = mapCoords;
    await openExternalMaps({
      lat,
      lng,
      label: selected.label,
      precision: selected.properties.precision,
      travelMode: 'walk',
    });
  }

  return (
    <View
      style={[styles.root, style]}
      testID="entity-preview-sheet"
      importantForAccessibility="yes"
      onAccessibilityEscape={onClose}
    >
      <ExploreChromeFrame accentEdge style={styles.frame}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View
              style={[
                styles.kindGlyph,
                { borderColor: theme.border, backgroundColor: theme.surfaceRaised },
              ]}
              testID="entity-preview-kind-plate"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <NavIcon name={navIconForEntityKind(feature.kind)} size={20} selected />
            </View>
            {/* The summary sits on this non-interactive block, not on the card: on iOS an
                accessible parent is one element and the controls inside it are unreachable. */}
            <View
              ref={sheetRef}
              accessible
              accessibilityRole="summary"
              accessibilityLabel={`Pinned place: ${feature.label}. ${kindLabel}. ${factsSummary}${
                dek ? `. ${dek}` : ''
              }`}
              accessibilityHint="Swipe through controls to open the full place or close this preview."
              style={styles.headerText}
            >
              <Text
                variant="meta"
                colorRole="accent"
                numberOfLines={linesForFontScale(1, fontScale, 2)}
                style={styles.kicker}
              >
                Pinned here
              </Text>
              <Text
                variant="caption"
                colorRole="inkMuted"
                numberOfLines={linesForFontScale(1, fontScale, 2)}
              >
                {kindLabel}
                {storyMeta.status ? ` · ${storyMeta.status}` : ''}
              </Text>
            </View>
            {layout === 'sheet' && browseStepper ? (
              <View style={styles.browseCluster}>{browseStepper}</View>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close preview"
              accessibilityHint="Returns focus to the map without opening the place"
              hitSlop={8}
              onPress={onClose}
              style={({ pressed }) => [
                styles.close,
                { backgroundColor: pressed ? theme.surfaceRaised : 'transparent' },
              ]}
            >
              <Ionicons name="close" size={20} color={theme.inkMuted} />
            </Pressable>
          </View>

          {layout === 'rail' && browseStepper ? (
            <View style={[styles.browseRow, { borderColor: theme.border }]}>{browseStepper}</View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={feature.label}
            accessibilityHint="Opens the full entity edition screen"
            onPress={() => onOpenEntity(feature.entityId)}
            style={({ pressed }) => [styles.titlePress, { opacity: pressed ? 0.85 : 1 }]}
          >
            <Text
              variant="title"
              isHeading
              numberOfLines={linesForFontScale(2, fontScale, 4)}
              style={styles.title}
            >
              {feature.label}
            </Text>
          </Pressable>

          {dek ? (
            <Text
              variant="editorial"
              colorRole="ink"
              numberOfLines={linesForFontScale(3, fontScale, 5)}
              style={styles.dek}
            >
              {dek}
            </Text>
          ) : (
            <Text
              variant="caption"
              colorRole="inkMuted"
              numberOfLines={linesForFontScale(2, fontScale, 4)}
            >
              {meta
                ? `${meta}. Open for claims, timeline, and connected pins.`
                : 'Open for claims, timeline, and connected pins.'}
            </Text>
          )}

          {hasMetaChips ? (
            <View style={styles.metaRow} accessibilityRole="text" accessibilityLabel={factsSummary}>
              {storyMeta.where ? (
                <MetaChip icon="location-outline" label={storyMeta.where} color={theme.inkMuted} />
              ) : null}
              {storyMeta.era ? (
                <MetaChip icon="time-outline" label={storyMeta.era} color={theme.inkMuted} />
              ) : null}
              {storyMeta.evidence ? (
                <View style={styles.evidenceChip}>
                  <RecordMeter
                    tier={storyMeta.confidenceTier}
                    {...(storyMeta.sourceCount !== undefined
                      ? { sourceCount: storyMeta.sourceCount }
                      : {})}
                    decorative
                    testID="entity-preview-evidence-meter"
                  />
                  <Text
                    variant="caption"
                    colorRole="inkMuted"
                    numberOfLines={linesForFontScale(1, fontScale, 2)}
                    style={styles.metaChipLabel}
                  >
                    {storyMeta.evidence}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {linkedThemes && linkedThemes.length > 0 ? (
            <View style={styles.linkedRow} testID="entity-preview-linked">
              <Text variant="meta" colorRole="inkMuted" style={styles.linkedKicker}>
                Linked
              </Text>
              <Text
                variant="caption"
                colorRole="ink"
                numberOfLines={linesForFontScale(1, fontScale, 2)}
                style={styles.linkedThemes}
              >
                {linkedThemes.join(' · ')}
              </Text>
            </View>
          ) : null}

          {citingStories.length > 0 ? (
            <View style={styles.citedRow} testID="entity-preview-cited-in">
              <Text variant="meta" colorRole="inkMuted" style={styles.linkedKicker}>
                Cited in
              </Text>
              <View style={styles.citedList}>
                {citingStories.map((story) => (
                  <Pressable
                    key={story.slug}
                    accessibilityRole={onOpenStory ? 'button' : 'text'}
                    accessibilityLabel={`${story.title}, ${story.relation} this record`}
                    {...(onOpenStory
                      ? {
                          accessibilityHint: 'Opens the story',
                          onPress: () => onOpenStory(story.slug),
                        }
                      : {})}
                    style={({ pressed }) => [styles.citedItem, { opacity: pressed ? 0.75 : 1 }]}
                  >
                    <Text
                      variant="caption"
                      colorRole="ink"
                      numberOfLines={linesForFontScale(1, fontScale, 2)}
                    >
                      {story.title}
                    </Text>
                    <Text
                      variant="caption"
                      colorRole="inkMuted"
                      numberOfLines={linesForFontScale(1, fontScale, 2)}
                    >
                      {story.relation}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          <View
            style={[styles.actionDivider, { backgroundColor: theme.border }]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            testID="entity-preview-action-divider"
          />

          <View style={styles.actionBar} testID="entity-preview-actions">
            <View style={styles.primaryAction}>
              <Button
                label="Open place"
                variant="accent"
                onPress={() => onOpenEntity(feature.entityId)}
                accessibilityLabel={`Open place for ${feature.label}`}
              />
            </View>
            {canWalk ? (
              <Button
                label="Walk"
                variant="secondary"
                density="compact"
                onPress={() => {
                  void handleWalkDirections();
                }}
                accessibilityLabel={`Walking directions to ${selected.label}`}
                accessibilityHint="Opens walking directions in Maps to this documented area or site"
                testID="entity-preview-walk-button"
              />
            ) : null}
            {hasPublicCoords ? (
              <Button
                label="Maps"
                variant="secondary"
                density="compact"
                onPress={() => {
                  void handleOpenInMaps();
                }}
                accessibilityLabel={`Open ${feature.label} in Maps at public precision`}
                accessibilityHint="Opens Apple Maps or Google Maps with this place"
                testID="entity-preview-maps-button"
              />
            ) : null}
          </View>
        </View>
      </ExploreChromeFrame>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: '100%',
    paddingHorizontal: exploreContentInset,
  },
  frame: {},
  card: {
    gap: space['2'],
    paddingTop: space['1'],
    paddingBottom: space['2'],
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  kindGlyph: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerText: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  kicker: {
    letterSpacing: 0.6,
  },
  browseCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  // The rail's stepper: its own row, centered, with a rule under it so it reads as a control
  // strip for the card rather than as part of the title block.
  browseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  browseButton: {
    minHeight: MIN_TOUCH,
    minWidth: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titlePress: {
    alignSelf: 'stretch',
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
  },
  title: {
    flexShrink: 1,
  },
  dek: {
    marginTop: -space['1'],
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['2'],
    alignItems: 'center',
  },
  evidenceChip: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space['1'],
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
  },
  metaChipLabel: {
    flexShrink: 1,
  },
  linkedRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space['2'],
    flexWrap: 'wrap',
  },
  linkedKicker: {
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    fontSize: 11,
    lineHeight: 15,
  },
  linkedThemes: {
    flexShrink: 1,
  },
  citedRow: {
    gap: space['1'],
  },
  citedList: {
    gap: 2,
  },
  citedItem: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space['2'],
    justifyContent: 'space-between',
    minHeight: MIN_TOUCH,
  },
  actionDivider: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
    marginTop: space['1'],
  },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: space['2'],
    paddingTop: space['1'],
  },
  primaryAction: {
    flex: 1,
    minWidth: 132,
  },
  close: {
    minHeight: MIN_TOUCH,
    minWidth: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
});
