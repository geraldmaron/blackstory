/**
 * History / search result row: kind glyph, KIND · ERA slug, title, one story line,
 * copper "Show on map". Compact Ledger density — no fact-grid wall or numbered index.
 *
 * The row draws the shared evidence meter when the result carries a grade. A search row used to
 * be the one place in the app that showed a record with no assessment beside it, which asked the
 * reader to weigh a result while withholding how well it is sourced. The meter here is the same
 * component and the same vocabulary Explore's rail and the record page use, so a record reads the
 * same wherever it appears. A grade is an assessment; the banned per-record COUNT stays off the
 * search contract entirely (`packages/public-contracts/src/v1/search.ts`).
 */
import { StyleSheet, View } from 'react-native';
import { type ConfidenceTier } from '@repo/public-contracts/evidence';
import { evidenceMeterLabel } from '@/lib/evidence-words';
import {
  Button,
  Divider,
  LedgerRow,
  NavIcon,
  navIconForEntityKind,
  EvidenceGrade,
  Text,
  radius,
  space,
  useThemeColors,
} from '@/ui';
import { recordEraLabel, recordKindLabel, recordStatusLabel } from '../record-facts/record-facts';
import type { SearchResultV1 } from './search-contracts';

const KIND_TILE_SIZE = 36;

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
  position,
}: SearchResultCardProps) {
  const theme = useThemeColors();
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
  // The row is one accessible element, so the meter is decorative and the sentence it would have
  // spoken is composed into the row's own label — the same handling Explore's rail uses. Nesting a
  // second accessible node inside the row would drop that sentence, not add it.
  const evidenceSentence =
    confidenceTier !== undefined ? ` ${evidenceMeterLabel(confidenceTier)}.` : '';
  const positionSentence = position
    ? ` ${position.index + 1} of ${position.total}${position.partial ? ' loaded' : ''}.`
    : '';

  return (
    <View>
      <LedgerRow
        title={displayName}
        slug={slug}
        summary={body}
        leading={
          <View
            style={[
              styles.kindTile,
              { borderColor: theme.border, backgroundColor: theme.surfaceRaised },
            ]}
            testID="search-result-kind-tile"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <NavIcon name={navIconForEntityKind(kind)} size={18} />
          </View>
        }
        onPress={onPress ? () => onPress(id) : undefined}
        {...(confidenceTier !== undefined || distanceLabel
          ? {
              // The grade as its glyph and its words, plus honest distance for sited nearby records.
              secondaryAction: (
                <View style={styles.secondaryMeta}>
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
                      <Text variant="meta" colorRole="accent" style={styles.distanceText}>
                        {distanceLabel}
                      </Text>
                    </View>
                  ) : null}
                  {confidenceTier !== undefined ? (
                    <View testID="search-result-evidence-meter">
                      <EvidenceGrade tier={confidenceTier} />
                    </View>
                  ) : null}
                </View>
              ),
            }
          : {})}
        showChevron={Boolean(onPress)}
        accessibilityLabel={`${displayName}. ${accessibilitySlug}. ${body}${evidenceSentence}${positionSentence}`}
        showDivider={!onShowOnMap}
      />
      {onShowOnMap ? (
        <>
          <View style={styles.secondary}>
            <Button
              label="Show on map"
              variant="ghost"
              density="compact"
              accessibilityLabel={`Show ${displayName} on map`}
              onPress={() => onShowOnMap(id, kind)}
            />
          </View>
          <Divider />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  kindTile: {
    width: KIND_TILE_SIZE,
    height: KIND_TILE_SIZE,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space['2'],
  },
  distanceBadge: {
    paddingHorizontal: space['2'],
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  distanceText: {
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
    fontSize: 12,
    lineHeight: 16,
  },
  secondary: {
    alignItems: 'flex-start',
    // LedgerRow text column starts at paddingHorizontal (12) + kindTile (36) + gap (8) = 56.
    // Compact ghost Button adds paddingHorizontal (12), so paddingLeft = 44 aligns the label flush.
    paddingLeft: KIND_TILE_SIZE + space['2'],
    paddingBottom: space['1'],
    marginTop: -space['1'],
  },
});
