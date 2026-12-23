import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildQuietSafeFocusCamera,
  fallbackRecordRowFromLight,
  formatSpatialDistance,
  isSitedPrecision,
  rankSpatialLights,
  suggestLightRecords,
} from './spatial-archive';
import { precisionRank, type Light } from './lights';

function makeLight(
  id: string,
  lng: number,
  lat: number,
  precision: string,
  overrides: Partial<Light> = {},
): Light {
  return {
    i: 0,
    id,
    name: overrides.name ?? id,
    c: [lng, lat],
    first: 1920,
    last: 1920,
    kind: 'place',
    place: 'Durham, North Carolina',
    rank: precisionRank(precision),
    quiet: false,
    href: `/place/${id}`,
    claims: 3,
    sources: 2,
    ...overrides,
  };
}

describe('spatial archive precision honesty (P-03) and radius filtering', () => {
  const durhamCenter: readonly [number, number] = [-78.9019, 35.9963];

  it('classifies site, campus, and neighborhood as sited and excludes city, county, and state', () => {
    assert.equal(isSitedPrecision(precisionRank('address')), true);
    assert.equal(isSitedPrecision(precisionRank('site')), true);
    assert.equal(isSitedPrecision(precisionRank('campus')), true);
    assert.equal(isSitedPrecision(precisionRank('neighborhood')), true);
    assert.equal(isSitedPrecision(precisionRank('city')), false);
    assert.equal(isSitedPrecision(precisionRank('county')), false);
    assert.equal(isSitedPrecision(precisionRank('state')), false);
  });

  it('filters sited records by radius (1mi, 5mi, 25mi, 50mi, all) with no 8-row cap', () => {
    // Generate 12 sited records inside 1 mile (~0.001 deg ~ 0.07 mi apart) plus farther sites.
    const closeSites = Array.from({ length: 12 }, (_, idx) =>
      makeLight(
        `close-${idx}`,
        durhamCenter[0] + idx * 0.0005,
        durhamCenter[1],
        idx % 3 === 0 ? 'site' : idx % 3 === 1 ? 'campus' : 'neighborhood',
        { name: `Site ${idx}` },
      ),
    );
    const threeMiles = makeLight('three-mi', durhamCenter[0], durhamCenter[1] + 0.043, 'site'); // ~3 mi
    const twentyMiles = makeLight('twenty-mi', durhamCenter[0], durhamCenter[1] + 0.29, 'campus'); // ~20 mi
    const fortyMiles = makeLight(
      'forty-mi',
      durhamCenter[0],
      durhamCenter[1] + 0.58,
      'neighborhood',
    ); // ~40 mi
    const farSite = makeLight('atlanta', -84.388, 33.749, 'site', { place: 'Atlanta, Georgia' });
    const cityOnly = makeLight('durham-city', durhamCenter[0], durhamCenter[1], 'city');
    const countyOnly = makeLight('durham-county', durhamCenter[0], durhamCenter[1], 'county');
    const stateOnly = makeLight('nc-state', durhamCenter[0], durhamCenter[1], 'state', {
      place: 'North Carolina',
    });

    const allLights = [
      ...closeSites,
      threeMiles,
      twentyMiles,
      fortyMiles,
      farSite,
      cityOnly,
      countyOnly,
      stateOnly,
    ];
    const anchor = {
      center: durhamCenter,
      label: 'Durham, North Carolina',
      source: 'town' as const,
      townName: 'Durham, North Carolina',
    };

    const oneMi = rankSpatialLights(allLights, anchor, '1mi');
    assert.equal(oneMi.sited.length, 12, 'must not truncate sited results at 8 rows');
    assert.ok(oneMi.sited.every((entry) => entry.miles <= 1));

    const fiveMi = rankSpatialLights(allLights, anchor, '5mi');
    assert.equal(fiveMi.sited.length, 13);
    assert.equal(fiveMi.sited[12]!.light.id, 'three-mi');

    const twentyFiveMi = rankSpatialLights(allLights, anchor, '25mi');
    assert.equal(twentyFiveMi.sited.length, 14);

    const fiftyMi = rankSpatialLights(allLights, anchor, '50mi');
    assert.equal(fiftyMi.sited.length, 15);

    const anyRadius = rankSpatialLights(allLights, anchor, 'all');
    assert.equal(anyRadius.sited.length, 16);
    assert.equal(anyRadius.sited.at(-1)?.light.id, 'atlanta');

    // P-03: city and county records NEVER enter `sited` (no numeric mileage); they appear in `also`.
    assert.equal(
      anyRadius.sited.some(
        (entry) =>
          entry.light.id === 'durham-city' ||
          entry.light.id === 'durham-county' ||
          entry.light.id === 'nc-state',
      ),
      false,
    );
    assert.deepEqual(
      twentyFiveMi.also.map((light) => light.id),
      ['durham-city', 'durham-county'],
    );
    assert.equal(twentyFiveMi.alsoPlaceLabel, 'Durham');
  });

  it('reports nearestOutside when a finite radius has no sited records', () => {
    const farSite = makeLight('atlanta', -84.388, 33.749, 'site', { place: 'Atlanta, Georgia' });
    const result = rankSpatialLights(
      [farSite],
      { center: durhamCenter, label: 'Durham, North Carolina', source: 'device' },
      '5mi',
    );
    assert.equal(result.sited.length, 0);
    assert.equal(result.nearestOutside.length, 1);
    assert.equal(result.nearestOutside[0]!.light.id, 'atlanta');
    assert.equal(result.also.length, 0);
  });

  it('formats sited distances cleanly', () => {
    assert.equal(formatSpatialDistance(0.02), 'under 0.1 mi');
    assert.equal(formatSpatialDistance(0.42), '0.4 mi');
    assert.equal(formatSpatialDistance(14.6), '15 mi');
  });
});

describe('quiet-record camera guard (P-04)', () => {
  it('forces flat pitch, zero bearing, calm ease, and no orbit for quiet records', () => {
    const quietLight = makeLight('quiet-site', -78.9, 36.0, 'site', { quiet: true });
    const camera = buildQuietSafeFocusCamera(quietLight, { currentBearing: 25, still: false });
    assert.equal(camera.mode, 'ease');
    assert.equal(camera.pitch, 0);
    assert.equal(camera.bearing, 0);
    assert.equal(camera.orbit, false);
    assert.ok(camera.duration <= 900);

    const stillCamera = buildQuietSafeFocusCamera(quietLight, { currentBearing: 25, still: true });
    assert.equal(stillCamera.mode, 'jump');
    assert.equal(stillCamera.pitch, 0);
    assert.equal(stillCamera.orbit, false);
  });

  it('allows normal fly and orbit for non-quiet records when motion is enabled', () => {
    const normalLight = makeLight('normal-site', -78.9, 36.0, 'site', { quiet: false });
    const camera = buildQuietSafeFocusCamera(normalLight, { currentBearing: 10, still: false });
    assert.equal(camera.mode, 'fly');
    assert.equal(camera.pitch, 62);
    assert.equal(camera.bearing, 50);
    assert.equal(camera.orbit, true);

    const stillCamera = buildQuietSafeFocusCamera(normalLight, { currentBearing: 10, still: true });
    assert.equal(stillCamera.mode, 'jump');
    assert.equal(stillCamera.orbit, false);
  });
});

describe('record suggestions and fallback row', () => {
  it('ranks exact, prefix, then substring record matches', () => {
    const lights = [
      makeLight('sub', -78.9, 36.0, 'site', { name: 'Old Durham Bank' }),
      makeLight('exact', -78.9, 36.0, 'site', { name: 'Durham' }),
      makeLight('prefix', -78.9, 36.0, 'site', { name: 'Durham School' }),
    ];
    const suggestions = suggestLightRecords('durham', lights, 5);
    assert.deepEqual(
      suggestions.map((item) => item.entityId),
      ['exact', 'prefix', 'sub'],
    );
  });

  it('builds a fallback RecordsRow from a Light', () => {
    const row = fallbackRecordRowFromLight(
      makeLight('r1', -78.9, 36.0, 'site', { name: 'Mechanics and Farmers Bank', sources: 4 }),
    );
    assert.equal(row.name, 'Mechanics and Farmers Bank');
    assert.equal(row.sourceCount, 4);
    assert.equal(row.grade, null);
  });
});
