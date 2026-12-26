import type { MapFeatureCollection } from '@/features/map';

import {
  BASELINE_FACTS,
  buildArchiveFacts,
  DISCUSSION_BRIEFS,
  PLACE_CHECKS,
  RECORD_CHECKS,
  TIMELINE_CHECKS,
} from './handbook-data';

describe('handbook-data safety and integrity', () => {
  it('excludes harm-adjacent / sensitive and living-person records from live facts (P-01 / P-04)', () => {
    const source: MapFeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'harm-1',
          geometry: { type: 'Point', coordinates: [-90, 32] },
          properties: {
            entityId: 'harm-1',
            kind: 'event',
            displayName: 'Sensitive Historical Event',
            precision: 'city',
            mapTone: 'sensitive',
            confidenceTier: 'high',
            oneLineStory:
              'A long enough summary string that must still be excluded for sensitivity.',
          },
        },
        {
          type: 'Feature',
          id: 'living-1',
          geometry: { type: 'Point', coordinates: [-95.37, 29.76] },
          properties: {
            entityId: 'living-1',
            kind: 'person',
            displayName: 'Living Protected Subject',
            precision: 'city',
            status: 'living (protected)',
            confidenceTier: 'high',
            oneLineStory:
              'A long enough summary string that must still be excluded for living protection.',
          },
        },
        {
          type: 'Feature',
          id: 'safe-1',
          geometry: { type: 'Point', coordinates: [-78.9, 35.99] },
          properties: {
            entityId: 'safe-1',
            kind: 'institution',
            displayName: 'Lincoln Hospital (Durham)',
            precision: 'address',
            stateName: 'North Carolina',
            eraBuckets: ['1900s'],
            confidenceTier: 'high',
            evidenceCount: 3,
            oneLineStory:
              'Founded in 1901 in Durham, Lincoln Hospital served Black residents and trained nurses across North Carolina.',
          },
        },
      ],
    };

    const facts = buildArchiveFacts(source);
    expect(facts.some((f) => f.entityId === 'harm-1')).toBe(false);
    expect(facts.some((f) => f.entityId === 'living-1')).toBe(false);
    expect(facts.some((f) => f.entityId === 'safe-1')).toBe(true);
    expect(facts.length).toBe(BASELINE_FACTS.length + 1);
  });

  it('carries an explicit source receipt on every baseline fact, check, and discussion brief', () => {
    for (const fact of BASELINE_FACTS) {
      expect(fact.source.length).toBeGreaterThan(5);
      expect(fact.headline).not.toContain('—');
    }
    for (const item of TIMELINE_CHECKS) {
      expect(item.source.length).toBeGreaterThan(5);
    }
    for (const item of PLACE_CHECKS) {
      expect(item.source.length).toBeGreaterThan(5);
      expect(item.choices).toContain(item.answer);
    }
    for (const item of RECORD_CHECKS) {
      expect(item.source.length).toBeGreaterThan(5);
    }
    for (const brief of DISCUSSION_BRIEFS) {
      expect(brief.statSource.length).toBeGreaterThan(5);
      expect(brief.points.length).toBeGreaterThan(0);
    }
  });
});
