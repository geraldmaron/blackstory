/**
 * Kind-encoded geometric NightCloth motif strip (docs/ui/redesign-2026-12.md §10).
 *
 * Gives every zero-photo card (67% of the live catalog) an intentional, house-owned visual
 * signature encoded by record kind using pure design-system tokens and zero hardcoded hexes.
 */
import { StyleSheet, View } from 'react-native';

import { useThemeColors } from './tokens';

export type NightClothStripProps = {
  readonly kind?: string;
  readonly height?: number;
  readonly quiet?: boolean;
};

const PATTERNS: Readonly<Record<string, readonly number[]>> = {
  place: [3, 1, 2, 1, 3, 1, 2, 1],
  person: [2, 2, 1, 2, 2, 1, 2, 2],
  organization: [1, 1, 3, 1, 1, 3, 1, 1],
  institution: [1, 1, 3, 1, 1, 3, 1, 1],
  school: [2, 1, 2, 1, 2, 1, 2, 1],
  invention: [4, 1, 1, 4, 1, 1],
  law: [1, 2, 1, 2, 1, 2, 1, 2, 1],
  case: [1, 2, 1, 2, 1, 2, 1, 2, 1],
  event: [2, 1, 3, 1, 2, 1, 3],
  default: [2, 1, 2, 1, 2, 1, 2],
};

export function NightClothStrip({
  kind = 'default',
  height = 4,
  quiet = false,
}: NightClothStripProps) {
  const theme = useThemeColors();
  const segments = PATTERNS[kind] ?? PATTERNS.default;

  return (
    <View
      style={[styles.row, { height, backgroundColor: theme.surfaceSunken }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {segments.map((weight, index) => {
        const isLit = index % 2 === 0;
        const color = quiet
          ? isLit
            ? theme.borderControl
            : theme.surfaceSunken
          : isLit
            ? index % 4 === 0
              ? theme.accentGraphic
              : theme.accentMuted
            : theme.surfaceSunken;
        return <View key={index} style={{ flex: weight, backgroundColor: color }} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    width: '100%',
    flexDirection: 'row',
    overflow: 'hidden',
  },
});
