/**
 * Dedicated gallery screen for BlackStory's bundled Blender patent models and spatial plates.
 * Renders all three interactive exhibits inline with links to each full sourced record.
 */
import { useLayoutEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router, useNavigation } from 'expo-router';
import { cabinetBed } from '@repo/public-contracts/cabinet-bed';
import {
  SCHEMATIC_EXHIBITS,
  haytiCorridor,
  trafficSignal,
} from '@repo/public-contracts/schematic-exhibits';

import { CabinetBedExhibit } from '@/features/entity/sections/cabinet-bed-exhibit';
import { SchematicExhibit } from '@/features/entity/sections/schematic-exhibit';
import {
  Button,
  LedgerRow,
  LedgerSectionLabel,
  NavIcon,
  ScreenCanvas,
  ScreenHeader,
  screenScrollInsets,
  space,
} from '@/ui';
import { REMOTE_INVENTION_MEDIA } from './remote-exhibit-media';

export type ExhibitsGalleryScreenProps = {
  readonly isOnline?: boolean;
  readonly onOpenEntity?: (entityId: string) => void;
};

export function ExhibitsGalleryScreen({
  isOnline = true,
  onOpenEntity,
}: ExhibitsGalleryScreenProps) {
  const navigation = useNavigation();

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Patent Exhibits',
      headerTitle: 'Patent Exhibits',
      headerBackTitle: 'Back',
      headerLargeTitle: false,
      headerBackButtonDisplayMode: 'minimal',
    });
  }, [navigation]);

  function handleOpenEntity(entityId: string) {
    if (onOpenEntity) {
      onOpenEntity(entityId);
      return;
    }
    router.push(`/entity/${entityId}`);
  }

  return (
    <ScreenCanvas edges={['left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} testID="exhibits-gallery-screen">
        <ScreenHeader
          kicker="Patent & spatial plates"
          title="Patent Exhibits"
          dek="Animated patent reconstructions and step plates rendered from primary filings and historical records."
          dense={false}
        />

        <View style={styles.exhibitBlock}>
          <LedgerSectionLabel meta="1885">Sarah E. Goode’s Cabinet Bed</LedgerSectionLabel>
          <CabinetBedExhibit isOnline={isOnline} />
          <Button
            label="Open full sourced record"
            variant="secondary"
            accessibilityLabel="Open full sourced record for Sarah E. Goode’s Cabinet Bed"
            onPress={() => handleOpenEntity(cabinetBed.id)}
          />
        </View>

        <View style={styles.exhibitBlock}>
          <LedgerSectionLabel ruleAbove meta="1923">
            Garrett A. Morgan’s Traffic Signal
          </LedgerSectionLabel>
          <SchematicExhibit exhibit={trafficSignal} isOnline={isOnline} />
          <Button
            label="Open full sourced record"
            variant="secondary"
            accessibilityLabel="Open full sourced record for Garrett A. Morgan’s Traffic Signal"
            onPress={() =>
              handleOpenEntity(trafficSignal.entityIds[0] ?? 'inv_morgan_traffic_signal')
            }
          />
        </View>

        <View style={styles.exhibitBlock}>
          <LedgerSectionLabel ruleAbove meta="1960s">
            Durham’s Hayti Corridor
          </LedgerSectionLabel>
          <SchematicExhibit exhibit={haytiCorridor} isOnline={isOnline} />
          <Button
            label="Open full sourced record"
            variant="secondary"
            accessibilityLabel="Open full sourced record for Durham’s Hayti Corridor"
            onPress={() => handleOpenEntity(haytiCorridor.entityIds[0] ?? 'ent_hayti_durham_001')}
          />
        </View>

        <View style={styles.exhibitBlock}>
          <LedgerSectionLabel
            ruleAbove
            meta={`${Object.keys(REMOTE_INVENTION_MEDIA).length} plates`}
          >
            More patent reconstructions
          </LedgerSectionLabel>
          {SCHEMATIC_EXHIBITS.filter(
            (spec) => spec.id in REMOTE_INVENTION_MEDIA && spec.entityIds.length > 0,
          ).map((spec, index, list) => (
            <LedgerRow
              key={spec.id}
              title={spec.title}
              slug={spec.label}
              summary={spec.description}
              leading={<NavIcon name="invention" size={20} />}
              showChevron
              showDivider={index < list.length - 1}
              onPress={() => handleOpenEntity(spec.entityIds[0]!)}
              accessibilityLabel={`${spec.title}. Opens animated patent reconstruction and sourced record.`}
            />
          ))}
        </View>
      </ScrollView>
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  content: {
    ...screenScrollInsets,
    gap: space['6'],
    paddingBottom: space['12'],
  },
  exhibitBlock: {
    gap: space['3'],
  },
});
