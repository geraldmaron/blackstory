import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ExploreMapFeature } from '../map-experience/build-explore-map-source';
import {
  eraLabel,
  freshness,
  fromLightRows,
  precisionRank,
  proofLabel,
  toLightRow,
  townCounts,
  type Light,
} from './lights';

const feature = (over: Record<string, unknown>): ExploreMapFeature =>
  ({
    type: 'Feature',
    id: 'a',
    geometry: { type: 'Point', coordinates: [-78.90191234, 35.99631234] },
    properties: {
      entityId: 'a',
      href: '/entity/a',
      kind: 'place',
      displayName: 'A bank',
      precision: 'address',
      eraBuckets: ['1930s', '1900s'],
      evidenceCount: 4,
      sourceCount: 1,
      jurisdictionLabel: 'Durham, North Carolina',
      ...over,
    },
  }) as unknown as ExploreMapFeature;

test('a campus and a city are never ranked as a known site', () => {
  assert.equal(precisionRank('address'), 5);
  assert.equal(precisionRank('site'), 5);
  assert.equal(precisionRank('campus'), 4);
  assert.equal(precisionRank('neighborhood'), 3);
  assert.equal(precisionRank('city'), 2);
  assert.equal(precisionRank('county'), 1);
  assert.equal(precisionRank('state'), 0);
  // An unclassified precision is never sharpened.
  assert.ok(precisionRank('somewhere') < 3);
});

test('a row round-trips, with the decade span and a rounded point', () => {
  const [light] = fromLightRows([toLightRow(feature({}))]);
  assert.deepEqual(light?.c, [-78.90191, 35.99631]);
  assert.equal(light?.first, 1900);
  assert.equal(light?.last, 1930);
  assert.equal(light?.quiet, false);
  assert.equal(eraLabel(light!), '1900s to 1930s');
  assert.equal(proofLabel(light!), '4 claims on the record, 1 source');
});

test('a sensitivity class is the quiet state, and no date says so', () => {
  const [light] = fromLightRows([
    toLightRow(feature({ sensitivityClass: 'violence_associated', eraBuckets: [] })),
  ]);
  assert.equal(light?.quiet, true);
  assert.equal(eraLabel(light!), 'Date not on record');
});

test('only a record with a real site is ranked by distance; the rest are listed by town', async () => {
  const { nearTo, topCities } = await import('./lights');
  const at = (
    id: string,
    lng: number,
    lat: number,
    precision: string,
    place = 'Durham, North Carolina',
  ) =>
    fromLightRows([
      toLightRow(feature({ entityId: id, precision, jurisdictionLabel: place, displayName: id })),
    ]).map((light) => ({ ...light, c: [lng, lat] as const }))[0]!;
  const bank = at('bank', -78.9019, 35.9963, 'address');
  const school = at('school', -78.9022, 35.9843, 'site');
  const cityOnly = at('city-only', -78.9, 35.99, 'city');
  const far = at('far', -84.39, 33.75, 'site', 'Atlanta, Georgia');
  const lights = [far, cityOnly, school, bank];

  const near = nearTo(lights, [-78.9019, 35.9963]);
  assert.deepEqual(
    near.sited.map((entry) => entry.light.id),
    ['bank', 'school', 'far'],
  );
  assert.deepEqual(
    near.also.map((light) => light.id),
    ['city-only'],
  );
  assert.equal(near.far, false);
  assert.ok(near.sited[1]!.miles > 0.5 && near.sited[1]!.miles < 1.2);

  // Los Angeles: nothing within fifty miles, and the page can say how far the nearest is.
  const west = nearTo(lights, [-118.24, 34.05]);
  assert.equal(west.far, true);
  assert.equal(west.also.length, 0);

  // A record the reader picked on the map leads its own list even at city precision.
  assert.equal(nearTo(lights, cityOnly.c, cityOnly).sited[0]?.light.id, 'city-only');
  // And ahead of another record that shares its coordinates, whichever the feed lists first.
  const twin = at('twin', -78.9019, 35.9963, 'address');
  assert.equal(nearTo([bank, twin], twin.c, twin).sited[0]?.light.id, 'twin');
  assert.equal(nearTo([twin, bank], bank.c, bank).sited[0]?.light.id, 'bank');

  assert.deepEqual(
    topCities(lights).map((city) => [city.name, city.count]),
    [
      ['Durham, North Carolina', 2],
      ['Atlanta, Georgia', 1],
    ],
  );
});

test('the freshness of a count covers only the records drawn', () => {
  const additions = [
    { entityId: 'a', addedAt: '2026-12-08T15:00:00.000Z', inWeek: true },
    { entityId: 'b', addedAt: '2026-12-09T05:46:54.005Z', inWeek: true },
    { entityId: 'old', addedAt: '2026-12-02T01:00:00.000Z', inWeek: false },
    { entityId: 'not-drawn', addedAt: '2026-12-09T09:00:00.000Z', inWeek: true },
  ];
  assert.deepEqual(freshness(additions, new Set(['a', 'b', 'old'])), {
    week: 2,
    last: '2026-12-09T05:46:54.005Z',
  });
  // Nothing new this week still says when the last one came.
  assert.deepEqual(freshness(additions, new Set(['old'])), {
    week: 0,
    last: '2026-12-02T01:00:00.000Z',
  });
  assert.equal(freshness(additions, new Set()), null);
  assert.equal(freshness([], new Set(['a'])), null);
});

test('a town count holds only records placed to the town, at their mean position', () => {
  const at = (rank: number, place: string, lng: number): Light =>
    ({ rank, place, c: [lng, 36] }) as unknown as Light;
  const towns = townCounts([
    at(2, 'Durham, North Carolina', -78),
    at(1, 'Durham, North Carolina', -79),
    at(5, 'Durham, North Carolina', -70),
  ]);
  assert.deepEqual(towns, [{ place: 'Durham, North Carolina', n: 2, c: [-78.5, 36] }]);
});
