/**
 * Record anatomy (beat 01): place preview, then Kind / Where / Era / Evidence as labeled rows,
 * and the maps hand-off.
 *
 * Evidence carries the shared meter beside its grade, so the record page states its assessment
 * the way the map sheet, the rail row and the site all state it. The grade word used to come from
 * a third private copy of the tier vocabulary living in `entity-anatomy-facts.ts`.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Button,
  Notice,
  RecordMeter,
  Text,
  mapColors,
  radius,
  space,
  useThemeColors,
  useThemeName,
} from '@/ui';
import { triggerLightImpact, triggerSelectionHaptic } from '@/lib/haptics';
import {
  PRECISION_HONESTY_LINES,
  PRECISION_PLATE_ASPECT_RATIO,
  PrecisionPlate,
  precisionMarkFor,
} from '@/features/map/PrecisionPlate';
import { EntityEditionPanel } from '../EntityEditionPanel';
import { buildEntityAnatomyInputs, buildEntityAnatomyPlace } from '../entity-anatomy-facts';
import { openExternalMaps, supportsWalkingDirections, type MapsTravelMode } from '../maps-handoff';
import type { Entity } from '../types';
import { EditionFactIcon, type EditionFactIconProps } from '../edition-fact-icon';
import { RecordBeatRow, recordBeatLabelColumnWidth, recordBeatRowStyle } from '../RecordBeatRow';
import { RecordPlacePreview } from '../record-place-preview';
import { isQuietRecord } from '../entity-view-model';

export type AnatomySectionProps = {
  readonly entity: Entity;
  readonly onBackToMap?: () => void;
};

type AnatomyFact = {
  readonly key: 'kind' | 'where' | 'era' | 'evidence';
  readonly label: string;
  readonly value: string;
  readonly icon: EditionFactIconProps;
};

function factsFor(entity: Entity): readonly AnatomyFact[] {
  const inputs = buildEntityAnatomyInputs(entity);
  return [
    {
      key: 'kind',
      label: 'Kind',
      value: inputs.kindLabel,
      icon: { variant: 'record-kind', kind: inputs.kind, muted: true },
    },
    {
      key: 'where',
      label: 'Where',
      value: inputs.whereLabel,
      icon: { variant: 'record-where' },
    },
    {
      key: 'era',
      label: 'Era',
      value: inputs.eraLabel,
      icon: { variant: 'record-era' },
    },
    {
      key: 'evidence',
      label: 'Evidence',
      value: inputs.evidenceLabel,
      icon: { variant: 'record-evidence', tier: inputs.evidenceTier },
    },
  ];
}

/** Hands the record's public anchor to the device's maps app, and says so when it cannot. */
function useOpenInMaps(entity: Entity) {
  const [error, setError] = useState<string | undefined>(undefined);
  const place = buildEntityAnatomyPlace(entity);

  async function open(travelMode: MapsTravelMode = 'view') {
    if (!place) {
      setError('No public coordinates are available for this record yet.');
      return;
    }
    triggerLightImpact();
    setError(undefined);
    const result = await openExternalMaps({
      lat: place.lat,
      lng: place.lng,
      ...(entity.displayName ? { label: entity.displayName } : {}),
      travelMode,
      ...(place.precision ? { precision: place.precision } : {}),
    });
    if (result !== 'opened') {
      setError('Could not open Maps. Try again, or use View on national map inside BlackStory.');
    }
  }

  return { place, open, error };
}

/**
 * Dark-mode precision-ring card so the light-paper Blender artwork never pops out as a cream
 * rectangle on Obsidian Ink. Shares the exact honesty vocabulary from `PrecisionPlate`.
 */
function DarkPrecisionPlateCard({
  precision,
  caption,
}: {
  readonly precision?: string;
  readonly caption?: string;
}) {
  const theme = useThemeColors();
  const mark = precisionMarkFor(precision);
  const honestyLine = caption ?? PRECISION_HONESTY_LINES[mark];
  const plateHeight = Math.round(48 / PRECISION_PLATE_ASPECT_RATIO);

  return (
    <View
      style={[
        styles.darkPrecisionFrame,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
      testID="record-precision-plate"
    >
      <View
        style={[
          styles.darkPrecisionPlate,
          {
            height: plateHeight,
            backgroundColor: mapColors.dark.land,
            borderColor: theme.border,
          },
        ]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View style={[styles.darkGridH, { backgroundColor: mapColors.dark.line }]} />
        <View style={[styles.darkGridV, { backgroundColor: mapColors.dark.line }]} />
        {mark === 'dot' ? (
          <View style={[styles.darkDot, { backgroundColor: theme.accentGraphic }]} />
        ) : mark === 'ring' ? (
          <View style={[styles.darkRing, { borderColor: theme.accentGraphic }]} />
        ) : (
          <View style={[styles.darkOutline, { borderColor: theme.accentGraphic }]} />
        )}
      </View>
      <View style={styles.darkPrecisionCopy}>
        <Text variant="caption" colorRole="inkMuted" style={styles.darkPrecisionText}>
          {honestyLine}
        </Text>
      </View>
    </View>
  );
}

/**
 * The record's map exhibit with its precision in words and the ways onward. It follows the intro
 * when there is no photograph and follows the claims when there is one.
 * Walking directions are offered ONLY for sited records (P-03: never for city/county/state
 * centroids).
 */
export function RecordMapSection({ entity, onBackToMap }: AnatomySectionProps) {
  const themeName = useThemeName();
  const { place, open, error } = useOpenInMaps(entity);
  const canWalk = Boolean(place && supportsWalkingDirections(place.precision));

  return (
    <View style={styles.map} testID="entity-map-section">
      <RecordPlacePreview
        place={place}
        quiet={isQuietRecord(entity)}
        {...(place ? { onOpenInMaps: () => void open('view') } : {})}
      />

      {place ? (
        themeName === 'dark' ? (
          <DarkPrecisionPlateCard precision={place.precision} caption={place.precisionCaption} />
        ) : (
          <PrecisionPlate
            precision={place.precision}
            caption={place.precisionCaption}
            compact
            testID="record-precision-plate"
          />
        )
      ) : null}

      <View style={styles.actions}>
        {place ? (
          <Button
            label="Open in maps"
            variant="secondary"
            density="compact"
            accessibilityLabel={`Open ${entity.locationLabel || entity.displayName} in Maps at public precision`}
            onPress={() => void open('view')}
          />
        ) : null}
        {canWalk ? (
          <Button
            label="Walking directions"
            variant="secondary"
            density="compact"
            accessibilityLabel={`Walking directions to ${entity.locationLabel || entity.displayName}`}
            accessibilityHint="Opens walking directions in Maps to this documented area or site"
            onPress={() => void open('walk')}
            testID="entity-walk-directions-button"
          />
        ) : null}
        {onBackToMap ? (
          <Button
            label="View on national map"
            variant="secondary"
            density="compact"
            accessibilityLabel={`View ${entity.displayName} on the national map`}
            onPress={() => {
              triggerSelectionHaptic();
              onBackToMap();
            }}
          />
        ) : null}
      </View>

      {error ? <Notice tone="info" title="Maps unavailable" description={error} /> : null}
    </View>
  );
}

/** The record at a glance: kind, where, era and evidence as a ruled list. */
export function AnatomySection({ entity }: Pick<AnatomySectionProps, 'entity'>) {
  const { place, open, error } = useOpenInMaps(entity);
  const inputs = buildEntityAnatomyInputs(entity);
  const facts = factsFor(entity);

  return (
    <EntityEditionPanel
      kicker="Facts"
      title="Record at a glance"
      icon="information-circle-outline"
      testID="entity-anatomy-section"
    >
      <View style={styles.factsList} accessibilityLabel="Record at a glance">
        {facts.map((fact) => (
          <RecordBeatRow
            key={fact.key}
            label={fact.label}
            leading={<EditionFactIcon {...fact.icon} />}
            value={fact.value}
            testID={`entity-anatomy-fact-${fact.key}`}
            labelTestID={`entity-anatomy-fact-label-${fact.key}`}
            {...(fact.key === 'evidence'
              ? {
                  trailing: (
                    <RecordMeter
                      tier={inputs.evidenceTier}
                      decorative
                      testID="entity-anatomy-evidence-meter"
                    />
                  ),
                }
              : {})}
            {...(fact.key === 'where' && place
              ? {
                  onPress: () => void open(),
                  accessibilityLabel: `Where: ${fact.value}. Open in Maps at public precision.`,
                }
              : {})}
          />
        ))}
      </View>
      {error ? <Notice tone="info" title="Maps unavailable" description={error} /> : null}
    </EntityEditionPanel>
  );
}

export const anatomyFactRowStyle = recordBeatRowStyle;
export const anatomyFactLabelColumnWidth = recordBeatLabelColumnWidth;

const styles = StyleSheet.create({
  map: {
    gap: space['3'],
  },
  factsList: {
    flexDirection: 'column',
    gap: space['2'],
    minWidth: 0,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['2'],
  },
  darkPrecisionFrame: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    paddingHorizontal: space['2'],
    paddingVertical: 6,
    gap: space['2'],
  },
  darkPrecisionPlate: {
    width: 48,
    flexShrink: 0,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  darkGridH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    opacity: 0.35,
  },
  darkGridV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth,
    opacity: 0.35,
  },
  darkDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  darkRing: {
    width: 16,
    height: 16,
    borderRadius: radius.full,
    borderWidth: 1.5,
  },
  darkOutline: {
    width: 24,
    height: 15,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  darkPrecisionCopy: {
    flex: 1,
    minWidth: 0,
  },
  darkPrecisionText: {
    fontSize: 11.5,
    lineHeight: 15.5,
  },
});
