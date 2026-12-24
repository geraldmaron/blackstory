import { makeFeature } from '@/features/explore/__fixtures__/features';
import { MAP_MAX_ZOOM } from '@/features/map/mapCamera';
import {
  DEFAULT_SPATIAL_RADIUS,
  SPATIAL_RADIUS_OPTIONS,
  distanceMiles,
  formatDistanceAccessibility,
  formatDistanceMiles,
  isPlaceLevelPrecision,
  isSitedPrecision,
  partitionFeaturesByAnchor,
  placeHeadingName,
  radiusMilesFor,
  zoomForSpatialRadius,
  type SpatialAnchor,
} from '../spatial-math';

const DURHAM_ANCHOR: SpatialAnchor = {
  lat: 35.994,
  lng: -78.8986,
  label: 'Durham, NC',
  kind: 'device',
  city: 'Durham',
  statePostalCode: 'NC',
  stateName: 'North Carolina',
};

describe('spatial-math — Haversine & formatting', () => {
  it('computes 0 miles for identical coordinates and accurate mileage between known cities', () => {
    expect(distanceMiles(35.994, -78.8986, 35.994, -78.8986)).toBe(0);
    // Durham, NC to Raleigh, NC is ~21 miles.
    const durhamToRaleigh = distanceMiles(35.994, -78.8986, 35.7796, -78.6382);
    expect(durhamToRaleigh).toBeGreaterThan(19);
    expect(durhamToRaleigh).toBeLessThan(23);
    // Washington, DC to New York, NY is ~204 miles.
    const dcToNyc = distanceMiles(38.9072, -77.0369, 40.7128, -74.006);
    expect(dcToNyc).toBeGreaterThan(200);
    expect(dcToNyc).toBeLessThan(210);
  });

  it('returns Infinity for non-finite coordinates', () => {
    expect(distanceMiles(Number.NaN, -78.9, 35.9, -78.9)).toBe(Infinity);
    expect(distanceMiles(35.9, Infinity, 35.9, -78.9)).toBe(Infinity);
  });

  it('formats sited distances cleanly without excessive precision', () => {
    expect(formatDistanceMiles(0.02)).toBe('< 0.1 mi');
    expect(formatDistanceMiles(0.42)).toBe('0.4 mi');
    expect(formatDistanceMiles(9.94)).toBe('9.9 mi');
    expect(formatDistanceMiles(14.3)).toBe('14 mi');
    expect(formatDistanceMiles(-1)).toBe('');
    expect(formatDistanceAccessibility(0.05)).toBe('Less than 0.1 miles away');
    expect(formatDistanceAccessibility(1.0)).toBe('1.0 mile away');
    expect(formatDistanceAccessibility(2.4)).toBe('2.4 miles away');
    expect(formatDistanceAccessibility(14.3)).toBe('14 miles away');
  });

  it('clamps all radius zooms at or below MAP_MAX_ZOOM (P-03)', () => {
    for (const option of SPATIAL_RADIUS_OPTIONS) {
      expect(zoomForSpatialRadius(option.id)).toBeLessThanOrEqual(MAP_MAX_ZOOM);
    }
    expect(radiusMilesFor(DEFAULT_SPATIAL_RADIUS)).toBe(25);
    expect(radiusMilesFor('all')).toBeNull();
  });
});

describe('spatial-math — precision-honest partitioning (P-03)', () => {
  it('classifies sited precisions vs city/county vs state', () => {
    for (const precision of ['address', 'site', 'institution', 'campus', 'neighborhood']) {
      expect(isSitedPrecision(precision)).toBe(true);
      expect(isPlaceLevelPrecision(precision)).toBe(false);
    }
    for (const precision of ['city', 'county']) {
      expect(isSitedPrecision(precision)).toBe(false);
      expect(isPlaceLevelPrecision(precision)).toBe(true);
    }
    for (const precision of ['state', 'country', 'unknown', '']) {
      expect(isSitedPrecision(precision)).toBe(false);
      expect(isPlaceLevelPrecision(precision)).toBe(false);
    }
  });

  it('sorts sited records ascending by distance within radius and isolates city/county with NO mileage', () => {
    const features = [
      makeFeature('far_site', [-78.6382, 35.7796], {
        label: 'Raleigh Site',
        properties: {
          precision: 'site',
          statePostalCode: 'NC',
          stateName: 'North Carolina',
        } as never,
      }),
      makeFeature('close_campus', [-78.902, 35.997], {
        label: 'Hayti Heritage Center',
        properties: {
          precision: 'campus',
          statePostalCode: 'NC',
          stateName: 'North Carolina',
        } as never,
      }),
      makeFeature('mid_neighborhood', [-78.93, 36.01], {
        label: 'West End District',
        properties: {
          precision: 'neighborhood',
          statePostalCode: 'NC',
          stateName: 'North Carolina',
        } as never,
      }),
      makeFeature('durham_city', [-78.899, 35.995], {
        label: 'Durham Civic Record',
        properties: {
          precision: 'city',
          statePostalCode: 'NC',
          stateName: 'North Carolina',
        } as never,
      }),
      makeFeature('durham_county', [-78.88, 36.04], {
        label: 'Durham County Agricultural Society',
        properties: {
          precision: 'county',
          statePostalCode: 'NC',
          stateName: 'North Carolina',
        } as never,
      }),
      makeFeature('nc_state', [-79.89, 35.215], {
        label: 'North Carolina Statewide Statute',
        properties: {
          precision: 'state',
          statePostalCode: 'NC',
          stateName: 'North Carolina',
        } as never,
      }),
      makeFeature('distant_tx', [-95.37, 29.76], {
        label: 'Houston City Record',
        properties: { precision: 'city', statePostalCode: 'TX', stateName: 'Texas' } as never,
      }),
    ];

    const within5 = partitionFeaturesByAnchor(features, DURHAM_ANCHOR, '5');
    expect(within5.nearbySited.map((m) => m.feature.entityId)).toEqual([
      'close_campus',
      'mid_neighborhood',
    ]);
    expect(within5.nearbySited[0]!.distanceMiles).toBeLessThan(
      within5.nearbySited[1]!.distanceMiles,
    );
    expect(within5.nearbySited[0]!.distanceLabel).toMatch(/mi$/);

    // City and county records appear in alsoInPlace with NO distance field.
    expect(within5.alsoInPlace.map((f) => f.entityId)).toEqual(['durham_city', 'durham_county']);
    expect(within5.nearbySited.some((m) => m.feature.entityId === 'durham_city')).toBe(false);
    expect(within5.nearbySited.some((m) => m.feature.entityId === 'nc_state')).toBe(false);
    expect(within5.alsoInPlace.some((f) => f.entityId === 'nc_state')).toBe(false);
    expect(within5.alsoInPlace.some((f) => f.entityId === 'distant_tx')).toBe(false);

    // Expanding radius to 25 mi brings in Raleigh (~21 mi).
    const within25 = partitionFeaturesByAnchor(features, DURHAM_ANCHOR, '25');
    expect(within25.nearbySited.map((m) => m.feature.entityId)).toEqual([
      'close_campus',
      'mid_neighborhood',
      'far_site',
    ]);
  });

  it('derives honest place headings for "Also on the record in [Place]"', () => {
    expect(placeHeadingName(DURHAM_ANCHOR)).toBe('Durham, NC');
    expect(
      placeHeadingName({
        lat: 35.994,
        lng: -78.8986,
        label: 'Current location',
        kind: 'device',
      }),
    ).toBe('this area');
  });
});
