/**
 * Canonical flat-matte Evidence Grade & Source Count visual badge.
 *
 * Pairs a semantic shield glyph, the 3-segment canonical `RecordMeter`, and the shared
 * `evidenceLabel(tier, sourceCount)` text ("Grade A · 3 sources", "Not graded") so confidence is
 * never communicated by color alone and reads identically across Explore, Search, and Record detail.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import type { ConfidenceTier } from '@repo/public-contracts/evidence';
import { evidenceLabel, evidenceMeterLabel } from '@/lib/evidence-words';

import { RecordMeter } from './RecordMeter';
import { Text } from './Text';
import { radius, space, useConfidenceColors, useThemeColors } from './tokens';

export type EvidenceBadgeProps = {
  readonly tier: ConfidenceTier | string;
  /** Number of cited sources, when known. Omitted when the surface does not carry source counts. */
  readonly sourceCount?: number;
  /** True when an ancestor pressable already speaks the evidence summary in its accessibilityLabel. */
  readonly decorative?: boolean;
  readonly testID?: string;
};

function shieldIconForTier(tier: ConfidenceTier | string): keyof typeof Ionicons.glyphMap {
  switch (tier) {
    case 'high':
    case 'medium':
      return 'shield-checkmark';
    case 'low':
      return 'shield-outline';
    default:
      return 'help-circle-outline';
  }
}

export function EvidenceBadge({
  tier,
  sourceCount,
  decorative = false,
  testID = 'evidence-badge',
}: EvidenceBadgeProps) {
  const theme = useThemeColors();
  const confidence = useConfidenceColors();

  const palette =
    tier === 'high'
      ? confidence.high
      : tier === 'medium'
        ? confidence.medium
        : tier === 'low'
          ? confidence.low
          : {
              bg: theme.surfaceSunken,
              border: theme.borderControl,
              fg: theme.inkMuted,
            };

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
      style={[
        styles.pill,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
        },
      ]}
    >
      <Ionicons
        name={shieldIconForTier(tier)}
        size={13}
        color={palette.fg}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <RecordMeter tier={tier} decorative />
      <Text variant="meta" style={[styles.label, { color: palette.fg }]}>
        {textLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space['1'],
    paddingHorizontal: space['2'],
    paddingVertical: space['1'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: {
    fontWeight: '600',
  },
});
