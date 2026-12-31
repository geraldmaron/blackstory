/**
 * Canonical flat-matte archival Evidence Grade & Source Count readout.
 *
 * Pairs the rising 3-bar `RecordMeter` with plain `evidenceLabel(tier, sourceCount)` text
 * ("Grade A · 3 sources", "Not graded") directly on the surface — zero bordered pill clutter,
 * zero duplicate shield icons, and never communicated by color alone.
 */
import { StyleSheet, View } from 'react-native';

import type { ConfidenceTier } from '@repo/public-contracts/evidence';
import { evidenceLabel, evidenceMeterLabel } from '@/lib/evidence-words';

import { RecordMeter } from './RecordMeter';
import { Text } from './Text';
import { space, useThemeColors } from './tokens';

export type EvidenceBadgeProps = {
  readonly tier: ConfidenceTier | string;
  /** Number of cited sources, when known. Omitted when the surface does not carry source counts. */
  readonly sourceCount?: number;
  /** True when an ancestor pressable already speaks the evidence summary in its accessibilityLabel. */
  readonly decorative?: boolean;
  readonly testID?: string;
};

export function EvidenceBadge({
  tier,
  sourceCount,
  decorative = false,
  testID = 'evidence-badge',
}: EvidenceBadgeProps) {
  const theme = useThemeColors();
  const isGraded = tier === 'high' || tier === 'medium' || tier === 'low';
  const textLabel = evidenceLabel(tier, sourceCount);
  const spokenLabel = evidenceMeterLabel(tier, sourceCount);

  return (
    <View
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : 'text'}
      accessibilityLabel={decorative ? undefined : spokenLabel}
      accessibilityElementsHidden={decorative}
      importantForAccessibility={decorative ? 'no-hide-descendants' : undefined}
      testID={testID}
      style={styles.inline}
    >
      <RecordMeter tier={tier} decorative />
      <Text
        variant="caption"
        style={[styles.label, { color: isGraded ? theme.ink : theme.inkMuted }]}
      >
        {textLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space['2'],
  },
  label: {
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.1,
  },
});
