/**
 * Quiet sensitivity context line (P-04 dignity). `entity.sensitivity` stays visible as calm
 * editorial framing beside a neutral hairline rule — zero heavy box, zero alarm hue, distinct
 * from any stale-copy status strip.
 */
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Text, space, useThemeColors } from '@/ui';
import { humanizeToken } from '../format';
import type { EntitySensitivity } from '../types';

export type SensitivityBannerProps = {
  readonly sensitivity: EntitySensitivity;
};

export function SensitivityBanner({ sensitivity }: SensitivityBannerProps) {
  const theme = useThemeColors();
  const label = `Context: ${humanizeToken(sensitivity.class)}`;

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${label}. ${sensitivity.note}`}
      testID="sensitivity-banner"
      style={[styles.wrap, { borderLeftColor: theme.borderControl }]}
    >
      <View style={styles.headingRow}>
        <Ionicons
          name="information-circle-outline"
          size={14}
          color={theme.inkMuted}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
        <Text variant="caption" colorRole="ink" style={styles.title}>
          {label}
        </Text>
      </View>
      <Text variant="caption" colorRole="inkMuted" style={styles.note}>
        {sensitivity.note}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderLeftWidth: 2,
    paddingLeft: space['3'],
    paddingRight: space['1'],
    paddingVertical: 2,
    gap: 2,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  title: {
    fontWeight: '600',
  },
  note: {
    lineHeight: 18,
  },
});
