/**
 * Editorial section label (`docs/ui/DESIGN.md` section 7.4): Geist Mono, uppercase tracked,
 * opened by a 2px ink rule when `ruleAbove` is set so sections carry clear architectural rhythm.
 */
import { StyleSheet, View } from 'react-native';

import { Divider, type DividerWeight } from './Divider';
import { Text } from './Text';
import { space } from './tokens';

export type LedgerSectionLabelProps = {
  readonly children: string;
  /** Optional meta (counts or short subtitle) aligned opposite the section label. */
  readonly meta?: string;
  /** Draw a full-width rule above the label. */
  readonly ruleAbove?: boolean;
  /**
   * Rule weight when `ruleAbove` is set (`docs/ui/DESIGN.md` section 7.4).
   * Defaults to `'section'` (2px ink rule); pass `'hairline'` for a quieter divider.
   */
  readonly ruleWeight?: DividerWeight;
  readonly testID?: string;
};

export function LedgerSectionLabel({
  children,
  meta,
  ruleAbove = false,
  ruleWeight = 'section',
  testID,
}: LedgerSectionLabelProps) {
  return (
    <View
      style={[styles.wrap, ruleAbove ? styles.wrapWithRule : null]}
      // `accessible` is what makes iOS honor the role and label; without it the rotor is empty.
      accessible
      accessibilityRole="header"
      accessibilityLabel={meta ? `${children}, ${meta}` : children}
      testID={testID}
    >
      {ruleAbove ? (
        <Divider weight={ruleWeight} testID={testID ? `${testID}-rule` : undefined} />
      ) : null}
      <View style={styles.row} testID={testID ? `${testID}-row` : undefined}>
        <Text variant="meta" colorRole="ink" style={[styles.label, styles.title]}>
          {children}
        </Text>
        {meta ? (
          <Text variant="meta" colorRole="inkMuted" style={[styles.label, styles.meta]}>
            {meta}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    gap: space['2'],
    paddingTop: space['1'],
  },
  wrapWithRule: {
    marginTop: space['3'],
  },
  row: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: space['3'],
    rowGap: space['1'],
  },
  label: {
    fontSize: 11,
    lineHeight: 15,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  title: {
    letterSpacing: 1.1,
  },
  meta: {
    letterSpacing: 0.7,
  },
});
