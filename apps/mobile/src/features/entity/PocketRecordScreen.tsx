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
import { buildEntityReceiptCardUrl, shareReceiptCardLink } from '@/features/cite/receipt-card';
import { recordConfidenceTier, recordEvidenceInputs } from '@repo/public-contracts/evidence';
import { reflowNarrativeText } from '@repo/public-contracts/narrative-text';
import {
  formatEvidenceSummary,
  formatLocationPrecision,
  formatLocationPrecisionNote,
  formatRelationLabel,
} from '@repo/public-contracts/plain-meaning';
import { schematicExhibitForEntity } from '@repo/public-contracts/schematic-exhibits';

import { entityLibraryRoute, useReaderLibrary } from '@/features/saved';
import { triggerLightImpact, triggerSelectionHaptic, triggerSuccessHaptic } from '@/lib/haptics';
import { openInAppWeb } from '@/lib/in-app-browser';
import {
  EditorialSkeleton,
  ErrorState,
  EvidenceBadge,
  ExhibitLightbox,
  Image,
  MIN_TOUCH_TARGET,
  NavIcon,
  Notice,
  RecordMeter,
  Text,
  WhatThisMeans,
  navIconForEntityKind,
  radius,
  space,
  useLayoutSize,
  useThemeColors,
} from '@/ui';

import { GENERIC_ERROR_COPY, OFFLINE_NO_CACHE_COPY } from './copy';
import { isQuietRecord } from './entity-view-model';
import { humanizeToken } from './format';
import { openExternalLink } from './linking';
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

const SITED_PRECISIONS = new Set(['exact', 'street', 'address', 'site', 'institution', 'building']);

function claimConfidenceLabel(level?: string, retracted?: boolean): string {
  if (retracted) return 'Retracted';
  switch (level) {
    case 'high':
      return 'High confidence claim';
    case 'medium':
      return 'Medium confidence claim';
    case 'low':
      return 'Low confidence claim';
    default:
      return 'Unrated claim';
  }
}

function mediaRightsLabel(status?: string): string {
  switch (status) {
    case 'public_domain':
      return 'Public domain';
    case 'licensed':
      return 'Licensed';
    case 'fair_use':
      return 'Fair use';
    default:
      return '';
  }
}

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
  const { widthClass } = useLayoutSize();
  const isTablet = widthClass !== 'compact';
  const { isSaved, toggleSaved } = useReaderLibrary();
  const [citeOpen, setCiteOpen] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [linkNotice, setLinkNotice] = useState<string | null>(null);
  const [heroLightboxOpen, setHeroLightboxOpen] = useState(false);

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
  const placeLabel = entity.locationLabel || entity.jurisdictionLabel || '';
  const recordTier = recordConfidenceTier(entity.claims ?? []);
  const recordSourceCount = recordEvidenceInputs(entity.claims ?? []).citedLineageKeys.length;
  const recordGradeLabel = formatEvidenceSummary(recordTier);
  const accessDate = new Date().toISOString().slice(0, 10);
  const citationParts = [
    `BlackStory Archive. "${entity.displayName}."`,
    placeLabel ? `${placeLabel}.` : undefined,
    eraLabel ? `Era: ${eraLabel}.` : undefined,
    `${recordGradeLabel}${recordSourceCount > 0 ? `, ${recordSourceCount} ${recordSourceCount === 1 ? 'source' : 'sources'}` : ''}.`,
    `Accessed ${accessDate} via ${canonicalUrl}.`,
  ].filter(Boolean);
  const citationString = citationParts.join(' ');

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
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[
        styles.scroll,
        isTablet ? { maxWidth: 760, width: '100%', alignSelf: 'center' } : undefined,
      ]}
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
      {entity.sensitivity ? (
        <SensitivityBanner sensitivity={entity.sensitivity} />
      ) : entity.sensitivityClass ? (
        <SensitivityBanner
          sensitivity={{
            class: entity.sensitivityClass,
            note: 'This record involves sensitive historical material and is presented with quiet framing.',
            basisClaimIds: [],
          }}
        />
      ) : null}

      {/* Open Editorial Hero (Photo edge-to-edge when present, crisp typographic hierarchy otherwise) */}
      <View style={[styles.heroSection, { borderBottomColor: theme.border }]}>
        {entity.primaryImage ? (
          <View style={styles.photoWrap}>
            <Pressable
              disabled={quiet}
              accessibilityRole={quiet ? undefined : 'button'}
              accessibilityLabel={
                quiet
                  ? entity.primaryImage.alt || entity.displayName
                  : `Inspect photograph of ${entity.displayName} in full screen`
              }
              accessibilityHint={quiet ? undefined : 'Opens full-screen zoomable view'}
              onPress={
                quiet
                  ? undefined
                  : () => {
                      triggerLightImpact();
                      setHeroLightboxOpen(true);
                    }
              }
              testID="record-hero-image-pressable"
            >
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
            </Pressable>
            {entity.primaryImage.credit || entity.primaryImage.rightsStatus || !quiet ? (
              <View style={[styles.creditBar, { backgroundColor: theme.surfaceSunken }]}>
                {entity.primaryImage.credit || entity.primaryImage.rightsStatus ? (
                  <Text variant="meta" colorRole="inkMuted">
                    {[
                      entity.primaryImage.credit,
                      mediaRightsLabel(entity.primaryImage.rightsStatus),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                ) : null}
                <View style={styles.creditActionsRow}>
                  {!quiet ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Open photograph of ${entity.displayName} in full screen`}
                      onPress={() => {
                        triggerLightImpact();
                        setHeroLightboxOpen(true);
                      }}
                      testID="record-hero-fullscreen-btn"
                      style={styles.creditLinkBtn}
                    >
                      <Ionicons name="expand-outline" size={12} color={theme.accent} />
                      <Text variant="meta" colorRole="accent">
                        Full screen
                      </Text>
                    </Pressable>
                  ) : null}
                  {entity.primaryImage.url ? (
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel={`Open source image for ${entity.displayName}`}
                      onPress={() => {
                        triggerSelectionHaptic();
                        void openInAppWeb(entity.primaryImage!.url);
                      }}
                      style={styles.creditLinkBtn}
                    >
                      <Text variant="meta" colorRole="accent">
                        View image source
                      </Text>
                      <Ionicons name="open-outline" size={12} color={theme.accent} />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ) : null}
            {!quiet && heroLightboxOpen ? (
              <ExhibitLightbox
                visible
                index={0}
                items={[
                  {
                    id: `entity-hero:${entity.id}`,
                    source: { uri: entity.primaryImage.url },
                    alt: entity.primaryImage.alt || entity.displayName,
                    title: entity.displayName,
                    kicker: entity.kind.toUpperCase(),
                    credit: [
                      entity.primaryImage.credit,
                      mediaRightsLabel(entity.primaryImage.rightsStatus),
                    ]
                      .filter(Boolean)
                      .join(' · '),
                  },
                ]}
                onClose={() => setHeroLightboxOpen(false)}
                testID="record-hero-lightbox"
              />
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
              {placeLabel ? (
                <Text variant="caption" colorRole="inkMuted" numberOfLines={1}>
                  {placeLabel}
                  {precision ? ` · ${formatLocationPrecision(precision)}` : ''}
                </Text>
              ) : precision ? (
                <Text variant="caption" colorRole="inkMuted" numberOfLines={1}>
                  {formatLocationPrecision(precision)}
                </Text>
              ) : null}
            </View>
          </View>

          <Text variant="display" isHeading>
            {entity.displayName}
          </Text>

          <View style={styles.heroBadgeRow}>
            <EvidenceBadge
              tier={recordTier}
              sourceCount={recordSourceCount > 0 ? recordSourceCount : undefined}
              testID="record-evidence-badge"
            />
          </View>

          {entity.summary ? (
            <Text variant="body" style={styles.summary}>
              {reflowNarrativeText(entity.summary)}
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

      {/* Precision Honesty Note when record is city/county/state/area level (P-03) */}
      {precision && !canNavigate ? (
        <View style={styles.precisionGroup}>
          <View
            style={[
              styles.precisionNote,
              {
                borderLeftColor: theme.borderControl,
              },
            ]}
          >
            <NavIcon name="place" size={14} color={theme.inkMuted} />
            <Text variant="caption" colorRole="inkMuted" style={styles.precisionText}>
              {formatLocationPrecisionNote(precision)}
            </Text>
          </View>
          <WhatThisMeans meaningKey="locationPrecision" triggerLabel="About map precision" />
        </View>
      ) : publicCoords || precision ? (
        <WhatThisMeans meaningKey="locationPrecision" triggerLabel="About map precision" />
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
          accessibilityLabel={`Share ${entity.displayName}`}
          onPress={() => {
            triggerLightImpact();
            void Share.share({
              title: entity.displayName,
              message: `${entity.displayName}: ${entity.summary?.trim() ?? placeLabel} (${canonicalUrl})`,
              url: canonicalUrl,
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
          {buildEntityReceiptCardUrl(entity.id) ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Share archival receipt card for ${entity.displayName}`}
              onPress={() => {
                triggerLightImpact();
                void shareReceiptCardLink({
                  title: entity.displayName,
                  cardUrl: buildEntityReceiptCardUrl(entity.id),
                });
              }}
              style={[styles.copyCiteBtn, { backgroundColor: theme.surfaceSunken }]}
            >
              <NavIcon name="share" size={15} color={theme.ink} />
              <Text variant="caption" style={styles.actionLabel}>
                Share receipt card
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* Interactive Exhibits (Inventions) */}
      {entity.id === cabinetBed.id && entity.kind === 'invention' && !quiet ? (
        <CabinetBedExhibit isOnline={isOnline} />
      ) : null}
      {showSchematic && schematic ? (
        <SchematicExhibit exhibit={schematic} isOnline={isOnline} />
      ) : null}

      {/* Numbered Documented Claims as an Archival Hairline Ledger */}
      {entity.claims && entity.claims.length > 0 ? (
        <View style={styles.section}>
          <View style={[styles.sectionHeadBlock, { borderBottomColor: theme.borderStrong }]}>
            <View style={styles.sectionHead}>
              <Text variant="title" isHeading style={styles.sectionTitle}>
                Documented claims
              </Text>
              <Text variant="meta" colorRole="inkMuted" style={styles.tabular}>
                {entity.claims.length} {entity.claims.length === 1 ? 'claim' : 'claims'}
              </Text>
            </View>
            <WhatThisMeans meaningKey="evidenceGrades" triggerLabel="About evidence grades" />
          </View>

          {linkNotice ? <Notice tone="warning" title={linkNotice} /> : null}

          <View>
            {entity.claims.map((claim, index) => {
              const claimCitation = claim.citation;
              const hasBothPredicateAndObject = Boolean(
                claim.predicate && claim.object && claim.predicate !== claim.object,
              );
              const isLast = index === entity.claims!.length - 1;
              return (
                <View
                  key={claim.id}
                  style={[
                    styles.claimRow,
                    !isLast
                      ? {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: theme.border,
                        }
                      : null,
                  ]}
                >
                  <View style={styles.claimBody}>
                    <View style={styles.claimHeaderRow}>
                      <Text variant="meta" colorRole="accent" style={styles.claimNum}>
                        {String(index + 1).padStart(2, '0')}
                      </Text>
                      {hasBothPredicateAndObject ? (
                        <Text variant="meta" colorRole="inkMuted" style={styles.claimPredicate}>
                          {humanizeToken(claim.predicate)}
                        </Text>
                      ) : null}
                    </View>
                    <Text variant="bodySmall" style={styles.claimText}>
                      {reflowNarrativeText(claim.object || humanizeToken(claim.predicate))}
                    </Text>
                  </View>

                  {claim.retraction ? (
                    <Notice
                      tone="error"
                      compact
                      title="Retracted claim"
                      description={
                        claim.retraction.reason
                          ? reflowNarrativeText(claim.retraction.reason)
                          : 'This claim was retracted after source review and is kept here for transparency.'
                      }
                    />
                  ) : null}

                  {claim.dispute?.hasDispute ? (
                    <Notice
                      tone="dispute"
                      compact
                      title="Sources disagree on this detail"
                      description={[
                        claim.dispute.note ? reflowNarrativeText(claim.dispute.note) : undefined,
                        claim.dispute.alternates && claim.dispute.alternates.length > 0
                          ? `Other documented values: ${claim.dispute.alternates
                              .map((alt) => reflowNarrativeText(alt.value))
                              .filter(Boolean)
                              .join('; ')}`
                          : undefined,
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    />
                  ) : null}

                  {claimCitation?.withheldReason ? (
                    <Text variant="caption" colorRole="inkMuted">
                      Source note: {claimCitation.withheldReason}
                    </Text>
                  ) : null}

                  <View style={styles.claimFooter}>
                    <View style={styles.claimConfidence}>
                      <RecordMeter
                        tier={claim.retraction ? 'unrated' : (claim.confidenceLevel ?? 'unrated')}
                        decorative
                      />
                      <Text
                        variant="caption"
                        colorRole={claim.retraction ? 'inkMuted' : 'ink'}
                        style={styles.claimConfidenceLabel}
                      >
                        {claimConfidenceLabel(claim.confidenceLevel, Boolean(claim.retraction))}
                      </Text>
                    </View>

                    {claimCitation && claimCitation.href ? (
                      <Pressable
                        accessibilityRole="link"
                        accessibilityLabel={`${claimCitation.label || claimCitation.source || 'Primary source'}. Opens source link.`}
                        onPress={() => {
                          triggerSelectionHaptic();
                          setLinkNotice(null);
                          const href = claimCitation.href;
                          if (!href) return;
                          void (async () => {
                            if (!isOnline) {
                              setLinkNotice(
                                'Offline right now. Connect to open this external source.',
                              );
                              return;
                            }
                            const status = await openInAppWeb(href);
                            if (status === 'opened') return;
                            const fallback = await openExternalLink(href, { isOnline });
                            if (fallback !== 'opened') {
                              setLinkNotice('Could not open this source link on this device.');
                            }
                          })();
                        }}
                        style={styles.sourceChip}
                      >
                        <Text
                          variant="caption"
                          colorRole="accent"
                          numberOfLines={1}
                          style={styles.sourceChipText}
                        >
                          {claimCitation.label || claimCitation.source || 'Primary source'}
                        </Text>
                        <Ionicons name="open-outline" size={13} color={theme.accent} />
                      </Pressable>
                    ) : claimCitation ? (
                      <Text variant="caption" colorRole="inkMuted" numberOfLines={1}>
                        {claimCitation.label || claimCitation.source || 'Source on file'}
                      </Text>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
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
            {entity.relatedNeighbors.map((neighbor, idx) => (
              <Pressable
                key={`${neighbor.id}-${neighbor.relationType}-${idx}`}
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
                <View style={styles.relatedBody}>
                  <Text variant="meta" colorRole="accent" numberOfLines={1}>
                    {formatRelationLabel(neighbor.relationType, neighbor.direction)}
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
                  {formatRelationLabel(story.relation)}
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
    gap: space['5'],
  },
  heroSection: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: space['4'],
    gap: space['3'],
  },
  photoWrap: {
    marginHorizontal: -space['4'],
  },
  creditBar: {
    paddingHorizontal: space['4'],
    paddingVertical: space['2'],
    gap: 4,
  },
  creditActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space['4'],
  },
  creditLinkBtn: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  heroBody: {
    gap: space['3'],
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['3'],
  },
  heroIconBox: {
    width: 36,
    height: 36,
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
  heroBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space['2'],
  },
  summary: {
    lineHeight: 24,
  },
  precisionGroup: {
    gap: space['1'],
  },
  precisionNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space['2'],
    paddingLeft: space['3'],
    paddingVertical: 2,
    borderLeftWidth: 2,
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
  sectionHeadBlock: {
    borderBottomWidth: 2,
    paddingBottom: space['1'],
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  sectionTitle: {
    flex: 1,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  claimRow: {
    paddingVertical: space['4'],
    gap: space['3'],
  },
  claimBody: {
    gap: space['1'],
  },
  claimHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  claimNum: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  claimPredicate: {
    flex: 1,
  },
  claimText: {
    lineHeight: 22,
  },
  claimFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  claimConfidence: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    flexShrink: 1,
  },
  claimConfidenceLabel: {
    fontWeight: '500',
    flexShrink: 1,
  },
  sourceChip: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  sourceChipText: {
    flexShrink: 1,
    fontWeight: '600',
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
