import assert from 'node:assert/strict';
import test from 'node:test';
import {
  listingClaim,
  listingPlaceKey,
  listingQuotes,
  listingSummary,
  transcriptionDefect,
  type ListingFacts,
} from './greenbook-registry.ts';

const pelican: ListingFacts = {
  name: 'Pelican',
  address: '4613 John R. St.',
  category: 'Hotel',
  year: 1947,
  city: 'Detroit',
  state: 'Michigan',
};
const geojson =
  '{"properties": {"name": "Pelican", "address": "4613 John R. St.", "page": 47, ' +
  '"year": 1947, "city": "DETROIT", "state": "MICHIGAN", "category": "Hotel", "x": 1}}';
const rows =
  '{"rows": [["Spencer Hotel", "300 East Garfield Boulevard, Chicago, IL 60615", "Hotel", "1956", [41.79, -87.61]]]}';

test('listingQuotes finds a 1947 listing and returns verbatim passages', () => {
  const quotes = listingQuotes(geojson, pelican);
  assert.ok(quotes);
  for (const quote of quotes) assert.ok(geojson.includes(quote));
});

test('listingQuotes fails closed on a changed fact or a duplicate', () => {
  assert.equal(listingQuotes(geojson, { ...pelican, address: '4614 John R. St.' }), null);
  assert.equal(listingQuotes(geojson, { ...pelican, category: 'Restaurant' }), null);
  assert.equal(listingQuotes(geojson + geojson, pelican), null);
});

test('listingQuotes finds a 1956 row by its street address prefix', () => {
  const facts: ListingFacts = {
    name: 'Spencer Hotel',
    address: '300 East Garfield Boulevard',
    category: 'Hotel',
    year: 1956,
    city: 'Chicago',
    state: 'IL',
  };
  const quotes = listingQuotes(rows, facts);
  assert.ok(quotes && rows.includes(quotes[0] as string));
  assert.equal(
    listingSummary(facts),
    "Spencer Hotel was listed in the 1956 edition of the Negro Travelers' Green Book as a hotel at 300 East Garfield Boulevard, Chicago, Illinois.",
  );
  assert.match(listingClaim(facts), /^Listed in the 1956 edition/u);
  assert.match(listingClaim(pelican), /1947 edition of the Negro Motorist Green Book/u);
});

test('listingQuotes matches a 1956 address that contains a quote or a backslash as the file writes it', () => {
  const address = 'Rear of 12 "Old" Road \\ Annex';
  const rows = `{"rows": [["Odd Inn", ${JSON.stringify(`${address}, Erie, PA 16501`)}, "Hotel", "1956", [1, 2]]]}`;
  const facts: ListingFacts = {
    name: 'Odd Inn',
    address,
    category: 'Hotel',
    year: 1956,
    city: 'Erie',
    state: 'PA',
  };
  const quotes = listingQuotes(rows, facts);
  assert.ok(quotes && rows.includes(quotes[0] as string));
});

test('listingQuotes refuses a claim that moves a listing to another city or state', () => {
  const facts: ListingFacts = {
    name: 'Spencer Hotel',
    address: '300 East Garfield Boulevard',
    category: 'Hotel',
    year: 1956,
    city: 'Chicago',
    state: 'IL',
  };
  assert.ok(listingQuotes(rows, facts));
  assert.equal(listingQuotes(rows, { ...facts, city: 'Miami', state: 'FL' }), null);
  assert.equal(listingQuotes(rows, { ...facts, state: 'IN' }), null);
  assert.equal(listingQuotes(rows, { ...facts, state: '' }), null);
  assert.equal(listingQuotes(geojson, { ...pelican, state: 'Ohio' }), null);
});

test('transcriptionDefect holds the 1956 file’s lost punctuation and passes plain listings', () => {
  const at = (name: string, address: string): ListingFacts => ({
    ...pelican,
    year: 1956,
    name,
    address,
  });
  for (const bad of [
    at('E 46 M Restaurant', '2016 Seventh Avenue'),
    at('States47 Hotel', '1700 Washington Street'),
    at('Phyllis Wheatly [sic] Hotel', '4300 Cedar Avenue'),
    at('Palm Leaf Hotel', '32846 18th Street North'),
    at('Dewey Square Hotel', '201 203 West 117th Street'),
  ])
    assert.notEqual(transcriptionDefect(bad), null, `${bad.name}, ${bad.address}`);
  assert.equal(transcriptionDefect(at('921 Hotel', '921 East 17th Street')), null);
  assert.equal(transcriptionDefect(at('Currie Hotel', '101 West 145 Street')), null);
});

test('listingPlaceKey gives one building one key across editions', () => {
  const key = (address: string, state: string) =>
    listingPlaceKey({ ...pelican, address, city: 'Fort Smith', state });
  assert.equal(key('719 N. 9th St.', 'Arkansas'), key('719 North Ninth Street', 'AR'));
});
