/**
 * The published grade rule, applied to a strongest-claim level and a count of independent sources.
 * One copy, read by the server figures and the client "work the rule" control.
 */
import {
  confidenceTierFromEvidenceInputs,
  gradeForConfidence,
  type ConfidenceTier,
} from '@repo/public-contracts/evidence';

/** The grade the published rule gives a record with this strongest claim and this many lineages. */
export function gradeFor(tier: ConfidenceTier, independentSources: number): string {
  const keys = Array.from({ length: independentSources }, (_, index) => `source-${index}.org`);
  return (
    gradeForConfidence(
      confidenceTierFromEvidenceInputs({
        strongestClaimLevel: tier,
        citedLineageKeys: keys,
        evidenceLineageKeys: keys,
      }),
    ) ?? 'Not graded'
  );
}

/** The meter level each printed grade draws (A is three lights, "Not graded" is none). */
export function meterLevelFor(grade: string): 'high' | 'medium' | 'low' | 'unrated' {
  return grade === 'A' ? 'high' : grade === 'B' ? 'medium' : grade === 'C' ? 'low' : 'unrated';
}
