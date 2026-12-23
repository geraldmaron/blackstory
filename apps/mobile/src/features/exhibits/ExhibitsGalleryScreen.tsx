/**
 * Dedicated gallery screen for BlackStory's bundled Blender patent models and spatial plates.
 * Renders all three interactive exhibits inline with links to each full sourced record.
 */
import { useLayoutEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router, useNavigation } from 'expo-router';
import { cabinetBed } from '@repo/public-contracts/cabinet-bed';
import { haytiCorridor, trafficSignal } from '@repo/public-contracts/schematic-exhibits';

import { CabinetBedExhibit } from '@/features/entity/sections/cabinet-bed-exhibit';
import { SchematicExhibit } from '@/features/entity/sections/schematic-exhibit';
import {
  Button,
  LedgerSectionLabel,
  ScreenCanvas,
  ScreenHeader,
  screenScrollInsets,
  space,
} from '@/ui';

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
      title: 'Inventions & Models',
      headerTitle: 'Inventions & Models',
      headerBackTitle: 'Archive',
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
          kicker="Patent & spatial models"
          title="Inventions & Models"
          dek="Interactive 3D patent models and spatial plates rendered from primary filings and historical records."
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
