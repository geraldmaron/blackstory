/**
 * History / search result row: kind glyph, uppercase KIND · ERA · STATUS kicker,
 * 15px bold title, 2-line summary, quiet inline source line, and compact Map pill.
 *
 * The row draws the evidence grade in plain words beside a subtle document icon
 * when the result carries a grade, so a record reads the same wherever it appears
 * without the 3-bar meter. A grade is an assessment; the banned per-record COUNT
 * stays off the search contract entirely (`packages/public-contracts/src/v1/search.ts`).
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { type ConfidenceTier } from '@repo/public-contracts/evidence';
import { evidenceMeterLabel } from '@/lib/evidence-words';
import {
  Divider,
  EvidenceBadge,
  linesForFontScale,
  MIN_TOUCH_TARGET,
  NavIcon,
  navIconForEntityKind,
  Text,
  radius,
  space,
  useThemeColors,
} from '@/ui';
import { recordEraLabel, recordKindLabel, recordStatusLabel } from '../record-facts/record-facts';
import type { SearchResultV1 } from './search-contracts';

const KIND_TILE_SIZE = 36;
const MAP_PILL_VISUAL_HEIGHT = 26;
const MAP_PILL_HIT_SLOP_Y = Math.ceil((MIN_TOUCH_TARGET - MAP_PILL_VISUAL_HEIGHT) / 2);
const MAP_PILL_HIT_SLOP = {
  top: MAP_PILL_HIT_SLOP_Y,
  bottom: MAP_PILL_HIT_SLOP_Y,
  left: space['2'],
  right: space['2'],
} as const;

export interface SearchResultCardProps {
  readonly id: string;
  readonly kind: string;
  readonly displayName: string;
  readonly summary?: string;
  readonly explanation: string;
  readonly status?: string;
  readonly eraBuckets?: readonly string[];
  /**
   * How well the record is supported. Absent when the server could not grade it — which the row
   * renders as no meter at all, never as an empty one: "we could not grade this" is not the same
   * claim as "nobody assessed this", and `unrated` already means the second.
   */
  readonly confidenceTier?: ConfidenceTier;
  /** Numeric mileage badge strictly for sited records (`site`/`campus`/`neighborhood`). */
  readonly distanceLabel?: string;
  /** Spoken VoiceOver distance phrase strictly for sited records. */
  readonly distanceA11y?: string;
  readonly onPress?: (id: string) => void;
  readonly onShowOnMap?: (id: string, kind: string) => void;
  /** Marks a server search result with no coordinate pin in the active map source (P-03 honesty). */
  readonly noMapPin?: boolean;
  /**
   * Where this row sits in the rendered results. Neither VoiceOver nor TalkBack reads a position
   * for a plain row list, so the row says it. `partial` marks a page with more results to load,
   * where the total is only what has loaded so far.
   */
  readonly position?: {
    readonly index: number;
    readonly total: number;
    readonly partial?: boolean;
  };
}

export type SearchResultCardHandlers = {
  readonly onPress?: (id: string) => void;
  readonly onShowOnMap?: (id: string, kind: string) => void;
};

export function toSearchResultCardProps(
  result: SearchResultV1,
  handlers: SearchResultCardHandlers = {},
): SearchResultCardProps {
  return {
    id: result.id,
    kind: result.kind,
    displayName: result.displayName,
    explanation: result.explanation,
    eraBuckets: result.eraBuckets,
    ...(result.summary !== undefined ? { summary: result.summary } : {}),
    ...(result.status !== undefined ? { status: result.status } : {}),
    ...(result.confidenceTier !== undefined ? { confidenceTier: result.confidenceTier } : {}),
    ...(handlers.onPress ? { onPress: handlers.onPress } : {}),
    ...(handlers.onShowOnMap ? { onShowOnMap: handlers.onShowOnMap } : {}),
  };
}

export function SearchResultCard({
  id,
  kind,
  displayName,
  summary,
  explanation,
  status,
  eraBuckets,
  confidenceTier,
  distanceLabel,
  distanceA11y,
  onPress,
  onShowOnMap,
  noMapPin,
  position,
}: SearchResultCardProps) {
  const theme = useThemeColors();
  const { fontScale } = useWindowDimensions();
  const body = summary?.trim() || explanation;
  const kindLabel = recordKindLabel(kind);
  const eraLabel = recordEraLabel({ eraBuckets: eraBuckets ?? [] });
  const statusLabel = recordStatusLabel(status);
  const slug = [kindLabel, eraLabel !== 'Undated' ? eraLabel : null, statusLabel]
    .filter(Boolean)
    .join(' · ');

  const accessibilitySlug = [distanceA11y, kindLabel, eraLabel, statusLabel]
    .filter(Boolean)
    .join(', ');
  // The row is one accessible element, so the inline source line is decorative when spoken on the
  // row and the sentence it represents is composed into the row's own label.
  const evidenceSentence =
    confidenceTier !== undefined ? ` ${evidenceMeterLabel(confidenceTier)}.` : '';
  const positionSentence = position
    ? ` ${position.index + 1} of ${position.total}${position.partial ? ' loaded' : ''}.`
    : '';
  const mapPinSentence = !onShowOnMap && noMapPin ? ' No map pin.' : '';
  const accessibilityLabel = `${displayName}. ${accessibilitySlug}. ${body}${evidenceSentence}${mapPinSentence}${positionSentence}`;
  const hasFooterRow = Boolean(onShowOnMap || noMapPin);

  const evidenceLine =
    confidenceTier !== undefined ? (
      <View
        style={styles.evidenceLine}
        accessibilityElementsHidden={hasFooterRow}
        importantForAccessibility={hasFooterRow ? 'no-hide-descendants' : 'auto'}
      >
        <EvidenceBadge tier={confidenceTier} decorative testID="search-result-evidence-meter" />
      </View>
    ) : null;

  const mainContent = (
    <View style={styles.row}>
      <View
        style={[
          styles.kindTile,
          { borderColor: theme.border, backgroundColor: theme.surfaceRaised },
        ]}
        testID="search-result-kind-tile"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <NavIcon name={navIconForEntityKind(kind)} size={17} color={theme.accent} />
      </View>
      <View style={styles.textColumn}>
        {slug || distanceLabel ? (
          <View style={styles.kickerRow}>
            {slug ? (
              <Text
                variant="meta"
                colorRole="inkMuted"
                numberOfLines={linesForFontScale(1, fontScale)}
                style={styles.kicker}
              >
                {slug}
              </Text>
            ) : (
              <View />
            )}
            {distanceLabel ? (
              <View
                style={[
                  styles.distanceBadge,
                  { borderColor: theme.accent, backgroundColor: theme.surfaceRaised },
                ]}
                testID="search-result-distance"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <Text variant="caption" colorRole="accent" style={styles.distanceText}>
                  {distanceLabel}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
        <Text
          variant="bodyEmphasis"
          numberOfLines={linesForFontScale(2, fontScale, 4)}
          style={styles.title}
        >
          {displayName}
        </Text>
        <Text
          variant="bodySmall"
          colorRole="inkMuted"
          numberOfLines={linesForFontScale(2, fontScale, 4)}
        >
          {body}
        </Text>
        {!hasFooterRow ? evidenceLine : null}
      </View>
      {onPress ? (
        <Ionicons
          name="chevron-forward"
          size={16}
          color={theme.inkSubtle}
          style={styles.chevron}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      ) : null}
    </View>
  );

  return (
    <View>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          onPress={() => onPress(id)}
          android_ripple={{ color: theme.border }}
          style={({ pressed }) => [
            styles.cardPressable,
            hasFooterRow ? styles.cardPressableWithFooter : null,
            { backgroundColor: pressed ? theme.surfacePressed : 'transparent' },
          ]}
        >
          {mainContent}
        </Pressable>
      ) : (
        <View
          accessibilityLabel={accessibilityLabel}
          style={[styles.cardPressable, hasFooterRow ? styles.cardPressableWithFooter : null]}
        >
          {mainContent}
        </View>
      )}
      {hasFooterRow ? (
        <View style={styles.footerRow}>
          {evidenceLine ?? <View />}
          {onShowOnMap ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Show ${displayName} on map`}
              onPress={() => onShowOnMap(id, kind)}
              hitSlop={MAP_PILL_HIT_SLOP}
              testID="search-result-map-pill"
              style={({ pressed }) => [
                styles.mapPill,
                {
                  borderColor: 'transparent',
                  backgroundColor: pressed ? theme.surfacePressed : 'transparent',
                },
              ]}
            >
              <Ionicons
                name="location-outline"
                size={14}
                color={theme.accent}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
              <Text variant="caption" colorRole="accent" style={styles.mapPillLabel}>
                Locate
              </Text>
            </Pressable>
          ) : (
            <Text
              variant="meta"
              colorRole="inkMuted"
              testID="search-result-no-map-pin"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              List only · No map pin
            </Text>
          )}
        </View>
      ) : null}
      <Divider />
    </View>
  );
}

const styles = StyleSheet.create({
  cardPressable: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: space['3'],
    paddingVertical: space['3'],
  },
  cardPressableWithFooter: {
    paddingBottom: space['2'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space['2'],
  },
  kindTile: {
    width: KIND_TILE_SIZE,
    height: KIND_TILE_SIZE,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
  textColumn: {
    flex: 1,
    gap: space['1'],
    minWidth: 0,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  kicker: {
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  title: {
    fontWeight: '700',
  },
  chevron: {
    marginTop: space['1'],
    flexShrink: 0,
  },
  evidenceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    flexShrink: 1,
  },
  distanceBadge: {
    paddingHorizontal: space['2'],
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
    flexShrink: 0,
  },
  distanceText: {
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
    paddingLeft: space['3'] + KIND_TILE_SIZE + space['2'],
    paddingRight: space['3'],
    paddingBottom: space['3'],
  },
  mapPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
    minHeight: MAP_PILL_VISUAL_HEIGHT,
    paddingHorizontal: space['2'],
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
    flexShrink: 0,
  },
  mapPillLabel: {
    fontWeight: '600',
  },
});
