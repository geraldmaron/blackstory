import type { MapFeatureCollection } from '@/features/map';

import {
  ARGUMENT_STANCE_META,
  BASELINE_FACTS,
  buildArchiveFacts,
  buildLiveTimelineChecks,
  DISCUSSION_BRIEFS,
  PLACE_CHECKS,
  RECORD_CHECKS,
  RECORD_CHECK_TOPICS,
  TIMELINE_CHECKS,
  VERDICT_LANE_META,
} from './handbook-data';

describe('handbook-data safety and integrity', () => {
  it('excludes harm-adjacent, massacre, plantation, and living/unknown-status person records even when mapTone is undefined (P-01 / P-04)', () => {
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
            eraBuckets: ['1920s'],
            oneLineStory:
              'A long enough summary string that must still be excluded for sensitivity.',
          },
        },
        {
          type: 'Feature',
          id: 'tulsa-no-tone',
          geometry: { type: 'Point', coordinates: [-95.99, 36.15] },
          properties: {
            entityId: 'disc_tulsa_race_massacre_q1824714',
            kind: 'event',
            displayName: 'Tulsa Race Massacre',
            precision: 'city',
            confidenceTier: 'high',
            eraBuckets: ['1920s'],
            oneLineStory:
              'The Tulsa Race Massacre was a white supremacist attack on Greenwood in 1921.',
          },
        },
        {
          type: 'Feature',
          id: 'dick-rowland-no-tone',
          geometry: { type: 'Point', coordinates: [-95.99, 36.15] },
          properties: {
            entityId: 'disc_dick_rowland_q5273327',
            kind: 'person',
            displayName: 'Dick Rowland',
            status: 'unknown',
            precision: 'city',
            confidenceTier: 'high',
            eraBuckets: ['1920s'],
            oneLineStory:
              'Dick Rowland was a Black shoe shiner in Tulsa whose arrest preceded the 1921 Tulsa Race Massacre.',
          },
        },
        {
          type: 'Feature',
          id: 'living-unknown-person',
          geometry: { type: 'Point', coordinates: [-83.04, 42.33] },
          properties: {
            entityId: 'ent_alexa_canady_001',
            kind: 'person',
            displayName: 'Alexa Canady',
            status: 'unknown',
            precision: 'city',
            confidenceTier: 'high',
            eraBuckets: ['1980s'],
            oneLineStory:
              'Alexa Canady completed her neurosurgical residency at the University of Minnesota.',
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
            eraBuckets: ['2000s'],
            oneLineStory:
              'A long enough summary string that must still be excluded for living protection.',
          },
        },
        {
          type: 'Feature',
          id: 'plantation-1',
          geometry: { type: 'Point', coordinates: [-80.13, 32.9] },
          properties: {
            entityId: 'disc_middleton_place_q6842034',
            kind: 'place',
            displayName: 'Middleton Place',
            precision: 'city',
            confidenceTier: 'high',
            eraBuckets: ['1740s'],
            oneLineStory:
              'According to the landmark nomination, 100 enslaved people labored on the grounds.',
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
        {
          type: 'Feature',
          id: 'safe-2',
          geometry: { type: 'Point', coordinates: [-81.69, 41.5] },
          properties: {
            entityId: 'safe-2',
            kind: 'invention',
            displayName: 'Three-Position Traffic Signal',
            precision: 'city',
            stateName: 'Ohio',
            eraBuckets: ['1920s'],
            confidenceTier: 'high',
            evidenceCount: 2,
            oneLineStory:
              'US Patent 1,475,024 granted Garrett A. Morgan a hand-operated traffic signal with a third warning position in 1923.',
          },
        },
      ],
    };

    const facts = buildArchiveFacts(source);
    expect(facts.some((f) => f.entityId === 'harm-1')).toBe(false);
    expect(facts.some((f) => f.entityId === 'disc_tulsa_race_massacre_q1824714')).toBe(false);
    expect(facts.some((f) => f.entityId === 'disc_dick_rowland_q5273327')).toBe(false);
    expect(facts.some((f) => f.entityId === 'ent_alexa_canady_001')).toBe(false);
    expect(facts.some((f) => f.entityId === 'living-1')).toBe(false);
    expect(facts.some((f) => f.entityId === 'disc_middleton_place_q6842034')).toBe(false);
    expect(facts.some((f) => f.entityId === 'safe-1')).toBe(true);
    expect(facts.some((f) => f.entityId === 'safe-2')).toBe(true);
    expect(facts.length).toBe(BASELINE_FACTS.length + 2);

    const timelines = buildLiveTimelineChecks(source);
    expect(timelines.length).toBe(TIMELINE_CHECKS.length + 1);
    const livePair = timelines[timelines.length - 1]!;
    expect(livePair.optionA.title).not.toMatch(/Massacre|Rowland|Middleton|Canady/i);
    expect(livePair.optionB.title).not.toMatch(/Massacre|Rowland|Middleton|Canady/i);
  });

  it('carries primary receipts, explicit limits, four verdict lanes, and zero em dashes across all entries', () => {
    const allStrings: string[] = [];

    for (const fact of BASELINE_FACTS) {
      expect(fact.source.length).toBeGreaterThan(5);
      allStrings.push(fact.kicker, fact.headline, fact.body, fact.source, fact.shareText);
    }
    for (const item of TIMELINE_CHECKS) {
      expect(item.source.length).toBeGreaterThan(5);
      allStrings.push(item.prompt, item.explanation, item.source);
    }
    for (const item of PLACE_CHECKS) {
      expect(item.source.length).toBeGreaterThan(5);
      expect(item.choices).toContain(item.answer);
      allStrings.push(item.clue, item.explanation, item.source);
    }

    const seenLanes = new Set<string>();
    const seenStances = new Set<string>();
    const seenTopics = new Set<string>();
    for (const item of RECORD_CHECKS) {
      expect(item.source.length).toBeGreaterThan(5);
      expect(item.whatItDoesNotProve.length).toBeGreaterThan(20);
      expect(item.shareReceipt.length).toBeGreaterThan(20);
      expect(ARGUMENT_STANCE_META[item.stance]).toBeDefined();
      expect(VERDICT_LANE_META[item.verdictLane]).toBeDefined();
      seenLanes.add(item.verdictLane);
      seenStances.add(item.stance);
      seenTopics.add(item.topic);
      allStrings.push(
        ARGUMENT_STANCE_META[item.stance].label,
        ARGUMENT_STANCE_META[item.stance].shortLabel,
        item.assumption,
        item.verdict,
        item.detail,
        item.whatItDoesNotProve,
        item.source,
        item.shareReceipt,
      );
    }

    // All three argument stances, four evidence lanes, and seven topics are populated
    expect(seenStances).toEqual(new Set(['back_point', 'answer_pushback', 'sharpen_receipt']));
    expect(seenLanes).toEqual(new Set(['confirmed', 'nuanced', 'contradicted', 'unverified_myth']));
    const configuredTopics = RECORD_CHECK_TOPICS.filter((t) => t.id !== 'all').map((t) => t.id);
    expect(seenTopics).toEqual(new Set(configuredTopics));

    const seenBriefTopics = new Set<string>();
    for (const brief of DISCUSSION_BRIEFS) {
      expect(brief.statSource.length).toBeGreaterThan(5);
      expect(brief.points.length).toBeGreaterThan(0);
      expect(brief.wherePeopleTalkPastEachOther.length).toBeGreaterThan(20);
      seenBriefTopics.add(brief.topic);
      allStrings.push(
        brief.title,
        brief.leadStat,
        brief.leadStatLabel,
        brief.statSource,
        brief.wherePeopleTalkPastEachOther,
        ...brief.points,
        ...brief.questions,
      );
    }
    expect(seenBriefTopics).toEqual(new Set(configuredTopics));
    expect(DISCUSSION_BRIEFS.length).toBeGreaterThanOrEqual(20);

    for (const text of allStrings) {
      expect(text).not.toContain('—');
    }
  });
});
