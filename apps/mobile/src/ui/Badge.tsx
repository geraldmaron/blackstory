/**
 * Calm flat-matte archival status or confidence indicator. Never relies on color alone:
 * confidence pairs rising 3-bar signal geometry with its text cue; status pairs a subtle
 * semantic accent rule with its text cue.
 */
import { StyleSheet, View, type ViewProps } from 'react-native';

import { RecordMeter } from './RecordMeter';
import { Text } from './Text';
import {
  radius,
  space,
  useConfidenceColors,
  useStatusColors,
  useThemeColors,
  type ConfidenceLevel,
  type StatusName,
} from './tokens';

export type BadgeProps = Omit<ViewProps, 'children'> &
  ({ kind: 'status'; status: StatusName } | { kind: 'confidence'; level: ConfidenceLevel });

export function Badge(props: BadgeProps) {
  const theme = useThemeColors();
  const status = useStatusColors();
  const confidence = useConfidenceColors();
  const pair = props.kind === 'status' ? status[props.status] : confidence[props.level];

  return (
    <View accessible accessibilityRole="text" accessibilityLabel={pair.cue} style={styles.base}>
      {props.kind === 'confidence' ? (
        <RecordMeter tier={props.level} decorative />
      ) : (
        <View
          testID="badge-status-rule"
          style={[styles.statusRule, { backgroundColor: pair.border }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      )}
      <Text variant="caption" style={[styles.label, { color: theme.ink }]}>
        {pair.cue}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  statusRule: {
    width: 3,
    height: 11,
    borderRadius: radius.none,
  },
  label: {
    fontWeight: '500',
  },
});
