import {
  evidenceLabel as contractEvidenceLabel,
  evidenceMeterLabel as contractEvidenceMeterLabel,
  gradeForConfidence as contractGradeForConfidence,
} from '@repo/public-contracts/evidence';

import { evidenceLabel, evidenceMeterLabel, gradeForConfidence } from './evidence-words';

describe('canonical evidence grades', () => {
  it('delegates directly to @repo/public-contracts/evidence across every tier', () => {
    for (const tier of ['high', 'medium', 'low', 'unrated', 'anything']) {
      expect(gradeForConfidence(tier)).toBe(contractGradeForConfidence(tier));
      expect(evidenceLabel(tier)).toBe(contractEvidenceLabel(tier));
      expect(evidenceLabel(tier, 3)).toBe(contractEvidenceLabel(tier, 3));
      expect(evidenceMeterLabel(tier)).toBe(contractEvidenceMeterLabel(tier));
      expect(evidenceMeterLabel(tier, 3)).toBe(contractEvidenceMeterLabel(tier, 3));
    }
  });

  it('prints Grade A/B/C/Not graded and appends source count only when known', () => {
    expect(evidenceLabel('high', 2)).toBe('Grade A · 2 sources');
    expect(evidenceLabel('medium')).toBe('Grade B');
    expect(evidenceLabel('low', 1)).toBe('Grade C · 1 source');
    expect(evidenceLabel('unrated')).toBe('Not graded');
    expect(evidenceMeterLabel('medium', 4)).toBe('Evidence grade B, 4 sources');
    expect(evidenceMeterLabel('unrated')).toBe('Evidence not graded');
  });
});
