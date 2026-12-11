import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  parseDatasetRows,
  parseFixtureCsv,
  parseLaterDatasetRows,
  raceBasis,
  sourceFor,
  toFixtureCsv,
} from './ingest-nchs-infant-mortality.ts';

test('the dataset’s trailing-space race label is trimmed, and an unknown label is rejected', () => {
  const { parsed, rejected } = parseDatasetRows([
    { year: '2013', race: 'Black ', infant_mortality_rate: '10.81' },
    { year: '2013', race: 'White', infant_mortality_rate: '5.07' },
    { year: '2013', race: 'All races', infant_mortality_rate: '5.96' },
    { year: '1914', race: 'Black', infant_mortality_rate: '200' },
    { year: '1950', race: 'Black', infant_mortality_rate: '' },
  ]);
  assert.deepEqual(parsed, [
    { year: 2013, race: 'Black', rate: 10.81 },
    { year: 2013, race: 'White', rate: 5.07 },
  ]);
  assert.equal(rejected.length, 3);
});

test('the fixture round-trips without touching a value', () => {
  const rows = [
    { year: 1915, race: 'Black' as const, rate: 195.2 },
    { year: 1915, race: 'White' as const, rate: 98.6 },
  ];
  assert.deepEqual(parseFixtureCsv(toFixtureCsv(rows)), rows);
});

test('the race basis changes at 1980, as NCHS states', () => {
  assert.equal(raceBasis(1979), 'race of child');
  assert.equal(raceBasis(1980), 'race of mother');
});

test('later years take race of mother from each table, and a year missing a race is rejected', () => {
  const infant = 'Infant deaths per 1,000 live births';
  const hus = [
    {
      stub_name: 'Race',
      stub_label: 'Black or African American',
      unit: infant,
      year: '2014',
      estimate: '10.7',
    },
    { stub_name: 'Race', stub_label: 'White', unit: infant, year: '2014', estimate: '4.9' },
    // Passed over: the bridged 2017 row, a non-Hispanic row, a neonatal row, another race.
    { stub_name: 'Race', stub_label: 'White', unit: infant, year: '2017', estimate: '4.9' },
    {
      stub_name: 'Race and Hispanic origin',
      stub_label: 'White',
      unit: infant,
      year: '2015',
      estimate: '4.8',
    },
    {
      stub_name: 'Race',
      stub_label: 'White',
      unit: 'Neonatal deaths per 1,000 live births',
      year: '2015',
      estimate: '3.2',
    },
    {
      stub_name: 'Race',
      stub_label: 'Asian or Pacific Islander',
      unit: infant,
      year: '2015',
      estimate: '4.2',
    },
  ];
  const dqs = [
    {
      group: 'Maternal race',
      subtopic: 'All infant deaths',
      subgroup: 'Black only',
      time_period: '2017',
      estimate: '10.5',
    },
    {
      group: 'Maternal race',
      subtopic: 'All infant deaths',
      subgroup: 'White only',
      time_period: '2017',
      estimate: '4.8',
    },
    {
      group: 'Maternal race and Hispanic origin',
      subtopic: 'All infant deaths',
      subgroup: 'Black only, non-Hispanic',
      time_period: '2017',
      estimate: '11',
    },
    {
      group: 'Maternal race',
      subtopic: 'Neonatal deaths',
      subgroup: 'Black only',
      time_period: '2017',
      estimate: '6.9',
    },
  ];
  const { parsed, rejected } = parseLaterDatasetRows(hus, dqs);
  assert.deepEqual(parsed, [
    { year: 2014, race: 'Black', rate: 10.7 },
    { year: 2014, race: 'White', rate: 4.9 },
    { year: 2017, race: 'Black', rate: 10.5 },
    { year: 2017, race: 'White', rate: 4.8 },
  ]);
  assert.deepEqual(rejected, [
    'Black 2015: missing',
    'White 2015: missing',
    'Black 2016: missing',
    'White 2016: missing',
  ]);
});

test('each year names the dataset it came from and how race was classified', () => {
  assert.match(sourceFor(2013).url, /ddsk-zebd$/);
  assert.equal(sourceFor(2013).raceClassification, undefined);
  assert.match(sourceFor(2016).url, /nfuu-hu6j$/);
  assert.equal(sourceFor(2016).raceClassification, 'bridged race');
  assert.match(sourceFor(2017).url, /j7ym-uwqy$/);
  assert.equal(sourceFor(2017).raceClassification, 'single race');
});
