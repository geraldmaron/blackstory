/**
 * Chronology: the record's dated spans, omitted when it has none.
 *
 * Bodies run through `stripInternalIds` before they render. The generator appends the claim ids a
 * dated statement rests on — "In effect from 1840, ongoing as of this release. Basis:
 * plantation_…_claim_0, plantation_…_claim_1, …" — which arrived on the record page as four lines
 * of database key in the middle of the reader's chronology.
 */
import { StyleSheet, View } from 'react-native';
import { containsInternalId, stripInternalIds } from '@repo/public-contracts/narrative-text';
import { Text, radius, space, useThemeColors } from '@/ui';
import { EntityEditionPanel } from '../EntityEditionPanel';
import { SECTION_HEADINGS } from '../copy';
import { datePrecisionCaption } from '../format';
import type { TimelineEvent } from '../types';

export type TimelineSectionProps = {
  readonly timeline: readonly TimelineEvent[];
};

export function TimelineSection({ timeline }: TimelineSectionProps) {
  const theme = useThemeColors();
  if (timeline.length === 0) {
    return null;
  }

  return (
    <EntityEditionPanel
      kicker="Chronology"
      title={SECTION_HEADINGS.timeline}
      icon="time-outline"
      testID="entity-timeline-section"
    >
      <View style={styles.list}>
        {timeline.map((event, idx) => {
          const body = event.body ? stripInternalIds(event.body) : '';
          // A body that is nothing but ids leaves nothing to say; the dated heading still stands.
          const showBody = body.length > 0 && !containsInternalId(body);
          const isLast = idx === timeline.length - 1;
          return (
            <View key={event.id} style={styles.itemRow}>
              <View style={styles.railColumn} accessibilityElementsHidden>
                <View style={[styles.dot, { backgroundColor: theme.accent }]} />
                {!isLast ? <View style={[styles.line, { backgroundColor: theme.border }]} /> : null}
              </View>
              <View style={styles.itemBody}>
                <Text variant="meta" colorRole="inkMuted">
                  {event.atLabel} · {datePrecisionCaption(event.datePrecision)}
                </Text>
                <Text variant="bodySmall" style={styles.eventTitle}>
                  {event.title}
                </Text>
                {showBody ? (
                  <Text variant="caption" colorRole="inkMuted">
                    {body}
                  </Text>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
      <Text variant="caption" colorRole="inkMuted">
        Dated status changes and relationship timespans published for this record.
      </Text>
    </EntityEditionPanel>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: space['2'],
  },
  itemRow: {
    flexDirection: 'row',
    gap: space['2'],
  },
  railColumn: {
    width: 12,
    alignItems: 'center',
    paddingTop: space['1'],
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
  },
  line: {
    width: 1,
    flex: 1,
    marginTop: space['1'],
  },
  itemBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
    paddingBottom: 2,
  },
  eventTitle: {
    fontWeight: '600',
  },
});
