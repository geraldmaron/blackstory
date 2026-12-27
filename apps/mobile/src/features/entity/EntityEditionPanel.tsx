/**
 * One section of a record: a 2px ink rule opens it (docs/ui/DESIGN.md section 7.4), a mono label
 * says what it is, then its title and body. Sections are not numbered; only claims are.
 */
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Text, space, useThemeColors } from '@/ui';
import { SectionHeading, type SectionHeadingLevel } from './sections/SectionHeading';

export type EntityEditionPanelProps = {
  readonly kicker: string;
  readonly title: string;
  readonly titleLevel?: SectionHeadingLevel;
  /** Optional subtle copper icon paired with the mono kicker. */
  readonly icon?: keyof typeof Ionicons.glyphMap;
  readonly children: ReactNode;
  readonly testID?: string;
};

export function EntityEditionPanel({
  kicker,
  title,
  titleLevel = 2,
  icon,
  children,
  testID,
}: EntityEditionPanelProps) {
  const theme = useThemeColors();

  return (
    <View testID={testID} style={styles.panel}>
      <View style={[styles.header, { borderTopColor: theme.ink }]}>
        <View style={styles.kickerRow}>
          {icon ? (
            <Ionicons
              name={icon}
              size={12}
              color={theme.accent}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
          ) : null}
          <Text variant="meta" colorRole="inkMuted" style={styles.label}>
            {kicker}
          </Text>
        </View>
        <SectionHeading level={titleLevel}>{title}</SectionHeading>
      </View>
      <View style={styles.body}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: space['2'],
  },
  header: {
    gap: space['1'],
    paddingTop: space['2'],
    borderTopWidth: 2,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  label: {
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  body: {
    gap: space['2'],
  },
});
