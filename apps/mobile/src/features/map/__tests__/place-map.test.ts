import type { MapFeatureCollection } from '../demoMapSource';
import {
  abbreviatePlaceCount,
  buildPlaceMapData,
  placeTier,
  precisionBandFor,
  recordMarkFor,
  STATE_ANCHORS,
  zoomForLocationPrecision,
} from '../place-map';

describe('place-map precision and grouping (web Place Map parity)', () => {
  it('classifies precision into site dots, area rings, and county/state none (failing soft to ring)', () => {
    expect(recordMarkFor('address')).toBe('dot');
    expect(recordMarkFor('site')).toBe('dot');
    expect(recordMarkFor('institution')).toBe('dot');
    expect(recordMarkFor('campus')).toBe('ring');
    expect(recordMarkFor('neighborhood')).toBe('ring');
    expect(recordMarkFor('city')).toBe('ring');
    expect(recordMarkFor('county')).toBe('none');
    expect(recordMarkFor('state')).toBe('none');
    expect(recordMarkFor('country')).toBe('none');
    expect(recordMarkFor('unknown_future_tier')).toBe('ring');
    expect(precisionBandFor('unknown_future_tier')).toBe('area');
  });

  it('abbreviates counts and assigns three web-aligned tiers', () => {
    expect(abbreviatePlaceCount(7)).toBe('7');
    expect(abbreviatePlaceCount(1000)).toBe('1k');
    expect(abbreviatePlaceCount(1200)).toBe('1.2k');
    expect(abbreviatePlaceCount(1460)).toBe('1.5k');
    expect(placeTier(1)).toBe(0);
    expect(placeTier(10)).toBe(1);
    expect(placeTier(100)).toBe(2);
  });

  it('groups records into state tokens, multi-record locality squares, and excludes county/state from point marks', () => {
    const source: MapFeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'site-1',
          geometry: { type: 'Point', coordinates: [-84.39, 33.75] },
          properties: {
            entityId: 'site-1',
            kind: 'institution',
            displayName: 'Site One',
            precision: 'institution',
            statePostalCode: 'GA',
            stateName: 'Georgia',
          },
        },
        {
          type: 'Feature',
          id: 'site-2',
          geometry: { type: 'Point', coordinates: [-84.39, 33.75] },
          properties: {
            entityId: 'site-2',
            kind: 'institution',
            displayName: 'Site Two',
            precision: 'site',
            statePostalCode: 'GA',
            stateName: 'Georgia',
          },
        },
        {
          type: 'Feature',
          id: 'county-only',
          geometry: { type: 'Point', coordinates: [-83.5, 32.8] },
          properties: {
            entityId: 'county-only',
            kind: 'place',
            displayName: 'County Record',
            precision: 'county',
            statePostalCode: 'GA',
            stateName: 'Georgia',
          },
        },
        {
          type: 'Feature',
          id: 'lone-city',
          geometry: { type: 'Point', coordinates: [-73.95, 40.81] },
          properties: {
            entityId: 'lone-city',
            kind: 'place',
            displayName: 'Harlem Record',
            precision: 'city',
            statePostalCode: 'NY',
            stateName: 'New York',
          },
        },
      ],
    };

    const result = buildPlaceMapData(source, { grouped: true });

    // State tokens count every record including county/state precision.
    const gaToken = result.collection.features.find((f) => f.id === 'state:state-ga');
    expect(gaToken?.properties).toMatchObject({
      level: 'state',
      postal: 'GA',
      mapName: 'Georgia',
      point_count: 3,
      point_count_abbreviated: '3',
    });
    expect(gaToken?.geometry.coordinates).toEqual(STATE_ANCHORS.GA!.anchor);

    const nyToken = result.collection.features.find((f) => f.id === 'state:state-ny');
    expect(nyToken?.properties).toMatchObject({
      level: 'state',
      postal: 'NY',
      point_count: 1,
    });

    // Multi-record square emits a numeral-only token; lone visible city emits no redundant "1" square.
    const squareTokens = result.collection.features.filter(
      (f) => 'level' in f.properties && f.properties.level === 'square',
    );
    expect(
      squareTokens.some((f) => 'point_count' in f.properties && f.properties.point_count === 2),
    ).toBe(true);
    expect(
      squareTokens.some((f) => f.geometry.coordinates[0] > -75 && f.geometry.coordinates[0] < -73),
    ).toBe(false);

    // County-only record draws NO point dot; city record stays at exact redacted coordinate.
    expect(result.collection.features.find((f) => f.id === 'county-only')).toBeUndefined();
    const cityFeature = result.collection.features.find((f) => f.id === 'lone-city');
    expect(cityFeature?.geometry.coordinates).toEqual([-73.95, 40.81]);
    expect(cityFeature?.properties).toMatchObject({ recordMark: 'ring' });

    // Coincident sites spread deterministically and emit leaders back to their true coordinate.
    expect(result.leaders.features).toHaveLength(2);
    const site1 = result.collection.features.find((f) => f.id === 'site-1');
    const site2 = result.collection.features.find((f) => f.id === 'site-2');
    expect(site1?.geometry.coordinates).not.toEqual(site2?.geometry.coordinates);
  });

  it('uses documented non-water overrides for AK, HI, FL, MI, and MD anchors', () => {
    expect(STATE_ANCHORS.FL!.anchor).toEqual([-81.5, 28.5]);
    expect(STATE_ANCHORS.MI!.anchor).toEqual([-84.5, 43.3]);
    expect(STATE_ANCHORS.MD!.anchor).toEqual([-76.8, 39.2]);
    expect(STATE_ANCHORS.HI!.anchor).toEqual([-157.86, 21.31]);
    expect(STATE_ANCHORS.AK!.anchor).toEqual([-152.0, 64.0]);
  });

  it('matches locator zoom to stored precision without sharpening county or state records', () => {
    expect(zoomForLocationPrecision('address')).toBe(12);
    expect(zoomForLocationPrecision('city')).toBe(10);
    expect(zoomForLocationPrecision('county')).toBe(8);
    expect(zoomForLocationPrecision('state')).toBe(6);
  });
});
