import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Light } from './lights';
import { exactPlace, placeIndex, suggestPlaces } from './place-suggest';

const at = (place: string, lng: number): Light =>
  ({ place, c: [lng, 40], rank: 2 }) as unknown as Light;

const index = placeIndex([
  at('New York, New York', -74),
  at('New York, NY', -74),
  at('Newark, New Jersey', -74.2),
  at('Albany, New York', -73.8),
  at('Durham, North Carolina', -78.9),
]);

test('"New York" offers the state first, then the city, and Enter takes the state', () => {
  const found = suggestPlaces('New York', index);
  assert.deepEqual(
    found.slice(0, 2).map((place) => `${place.kind}:${place.name}`),
    ['state:New York', 'town:New York City, New York'],
  );
  // The two spellings of the city are one town.
  const city = found[1]!;
  assert.equal(city.kind === 'town' && city.n, 2);
  assert.equal(found.filter((place) => place.name.startsWith('New York,')).length, 0);
  assert.equal(suggestPlaces('new york city', index)[0]!.name, 'New York City, New York');
  assert.equal(exactPlace('new york', found)?.kind, 'state');
});

test('a postal code names its state, and a partial word finds towns with records', () => {
  assert.equal(suggestPlaces('NC', index)[0]!.name, 'North Carolina');
  assert.deepEqual(
    suggestPlaces('dur', index).map((place) => place.name),
    ['Durham, North Carolina'],
  );
  assert.deepEqual(suggestPlaces('x', index), []);
  // A town's name alone is enough for Enter.
  assert.equal(
    exactPlace('durham', suggestPlaces('durham', index))?.name,
    'Durham, North Carolina',
  );
});
