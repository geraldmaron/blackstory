/**
 * Beat 05: accepted claims with expandable preview when dense. Rendered before status, matching
 * web's `recordSectionIndex` order (`claims-heading` precedes `status-heading`).
 * Ledger Line: flat claim stacks on canvas (no nested Surface shells).
 */
import { View } from 'react-native';
import { Divider } from '@/ui';
import { EntityEditionPanel } from '../EntityEditionPanel';
import { RecordGapNotice } from '../RecordGapNotice';
import { SECTION_HEADINGS } from '../copy';
import type { Claim } from '../types';
import { ClaimCard } from './ClaimCard';
import { ExpandableSection } from './ExpandableSection';

/** Claims shown before the expand control; remainder stays collapsed until requested. */
export const CLAIMS_PREVIEW_COUNT = 2;

export type ClaimsSectionProps = {
  readonly claims: readonly Claim[];
  readonly isOnline: boolean;
};

export function ClaimsSection({ claims, isOnline }: ClaimsSectionProps) {
  const claimCards = claims.map((claim, claimIndex) => (
    <View key={claim.id}>
      <ClaimCard claim={claim} isOnline={isOnline} number={claimIndex + 1} />
      {claimIndex < claims.length - 1 ? <Divider /> : null}
    </View>
  ));

  return (
    <EntityEditionPanel
      kicker="Claims"
      title={SECTION_HEADINGS.claims}
      icon="checkmark-done-outline"
      testID="entity-claims-section"
    >
      {claims.length === 0 ? (
        <RecordGapNotice kind="claims" />
      ) : (
        <ExpandableSection
          previewCount={CLAIMS_PREVIEW_COUNT}
          items={claimCards}
          itemLabel="claims"
        />
      )}
    </EntityEditionPanel>
  );
}
