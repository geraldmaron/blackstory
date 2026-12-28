/**
 * Clean-slate Pocket Record Dossier (`/entity/[id]`).
 *
 * Replaces the 14-section genealogy wall with a crisp, scannable native dossier:
 * - Hero documentary photograph (when present) OR bold kind-encoded NightCloth header card
 * - Compact 3-button action bar (Directions for sited records only, Cite, Save / Share)
 * - Concise editorial summary + inline metadata pills (Kind · Era · Precision)
 * - Numbered claim cards with inline tappable source receipt chips
 * - Interactive 3D / schematic exhibits when attached to inventions
 * - Horizontal swipeable related-records rail + Cited-in stories + compact correction link
 */
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import Ionicons from '@expo/vector-icons/Ionicons';

import { cabinetBed } from '@repo/public-contracts/cabinet-bed';
import { schematicExhibitForEntity } from '@repo/public-contracts/schematic-exhibits';

import { entityLibraryRoute, useReaderLibrary } from '@/features/saved';
import { triggerLightImpact, triggerSelectionHaptic, triggerSuccessHaptic } from '@/lib/haptics';
import { openInAppWeb } from '@/lib/in-app-browser';
import {
  EditorialSkeleton,
  ErrorState,
  Image,
  MIN_TOUCH_TARGET,
  NavIcon,
  NightClothStrip,
  Text,
  navIconForEntityKind,
  radius,
  space,
  useConfidenceColors,
  useThemeColors,
} from '@/ui';

import { GENERIC_ERROR_COPY, OFFLINE_NO_CACHE_COPY } from './copy';
import { isQuietRecord } from './entity-view-model';
import { openExternalMaps } from './maps-handoff';
import { RecordPlacePreview } from './record-place-preview';
import { CabinetBedExhibit } from './sections/cabinet-bed-exhibit';
import { NotPublicState } from './sections/NotPublicState';
import { OfflineBanner } from './sections/OfflineBanner';
import { SchematicExhibit } from './sections/schematic-exhibit';
import { SensitivityBanner } from './sections/SensitivityBanner';
import { buildCanonicalEntityUrl, CANONICAL_WEB_ORIGIN } from './share';
import type { EntityDetailState } from './useEntityDetail';

export type PocketRecordScreenProps = {
  readonly state: EntityDetailState;
  readonly isOnline?: boolean;
  readonly onRetry?: () => void;
  readonly onBackToExplore?: () => void;
  readonly onOpenEntity?: (entityId: string) => void;
  readonly onOpenStory?: (slug: string) => void;
  readonly onReportCorrection?: (entityId: string) => void;
};

const SITED_PRECISIONS = new Set([
  'exact',
  'street',
  'address',
  'site',
  'institution',
  'campus',
  'block',
  'neighborhood',
]);

export function PocketRecordScreen({
  state,
  isOnline = true,
  onRetry,
  onBackToExplore,
  onOpenEntity,
  onOpenStory,
  onReportCorrection,
}: PocketRecordScreenProps) {
  const theme = useThemeColors();
  const confidence = useConfidenceColors();
  const { isSaved, toggleSaved } = useReaderLibrary();
  const [citeOpen, setCiteOpen] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  if (state.kind === 'loading') {
    return (
      <View
        style={[styles.root, styles.pad, { backgroundColor: theme.canvas }]}
        testID="pocket-record-loading"
      >
        <EditorialSkeleton variant="record" label="Loading record" />
      </View>
    );
  }

  if (state.kind === 'not-found') {
    return (
      <View style={[styles.centered, { backgroundColor: theme.canvas }]}>
        <NotPublicState onBackToExplore={onBackToExplore} />
      </View>
    );
  }

  if (state.kind === 'offline-no-cache') {
    return (
      <View style={[styles.centered, { backgroundColor: theme.canvas }]}>
        <ErrorState
          title={OFFLINE_NO_CACHE_COPY.title}
          description={OFFLINE_NO_CACHE_COPY.description}
          retry={onRetry ? { label: OFFLINE_NO_CACHE_COPY.retry, onPress: onRetry } : undefined}
        />
      </View>
    );
  }

  if (state.kind === 'error') {
    return (
      <View style={[styles.centered, { backgroundColor: theme.canvas }]}>
        <ErrorState
          title={GENERIC_ERROR_COPY.title}
          description={state.message || GENERIC_ERROR_COPY.description}
          retry={onRetry ? { label: GENERIC_ERROR_COPY.retry, onPress: onRetry } : undefined}
        />
      </View>
    );
  }

  const { entity, freshness } = state.result;
  const quiet = isQuietRecord(entity);
  const saved = isSaved('entity', entity.id);
  const canonicalUrl = buildCanonicalEntityUrl(entity.id) ?? CANONICAL_WEB_ORIGIN;

  const publicCoords =
    entity.geoAnchor &&
    typeof entity.geoAnchor.lat === 'number' &&
    typeof entity.geoAnchor.lng === 'number'
      ? { lat: entity.geoAnchor.lat, lng: entity.geoAnchor.lng }
      : null;
  const precision = entity.locationPrecision;
  const canNavigate = Boolean(
    publicCoords && precision && SITED_PRECISIONS.has(precision.toLowerCase()),
  );

  const eraLabel = entity.eraBuckets?.[0] ?? entity.eventWindow?.startAt;
  const placeLabel = entity.locationLabel || entity.jurisdictionLabel || 'United States';
  const citationString = `BlackStory Archive. "${entity.displayName}." ${placeLabel}. Accessed via ${canonicalUrl}.`;

  async function handleCopyCite() {
    triggerSuccessHaptic();
    try {
      await Clipboard.setStringAsync(citationString);
      setCopiedMsg('Citation copied');
      setTimeout(() => setCopiedMsg(null), 2000);
    } catch {
      await Share.share({ message: citationString });
    }
  }

  const schematic = schematicExhibitForEntity(entity.id);
  const showSchematic = Boolean(
    schematic &&
    (!quiet || schematic.allowOnQuiet) &&
    (!schematic.kindFilter || entity.kind === schematic.kindFilter),
  );

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.canvas }]}
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
      refreshControl={
        onRetry ? (
          <RefreshControl
            refreshing={false}
            onRefresh={onRetry}
            tintColor={theme.accent}
            colors={[theme.accent]}
          />
        ) : undefined
      }
      testID="pocket-record-screen"
    >
      {freshness.degraded ? <OfflineBanner fetchedAt={freshness.fetchedAt} /> : null}
      {entity.sensitivity ? <SensitivityBanner sensitivity={entity.sensitivity} /> : null}

      {/* Hero Visual Card (Photo when present, crisp kind-encoded NightCloth header otherwise) */}
      <View
        style={[styles.heroCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <NightClothStrip kind={entity.kind} quiet={quiet} height={5} />
        {entity.primaryImage ? (
          <View style={styles.photoWrap}>
            <Image
              source={{ uri: entity.primaryImage.url }}
              alt={entity.primaryImage.alt || entity.displayName}
              aspectRatio={16 / 10}
              contentFit="cover"
              fallback={{
                kindLabel: entity.kind,
                entityName: entity.displayName,
              }}
            />
            {entity.primaryImage.credit ? (
              <View style={[styles.creditBar, { backgroundColor: theme.surfaceSunken }]}>
                <Text variant="meta" colorRole="inkMuted" numberOfLines={2}>
                  {entity.primaryImage.credit}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.heroBody}>
          <View style={styles.heroMetaRow}>
            <View style={[styles.heroIconBox, { backgroundColor: theme.surfaceSunken }]}>
              <NavIcon name={navIconForEntityKind(entity.kind)} size={18} color={theme.accent} />
            </View>
            <View style={styles.heroMetaCopy}>
              <Text variant="meta" colorRole="accent" style={styles.kicker}>
                {entity.kind.toUpperCase()}
                {eraLabel ? ` · ${eraLabel}` : ''}
              </Text>
              <Text variant="caption" colorRole="inkMuted" numberOfLines={1}>
                {placeLabel}
                {precision ? ` · ${canNavigate ? 'Exact site' : `${precision} precision`}` : ''}
              </Text>
            </View>
          </View>

          <Text variant="display" isHeading>
            {entity.displayName}
          </Text>

          {entity.summary ? (
            <Text variant="body" style={styles.summary}>
              {entity.summary}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Still-plate map locator at stored public precision (P-03 / P-04) */}
      {publicCoords ? (
        <RecordPlacePreview
          place={{
            lat: publicCoords.lat,
            lng: publicCoords.lng,
            label: placeLabel,
            precision: precision ?? 'city',
          }}
          quiet={quiet}
          onOpenInMaps={
            canNavigate
              ? () => {
                  triggerLightImpact();
                  void openExternalMaps({
                    lat: publicCoords.lat,
                    lng: publicCoords.lng,
                    label: entity.displayName,
                  });
                }
              : undefined
          }
        />
      ) : null}

      {/* Precision Honesty Note when record is city/county/state level (P-03) */}
      {precision && !canNavigate ? (
        <View
          style={[
            styles.precisionNote,
            {
              backgroundColor: theme.surface,
              borderLeftColor: theme.accent,
              borderColor: theme.border,
            },
          ]}
        >
          <NavIcon name="place" size={16} color={theme.accent} />
          <Text variant="caption" colorRole="inkMuted" style={styles.precisionText}>
            Documented at {precision} scale. The archive does not claim an exact street pin or
            walking directions.
          </Text>
        </View>
      ) : null}

      {/* Clean Action Bar */}
      <View style={styles.actionRow}>
        {canNavigate && publicCoords ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Directions to ${entity.displayName}`}
            onPress={() => {
              triggerLightImpact();
              void openExternalMaps({
                lat: publicCoords.lat,
                lng: publicCoords.lng,
                label: entity.displayName,
              });
            }}
            style={[styles.primaryAction, { backgroundColor: theme.accentGraphic }]}
          >
            <NavIcon name="directions" size={16} color={theme.inverseInk} />
            <Text variant="caption" style={{ color: theme.inverseInk, fontWeight: '700' }}>
              Directions
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cite this record"
          onPress={() => {
            triggerSelectionHaptic();
            setCiteOpen((open) => !open);
          }}
          style={[
            styles.secondaryAction,
            { backgroundColor: theme.surface, borderColor: citeOpen ? theme.accent : theme.border },
          ]}
        >
          <NavIcon name="cite" size={16} color={theme.accent} />
          <Text variant="caption" style={styles.actionLabel}>
            Cite
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Remove from Saved' : 'Save record'}
          onPress={() => {
            if (saved) triggerLightImpact();
            else triggerSuccessHaptic();
            toggleSaved({
              id: entity.id,
              kind: 'entity',
              title: entity.displayName,
              subtitle: entity.locationLabel || entity.jurisdictionLabel || placeLabel || undefined,
              route: entityLibraryRoute(entity.id),
            });
          }}
          style={[
            styles.secondaryAction,
            { backgroundColor: theme.surface, borderColor: saved ? theme.accent : theme.border },
          ]}
        >
          <NavIcon
            name="bookmark"
            size={16}
            selected={saved}
            color={saved ? theme.accent : theme.ink}
          />
          <Text variant="caption" colorRole={saved ? 'accent' : 'ink'} style={styles.actionLabel}>
            {saved ? 'Saved' : 'Save'}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Share ${entity.displayName}`}
          onPress={() => {
            triggerLightImpact();
            void Share.share({
              message: `${entity.displayName}: ${entity.summary?.trim() ?? placeLabel} (${canonicalUrl})`,
            }).catch(() => {});
          }}
          style={[
            styles.secondaryAction,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <NavIcon name="share" size={16} color={theme.ink} />
          <Text variant="caption" style={styles.actionLabel}>
            Share
          </Text>
        </Pressable>
      </View>

      {/* Inline Copyable Citation Card */}
      {citeOpen ? (
        <View
          style={[styles.citeCard, { backgroundColor: theme.surface, borderColor: theme.accent }]}
        >
          <Text variant="meta" colorRole="accent">
            CITATION
          </Text>
          <Text variant="bodySmall" colorRole="inkMuted">
            {citationString}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void handleCopyCite();
            }}
            style={[styles.copyCiteBtn, { backgroundColor: theme.surfaceSunken }]}
          >
            <NavIcon name="check" size={15} color={theme.accent} />
            <Text variant="caption" colorRole="accent" style={styles.actionLabel}>
              {copiedMsg ?? 'Copy citation'}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Interactive Exhibits (Inventions) */}
      {entity.id === cabinetBed.id && entity.kind === 'invention' && !quiet ? (
        <CabinetBedExhibit isOnline={isOnline} />
      ) : null}
      {showSchematic && schematic ? (
        <SchematicExhibit exhibit={schematic} isOnline={isOnline} />
      ) : null}

      {/* Numbered Documented Claims with Source Receipts */}
      {entity.claims && entity.claims.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <NavIcon name="evidence" size={17} color={theme.accent} />
            <Text variant="title" isHeading>
              Documented claims
            </Text>
            <Text variant="meta" colorRole="inkMuted">
              {entity.claims.length}
            </Text>
          </View>

          {entity.claims.map((claim, index) => {
            const cColors =
              claim.confidenceLevel === 'high'
                ? confidence.high
                : claim.confidenceLevel === 'medium'
                  ? confidence.medium
                  : confidence.low;
            const claimCitation = claim.citation;
            return (
              <View
                key={claim.id}
                style={[
                  styles.claimCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <View style={styles.claimTop}>
                  <Text variant="meta" colorRole="accent" style={styles.claimNum}>
                    {String(index + 1).padStart(2, '0')}
                  </Text>
                  <Text variant="bodySmall" style={styles.claimText}>
                    {claim.object || claim.predicate}
                  </Text>
                </View>

                <View style={[styles.claimFooter, { borderTopColor: theme.border }]}>
                  <View
                    style={[
                      styles.confidencePill,
                      { backgroundColor: cColors.bg, borderColor: cColors.border },
                    ]}
                  >
                    <Ionicons name="shield-checkmark" size={12} color={cColors.fg} />
                    <Text variant="meta" style={{ color: cColors.fg }}>
                      {cColors.cue}
                    </Text>
                  </View>

                  {claimCitation ? (
                    <Pressable
                      accessibilityRole="link"
                      hitSlop={8}
                      onPress={() => {
                        if (claimCitation.href) {
                          triggerSelectionHaptic();
                          void openInAppWeb(claimCitation.href);
                        }
                      }}
                      style={styles.sourceChip}
                    >
                      <Text
                        variant="meta"
                        colorRole="accent"
                        numberOfLines={1}
                        style={styles.sourceChipText}
                      >
                        {claimCitation.label || claimCitation.source || 'Primary source'}
                      </Text>
                      {claimCitation.href ? (
                        <Ionicons name="open-outline" size={13} color={theme.accent} />
                      ) : null}
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

      {/* Horizontal Related Records Carousel */}
      {entity.relatedNeighbors && entity.relatedNeighbors.length > 0 && onOpenEntity ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <NavIcon name="compass" size={17} color={theme.accent} />
            <Text variant="title" isHeading>
              Connected records
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.relatedRail}
          >
            {entity.relatedNeighbors.map((neighbor) => (
              <Pressable
                key={neighbor.id}
                accessibilityRole="button"
                onPress={() => {
                  triggerSelectionHaptic();
                  onOpenEntity(neighbor.id);
                }}
                style={[
                  styles.relatedCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <NightClothStrip kind={neighbor.kind} height={3} />
                <View style={styles.relatedBody}>
                  <Text variant="meta" colorRole="accent" numberOfLines={1}>
                    {neighbor.relationType.replace(/_/g, ' ').toUpperCase()}
                  </Text>
                  <Text variant="bodyEmphasis" numberOfLines={2}>
                    {neighbor.displayName}
                  </Text>
                  <Text variant="caption" colorRole="inkMuted" numberOfLines={1}>
                    {neighbor.kind}
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Cited in Stories */}
      {entity.citingStories && entity.citingStories.length > 0 && onOpenStory ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <NavIcon name="stories" size={17} color={theme.accent} />
            <Text variant="title" isHeading>
              Appears in stories
            </Text>
          </View>
          {entity.citingStories.map((story) => (
            <Pressable
              key={story.slug}
              accessibilityRole="button"
              onPress={() => {
                triggerSelectionHaptic();
                onOpenStory(story.slug);
              }}
              style={[
                styles.storyLinkCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={styles.storyLinkCopy}>
                <Text variant="meta" colorRole="accent">
                  {story.relation.toUpperCase()}
                </Text>
                <Text variant="bodyEmphasis">{story.title}</Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={theme.inkMuted} />
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Compact Corrections Footer */}
      {onReportCorrection ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            triggerLightImpact();
            onReportCorrection(entity.id);
          }}
          style={[
            styles.correctionPill,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <NavIcon name="correction" size={16} color={theme.accent} />
          <Text variant="caption" colorRole="inkMuted" style={styles.correctionText}>
            Something missing or wrong? Submit a correction
          </Text>
          <Ionicons name="chevron-forward" size={15} color={theme.inkMuted} />
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  pad: {
    padding: space['4'],
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space['6'],
  },
  scroll: {
    padding: space['4'],
    paddingBottom: space['12'],
    gap: space['4'],
  },
  heroCard: {
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  photoWrap: {
    width: '100%',
  },
  creditBar: {
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
  },
  heroBody: {
    padding: space['4'],
    gap: space['3'],
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['3'],
  },
  heroIconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroMetaCopy: {
    flex: 1,
    gap: 2,
  },
  kicker: {
    letterSpacing: 0.9,
  },
  summary: {
    lineHeight: 23,
  },
  precisionNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    padding: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 3,
  },
  precisionText: {
    flex: 1,
    lineHeight: 18,
  },
  actionRow: {
    flexDirection: 'row',
    gap: space['2'],
  },
  primaryAction: {
    flex: 1.2,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
    paddingHorizontal: space['2'],
  },
  secondaryAction: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
    paddingHorizontal: space['2'],
  },
  actionLabel: {
    fontWeight: '600',
  },
  citeCard: {
    padding: space['3'],
    borderRadius: radius.sm,
    borderWidth: 1,
    gap: space['2'],
  },
  copyCiteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
  },
  section: {
    gap: space['2'],
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  claimCard: {
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  claimTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space['2'],
    padding: space['3'],
  },
  claimNum: {
    fontWeight: '700',
    marginTop: 2,
  },
  claimText: {
    flex: 1,
    lineHeight: 20,
  },
  claimFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  confidencePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    paddingHorizontal: space['2'],
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sourceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    flexShrink: 1,
  },
  sourceChipText: {
    flexShrink: 1,
  },
  relatedRail: {
    gap: space['2'],
    paddingRight: space['4'],
  },
  relatedCard: {
    width: 190,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  relatedBody: {
    padding: space['3'],
    gap: space['1'],
  },
  storyLinkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    gap: space['2'],
  },
  storyLinkCopy: {
    flex: 1,
    gap: 2,
  },
  correctionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    padding: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: MIN_TOUCH_TARGET,
  },
  correctionText: {
    flex: 1,
  },
});
