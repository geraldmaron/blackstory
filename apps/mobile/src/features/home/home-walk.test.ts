import { DEMO_MAP_SOURCE, type MapFeatureCollection } from '@/features/map/demoMapSource';
import { selectHomeWalk } from './home-walk';

function makeFeature(id: string, displayName: string, mapTone?: string) {
  const base = DEMO_MAP_SOURCE.features[0];
  return {
    ...base,
    id,
    properties: {
      ...base.properties,
      entityId: id,
      displayName,
      oneLineStory: `${displayName} documented in primary records.`,
      precision: 'site',
      confidenceTier: 'high' as const,
      evidenceCount: 5,
      ...(mapTone ? { mapTone } : { mapTone: undefined }),
    },
  };
}

describe('selectHomeWalk', () => {
  it('picks the curated Durham walk when its documented stops exist in the release', () => {
    const source: MapFeatureCollection = {
      type: 'FeatureCollection',
      features: [
        makeFeature(
          'ent_research_case_20260902_black-wall-street-parrish-street-durham',
          'Black Wall Street',
        ),
        makeFeature(
          'ent_research_case_20260902_mechanics-and-farmers-bank-durham',
          'Mechanics & Farmers Bank',
        ),
        makeFeature('gap_st_joseph_s_ame_church', "St. Joseph's AME Church"),
        makeFeature('nrhp-black-heritage-13001026', 'Hillside High School'),
      ],
    };

    const walk = selectHomeWalk(source);
    expect(walk.isCuratedDurham).toBe(true);
    expect(walk.placeLabel).toBe('Durham, NC');
    expect(walk.stops.map((s) => s.stepLabel)).toEqual([
      'Parrish Street',
      'The bank',
      'The church',
      'The school',
    ]);
  });

  it('falls back to well-evidenced non-quiet sited records when Durham IDs are absent', () => {
    const source: MapFeatureCollection = {
      type: 'FeatureCollection',
      features: [
        makeFeature('ent_quiet', 'Quiet site', 'quiet'),
        makeFeature('ent_good_1', 'Fisk University'),
        makeFeature('ent_good_2', 'Tuskegee Institute'),
      ],
    };

    const walk = selectHomeWalk(source);
    expect(walk.isCuratedDurham).toBe(false);
    expect(walk.stops.map((s) => s.feature.entityId)).toEqual(['ent_good_1', 'ent_good_2']);
  });
});
