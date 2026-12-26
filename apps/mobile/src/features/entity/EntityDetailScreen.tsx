/**
 * Entity detail screen (MOB-014) — Ledger Line flat section stacks on canvas.
 *
 * Section order aligns to web's canonical `recordSectionIndex`
 * (`apps/web/src/app/entity/[id]/EntityRoomSections.tsx`) for the beats the two platforms
 * share: intro, anatomy and trust off-ramp (layout-only on this screen — web renders the same
 * material in its masthead and fact strip, not as a numbered beat), narrative beats, claims,
 * status, timeline, connected records, cited-in (web's "Where this record is written about"),
 * provenance (layout-only, same reasoning as intro/anatomy), maps hand-off, and optional
 * session navigation footer.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native';
import {
  Button,
  EditorialSkeleton,
  ErrorState,
  MIN_TOUCH_TARGET,
  NavIcon,
  NightClothStrip,
  Text,
  radius,
  screenScrollInsets,
  space,
  useThemeColors,
} from '@/ui';
import { useReaderLibrary } from '@/features/saved';
import { triggerLightImpact } from '@/lib/haptics';
import { markPerf } from '@/lib/perf-marks';
import type { EntityDetailState } from './useEntityDetail';
import { CiteButton } from '@/features/cite/CiteButton';
import { GENERIC_ERROR_COPY, OFFLINE_NO_CACHE_COPY } from './copy';
import { buildCanonicalEntityUrl, CANONICAL_WEB_ORIGIN } from './share';
import { CitedInSection } from './sections/CitedInSection';
import { cabinetBed } from '@repo/public-contracts/cabinet-bed';
import { schematicExhibitForEntity } from '@repo/public-contracts/schematic-exhibits';
import { CabinetBedExhibit } from './sections/cabinet-bed-exhibit';
import { SchematicExhibit } from './sections/schematic-exhibit';
import { isQuietRecord } from './entity-view-model';
import { ClaimsSection } from './sections/ClaimsSection';
import { AnatomySection, RecordMapSection } from './sections/AnatomySection';
import { IntroSection } from './sections/IntroSection';
import { HowToReadThisRecord } from './sections/HowToReadThisRecord';
import { NarrativeSections } from './sections/NarrativeSections';
import { NotPublicState } from './sections/NotPublicState';
import { OfflineBanner } from './sections/OfflineBanner';
import { ProvenanceSection } from './sections/ProvenanceSection';
import { RelatedSection } from './sections/RelatedSection';
import { SensitivityBanner } from './sections/SensitivityBanner';
import { StatusSection } from './sections/StatusSection';
import { TimelineSection } from './sections/TimelineSection';

export type EntityDetailScreenProps = {
  readonly state: EntityDetailState;
  readonly isOnline?: boolean;
  readonly onRetry?: () => void;
  readonly onBackToExplore?: () => void;
  readonly onBackToMap?: (entityId: string) => void;
  readonly onOpenEntity?: (entityId: string) => void;
  /** Opens a published story by slug — the record's "Cited in" beat is the only caller. */
  readonly onOpenStory?: (slug: string) => void;
  readonly onMethodologyPress?: () => void;
  readonly onReportCorrection?: (entityId: string) => void;
  readonly onContactSupport?: () => void;
  /** Optional session Previous / Next / Random footer (web EntitySessionNav parity). */
  readonly sessionNav?: ReactNode;
};

export function EntityDetailScreen({
  state,
  isOnline = true,
  onRetry,
  onBackToExplore,
  onBackToMap,
  onOpenEntity,
  onOpenStory,
  onMethodologyPress,
  onReportCorrection,
  onContactSupport,
  sessionNav,
}: EntityDetailScreenProps) {
  const theme = useThemeColors();
  const { isSaved, toggleSaved } = useReaderLibrary();
  const canvasStyle = { flex: 1, backgroundColor: theme.canvas };
  // The three terminal non-scrolling states center their single element so
  // they no longer visibly jump between top-left and center as the screen transitions.
  const centeredStateStyle = [
    canvasStyle,
    { alignItems: 'center' as const, justifyContent: 'center' as const, padding: space['8'] },
  ];

  const [refreshOriginState, setRefreshOriginState] = useState<EntityDetailState | null>(null);
  if (refreshOriginState !== null && state !== refreshOriginState && state.kind !== 'loading') {
    setRefreshOriginState(null);
  }
  const refreshing =
    refreshOriginState !== null && (state === refreshOriginState || state.kind === 'loading');

  const activeState =
    refreshing && state.kind === 'loading' && refreshOriginState?.kind === 'ready'
      ? refreshOriginState
      : state;

  // Hooks run unconditionally, ahead of the early returns below, per the rules of hooks. `ready`
  // is every state that falls through to the real record render (i.e. neither loading nor one of
  // the three terminal non-record states).
  const ready =
    activeState.kind !== 'loading' &&
    activeState.kind !== 'not-found' &&
    activeState.kind !== 'offline-no-cache' &&
    activeState.kind !== 'error';
  useEffect(() => {
    if (ready) markPerf('entity_detail_loaded');
  }, [ready]);

  function handleRefresh() {
    if (!onRetry) return;
    setRefreshOriginState(activeState);
    onRetry();
  }

  if (activeState.kind === 'loading') {
    return (
      <View
        style={[
          canvasStyle,
          {
            paddingHorizontal: screenScrollInsets.paddingHorizontal,
            paddingTop: screenScrollInsets.paddingTop,
            paddingBottom: screenScrollInsets.paddingBottom,
          },
        ]}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Loading record"
        testID="entity-loading-state"
      >
        <EditorialSkeleton
          variant="record"
          label="Loading record"
          testID="entity-loading-skeleton"
        />
      </View>
    );
  }

  if (activeState.kind === 'not-found') {
    return (
      <View style={centeredStateStyle} testID="entity-not-found-state">
        <NotPublicState onBackToExplore={onBackToExplore} />
      </View>
    );
  }

  if (activeState.kind === 'offline-no-cache') {
    return (
      <View style={centeredStateStyle} testID="entity-offline-no-cache-state">
        <ErrorState
          title={OFFLINE_NO_CACHE_COPY.title}
          description={OFFLINE_NO_CACHE_COPY.description}
          retry={onRetry ? { label: OFFLINE_NO_CACHE_COPY.retry, onPress: onRetry } : undefined}
        />
      </View>
    );
  }

  if (activeState.kind === 'error') {
    return (
      <View style={centeredStateStyle} testID="entity-error-state">
        <ErrorState
          title={GENERIC_ERROR_COPY.title}
          description={activeState.message || GENERIC_ERROR_COPY.description}
          retry={onRetry ? { label: GENERIC_ERROR_COPY.retry, onPress: onRetry } : undefined}
        />
      </View>
    );
  }

  const { entity, freshness } = activeState.result;
  const mapSection = (
    <RecordMapSection
      entity={entity}
      {...(onBackToMap ? { onBackToMap: () => onBackToMap(entity.id) } : {})}
    />
  );

  // Phone order: always lead with the subject (IntroSection) above any map plate so a reader
  // immediately sees who/what the record is. Without a photograph, the map plate follows the intro;
  // with one, the map follows claims.
  return (
    <ScrollView
      testID="entity-detail-screen"
      style={canvasStyle}
      contentContainerStyle={{
        paddingHorizontal: screenScrollInsets.paddingHorizontal,
        paddingTop: screenScrollInsets.paddingTop,
        paddingBottom: screenScrollInsets.paddingBottom,
        gap: space['6'],
      }}
      refreshControl={
        onRetry ? (
          <RefreshControl
            testID="entity-detail-refresh-control"
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.accent}
            colors={[theme.accent]}
          />
        ) : undefined
      }
    >
      {freshness.degraded || entity.sensitivity ? (
        <View style={{ gap: space['2'] }}>
          {freshness.degraded ? <OfflineBanner fetchedAt={freshness.fetchedAt} /> : null}
          {entity.sensitivity ? <SensitivityBanner sensitivity={entity.sensitivity} /> : null}
        </View>
      ) : null}

      <NightClothStrip kind={entity.kind} quiet={isQuietRecord(entity)} height={4} />
      <IntroSection entity={entity} />
      {!entity.primaryImage ? mapSection : null}
      {/* Quick pocket actions: Save on device, Share fact snippet, and Cite */}
      <View style={styles.quickActionRow} testID="entity-quick-actions">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            isSaved('entity', entity.id)
              ? `Remove ${entity.displayName} from Saved`
              : `Save ${entity.displayName}`
          }
          onPress={() => {
            triggerLightImpact();
            toggleSaved({
              id: entity.id,
              kind: 'entity',
              title: entity.displayName,
              subtitle: entity.kind,
              route: `/entity/${encodeURIComponent(entity.id)}`,
            });
          }}
          style={({ pressed }) => [
            styles.quickActionPill,
            {
              backgroundColor: pressed ? theme.surfacePressed : theme.surface,
              borderColor: isSaved('entity', entity.id) ? theme.accent : theme.border,
            },
          ]}
        >
          <NavIcon
            name="bookmark"
            size={15}
            selected={isSaved('entity', entity.id)}
            color={isSaved('entity', entity.id) ? theme.accent : theme.ink}
          />
          <Text
            variant="caption"
            colorRole={isSaved('entity', entity.id) ? 'accent' : 'ink'}
          >
            {isSaved('entity', entity.id) ? 'Saved' : 'Save'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Share fact about ${entity.displayName}`}
          onPress={() => {
            triggerLightImpact();
            const url = buildCanonicalEntityUrl(entity.id) ?? CANONICAL_WEB_ORIGIN;
            const summary = entity.summary?.trim() ?? '';
            void Share.share({
              message: `${entity.displayName}${summary ? `: ${summary}` : ''} (${url})`,
            }).catch(() => {});
          }}
          style={({ pressed }) => [
            styles.quickActionPill,
            {
              backgroundColor: pressed ? theme.surfacePressed : theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          <NavIcon name="share" size={15} color={theme.ink} />
          <Text variant="caption">Share fact</Text>
        </Pressable>
      </View>
      {/* The page's date is its last revision; the subject's years never enter a citation. */}
      <CiteButton
        source={{
          title: entity.displayName,
          url: buildCanonicalEntityUrl(entity.id) ?? CANONICAL_WEB_ORIGIN,
          published: entity.revision.recordUpdatedAt,
        }}
      />
      <AnatomySection entity={entity} />
      {entity.id === cabinetBed.id && entity.kind === 'invention' && !isQuietRecord(entity) ? (
        <CabinetBedExhibit isOnline={isOnline} />
      ) : null}
      {(() => {
        const schematic = schematicExhibitForEntity(entity.id);
        if (!schematic) return null;
        if (isQuietRecord(entity) && !schematic.allowOnQuiet) return null;
        if (schematic.kindFilter && entity.kind !== schematic.kindFilter) return null;
        return <SchematicExhibit exhibit={schematic} isOnline={isOnline} />;
      })()}
      <ClaimsSection claims={entity.claims} isOnline={isOnline} />
      {entity.primaryImage ? mapSection : null}

      <NarrativeSections entity={entity} />
      <StatusSection entity={entity} />
      <TimelineSection timeline={entity.timeline} />
      <RelatedSection
        relatedNeighbors={entity.relatedNeighbors ?? []}
        continueLearning={entity.continueLearning ?? []}
        {...(onOpenEntity ? { onOpenEntity } : {})}
      />
      <CitedInSection
        citingStories={entity.citingStories ?? []}
        {...(onOpenStory ? { onOpenStory } : {})}
      />
      <ProvenanceSection entity={entity} />
      <HowToReadThisRecord {...(onMethodologyPress ? { onMethodologyPress } : {})} />
      <View
        style={[
          styles.correctionsFooter,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
        testID="entity-corrections-footer"
      >
        <Text variant="bodyEmphasis" isHeading={false}>
          Something missing or wrong?
        </Text>
        <View style={styles.correctionsActions}>
          {onBackToExplore ? (
            <Button
              label="Explore nearby"
              variant="secondary"
              density="compact"
              onPress={onBackToExplore}
              testID="entity-explore-nearby-button"
            />
          ) : null}
          <Button
            label="Report a correction"
            variant="secondary"
            density="compact"
            onPress={() => onReportCorrection?.(entity.id)}
            testID="entity-report-correction-button"
          />
          <Button
            label="Contact Gerald"
            variant="ghost"
            density="compact"
            onPress={() => onContactSupport?.()}
            testID="entity-contact-gerald-button"
          />
        </View>
      </View>
      {sessionNav ?? null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  quickActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  quickActionPill: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
    paddingHorizontal: space['3'],
  },
  correctionsFooter: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    padding: space['3'],
    gap: space['2'],
  },
  correctionsActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['2'],
  },
});
