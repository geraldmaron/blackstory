'use client';

/**
 * Work the grade rule: pick the strongest claim and the independent sources, and the grade the
 * published rule gives appears below. The grade comes from `gradeFor`, never a typed-out table.
 */
import React, { useState } from 'react';
import { Segmented } from '@repo/ui';
import type { ConfidenceTier } from '@repo/public-contracts/evidence';
import { GradeMeter } from '../../components/evidence/EvidenceList';
import { gradeFor, meterLevelFor } from './grade-rule';
import { RECORD_GRADE_DEFINITIONS } from './methodology-copy';

void React;

const CLAIMS = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
] as const;

const SOURCES = [
  { value: '0', label: 'None' },
  { value: '1', label: 'One' },
  { value: '2', label: 'Two or more' },
] as const;

export function GradeTry() {
  const [claim, setClaim] = useState<string>('high');
  const [sources, setSources] = useState<string>('2');
  const grade = gradeFor(claim as ConfidenceTier, Number(sources));
  const meaning = RECORD_GRADE_DEFINITIONS.find((entry) => entry.grade === grade)?.meaning;

  return (
    <div className="ds-grade-try">
      <div className="ds-grade-try__choice">
        <span className="ds-grade-try__label" aria-hidden="true">
          Strongest claim
        </span>
        <Segmented
          label="Strongest claim"
          name="grade-try-claim"
          options={CLAIMS}
          value={claim}
          onChange={setClaim}
        />
      </div>
      <div className="ds-grade-try__choice">
        <span className="ds-grade-try__label" aria-hidden="true">
          Independent sources
        </span>
        <Segmented
          label="Independent sources"
          name="grade-try-sources"
          options={SOURCES}
          value={sources}
          onChange={setSources}
        />
      </div>
      <div className="ds-grade-try__result" aria-live="polite">
        <GradeMeter level={meterLevelFor(grade)} />
        <span className="ds-grade-try__grade">{grade}</span>
        <p className="ds-grade-try__meaning">{meaning}</p>
      </div>
    </div>
  );
}
