/**
 * Beats 02–04: relevance, historical context, and optional further reading.
 */
import { View } from 'react-native';
import { reflowNarrativeText } from '@repo/public-contracts/narrative-text';
import { Text, space } from '@/ui';
import { EntityEditionPanel } from '../EntityEditionPanel';
import { RecordGapNotice } from '../RecordGapNotice';
import { SECTION_HEADINGS } from '../copy';
import { MAX_EXTENDED_NARRATIVE_CHARS } from '../types';
import type { Entity } from '../types';

export type NarrativeSectionsProps = {
  readonly entity: Entity;
};

export function NarrativeSections({ entity }: NarrativeSectionsProps) {
  const narrative = entity.extendedNarrative;
  const narrativeTruncated =
    narrative !== undefined && narrative.length >= MAX_EXTENDED_NARRATIVE_CHARS;

  return (
    <View style={{ gap: space['5'] }}>
      <EntityEditionPanel
        kicker="Relevance"
        title={SECTION_HEADINGS.relevance}
        icon="sparkles-outline"
        testID="entity-relevance-section"
      >
        {entity.relevanceExplanation.trim().length > 0 ? (
          <Text variant="editorial">{reflowNarrativeText(entity.relevanceExplanation)}</Text>
        ) : (
          <RecordGapNotice kind="relevance" />
        )}
      </EntityEditionPanel>

      <EntityEditionPanel
        kicker="Context"
        title={SECTION_HEADINGS.context}
        icon="library-outline"
        testID="entity-context-section"
      >
        {entity.historicalContext.trim().length > 0 ? (
          <Text variant="editorial">{reflowNarrativeText(entity.historicalContext)}</Text>
        ) : (
          <RecordGapNotice kind="context" />
        )}
      </EntityEditionPanel>

      {narrative && narrative.trim().length > 0 ? (
        <EntityEditionPanel
          kicker="Reading"
          title={SECTION_HEADINGS.furtherReading}
          icon="reader-outline"
          testID="entity-reading-section"
        >
          <Text variant="editorial">{reflowNarrativeText(narrative)}</Text>
          {narrativeTruncated ? (
            <Text variant="caption" colorRole="inkMuted">
              This passage has been shortened for display.
            </Text>
          ) : null}
        </EntityEditionPanel>
      ) : null}
    </View>
  );
}
