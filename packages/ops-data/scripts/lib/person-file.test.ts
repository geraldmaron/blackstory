import assert from 'node:assert/strict';
import test from 'node:test';
import { parsePersonFile } from './person-file.ts';

const source = { sourceUrl: 'https://example.org/a', title: 'A', quote: 'He died in 1950.' };
const person = {
  id: 'ent_example_person_001',
  displayName: 'Example Person',
  summary: 'Summary.',
  historicalContext: 'Context.',
  city: 'Carolina',
  state: 'Puerto Rico',
  lat: 18.38,
  lng: -65.96,
  era: '1950s',
  canonicalUrl: 'https://example.org/a',
  reviewBasis: 'Deceased: died 1 January 1950, per Example.',
  evidence: [source, { ...source, sourceUrl: 'https://example.com/b' }],
};

test('a complete deceased person is accepted', () => {
  assert.equal(parsePersonFile([person]).length, 1);
});

test('records that cannot be staged honestly are refused', () => {
  assert.throws(() => parsePersonFile([{ ...person, livingStatus: 'living' }]), /deceased/);
  assert.throws(() => parsePersonFile([{ ...person, reviewBasis: 'Reviewed.' }]), /death date/);
  assert.throws(() => parsePersonFile([{ ...person, evidence: [source] }]), /two quoted/);
  assert.throws(() => parsePersonFile([{ ...person, lat: '18' }]), /lat and lng/);
  assert.throws(() => parsePersonFile([]), /array/);
});
