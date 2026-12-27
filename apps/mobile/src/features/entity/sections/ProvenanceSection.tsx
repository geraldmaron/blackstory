/**
 * Provenance: how far this record has been worked, and when it last changed.
 *
 * This beat used to be a paragraph — "Maturity: Partial Enrichment. Research coverage: Minimal.
 * Maturity labels follow the product constitution vocabulary." — which buried two labeled facts
 * inside a sentence and then explained the vocabulary to a reader who never asked. Both facts are
 * fields, so they are rows in the same rhythm the anatomy beat uses, and coverage carries the
 * shared meter. The vocabulary sentence is gone: it addressed the archive, not the reader.
 */
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { RecordMeter, Text, radius, space, useThemeColors } from '@/ui';
import { EntityEditionPanel } from '../EntityEditionPanel';
import { formatIsoDate, humanizeToken, recordMaturityLabel } from '../format';
import type { Entity } from '../types';

const COVERAGE_LEVELS = ['minimal', 'partial', 'substantial'] as const;
type CoverageLevel = (typeof COVERAGE_LEVELS)[number];

function coverageLevel(value: string | undefined): CoverageLevel | undefined {
  const normalized = value?.trim().toLowerCase();
  return COVERAGE_LEVELS.find((level) => level === normalized);
}

function tracked(value: string): string {
  return value.trim().length > 0 ? formatIsoDate(value) : 'Not yet tracked';
}

export type ProvenanceSectionProps = {
  readonly entity: Entity;
};

export function ProvenanceSection({ entity }: ProvenanceSectionProps) {
  const theme = useThemeColors();
  const coverage = coverageLevel(entity.researchCoverage);

  return (
    <EntityEditionPanel
      kicker="Provenance"
      title="How complete this record is"
      icon="shield-checkmark-outline"
      testID="entity-provenance-section"
    >
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={styles.metricGrid}>
          <View
            style={[
              styles.metricTile,
              { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
            ]}
            testID="entity-provenance-maturity"
          >
            <View style={styles.metricLabelRow}>
              <Ionicons
                name="document-text-outline"
                size={12}
                color={theme.accent}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
              <Text variant="meta" colorRole="inkMuted" style={styles.metricLabel}>
                Research
              </Text>
            </View>
            <Text variant="bodySmall" colorRole="ink" style={styles.metricValue}>
              {recordMaturityLabel(entity.recordMaturity)}
            </Text>
          </View>

          <View
            style={[
              styles.metricTile,
              { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
            ]}
            testID="entity-provenance-coverage"
          >
            <View style={styles.metricLabelRow}>
              <Ionicons
                name="analytics-outline"
                size={12}
                color={theme.accent}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
              <Text variant="meta" colorRole="inkMuted" style={styles.metricLabel}>
                Coverage
              </Text>
            </View>
            <View style={styles.coverageValueRow}>
              <Text variant="bodySmall" colorRole="ink" style={styles.metricValue}>
                {humanizeToken(entity.researchCoverage || 'unknown')}
              </Text>
              {coverage ? (
                <RecordMeter
                  coverage={coverage}
                  decorative
                  testID="entity-provenance-coverage-meter"
                />
              ) : null}
            </View>
          </View>
        </View>

        <View style={[styles.metaList, { borderTopColor: theme.border }]}>
          {entity.revision.releaseId ? (
            <View style={styles.metaRow} testID="entity-provenance-release">
              <Ionicons
                name="layers-outline"
                size={12}
                color={theme.inkMuted}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
              <Text variant="caption" colorRole="inkSubtle" style={styles.metaKey}>
                Release
              </Text>
              <Text variant="meta" colorRole="inkMuted" style={styles.dataValue} numberOfLines={1}>
                {entity.revision.releaseId}
              </Text>
            </View>
          ) : null}
          <View style={styles.metaRow} testID="entity-provenance-updated">
            <Ionicons
              name="time-outline"
              size={12}
              color={theme.inkMuted}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
            <Text variant="caption" colorRole="inkSubtle" style={styles.metaKey}>
              Updated
            </Text>
            <Text variant="meta" colorRole="inkMuted" style={styles.dataValue}>
              {tracked(entity.revision.recordUpdatedAt)}
            </Text>
          </View>
          <View style={styles.metaRow} testID="entity-provenance-generated">
            <Ionicons
              name="git-commit-outline"
              size={12}
              color={theme.inkMuted}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
            <Text variant="caption" colorRole="inkSubtle" style={styles.metaKey}>
              Generated
            </Text>
            <Text variant="meta" colorRole="inkMuted" style={styles.dataValue}>
              {tracked(entity.revision.generatedAt)}
            </Text>
          </View>
        </View>
      </View>
    </EntityEditionPanel>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    padding: space['2'],
    gap: space['2'],
  },
  metricGrid: {
    flexDirection: 'row',
    gap: space['2'],
  },
  metricTile: {
    flex: 1,
    minWidth: 0,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    paddingHorizontal: space['2'],
    paddingVertical: space['2'],
    gap: space['1'],
  },
  metricLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  metricLabel: {
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  metricValue: {
    fontWeight: '600',
  },
  coverageValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    flexWrap: 'wrap',
  },
  metaList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: space['2'],
    gap: space['1'],
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    minWidth: 0,
  },
  metaKey: {
    width: 66,
    flexShrink: 0,
  },
  dataValue: {
    flex: 1,
    minWidth: 0,
  },
});
