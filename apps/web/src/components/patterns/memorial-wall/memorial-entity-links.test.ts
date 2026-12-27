/**
 * Tests for exact-match memorial-name-to-entity linking and parity with the mobile memorial seed.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { MEMORIAL_ENTITY_LINKS, matchMemorialNamesToEntities } from './memorial-entity-links';
import { MEMORIAL_ENTRIES } from './memorial-names';

const here = dirname(fileURLToPath(import.meta.url));

test('matches exact display names case-insensitively and trims whitespace', () => {
  const entities = [
    { id: 'e1', displayName: 'Trayvon Martin' },
    { id: 'e2', displayName: '  George Floyd ' },
  ];
  const matches = matchMemorialNamesToEntities(
    ['Trayvon Martin', 'trayvon martin', 'George Floyd', 'Emmett Till'],
    entities,
  );
  assert.equal(matches.get('Trayvon Martin'), 'e1');
  assert.equal(matches.get('trayvon martin'), 'e1');
  assert.equal(matches.get('George Floyd'), 'e2');
  assert.equal(matches.has('Emmett Till'), false);
});

test('does not fuzzy match near-misses', () => {
  const entities = [{ id: 'e1', displayName: 'Trayvon Martin' }];
  const matches = matchMemorialNamesToEntities(['Trayvon Martinez', 'Trayvon  Martin'], entities);
  assert.equal(matches.has('Trayvon Martinez'), false);
  // internal whitespace is normalized, so double-space still matches
  assert.equal(matches.get('Trayvon  Martin'), 'e1');
});

test('empty entity list produces no matches', () => {
  const matches = matchMemorialNamesToEntities(['Trayvon Martin'], []);
  assert.equal(matches.size, 0);
});

test('first entity wins on duplicate display names', () => {
  const entities = [
    { id: 'first', displayName: 'Same Name' },
    { id: 'second', displayName: 'Same Name' },
  ];
  const matches = matchMemorialNamesToEntities(['Same Name'], entities);
  assert.equal(matches.get('Same Name'), 'first');
});

test('blank display names are never matchable', () => {
  const entities = [{ id: 'e1', displayName: '   ' }];
  const matches = matchMemorialNamesToEntities(['   '], entities);
  assert.equal(matches.size, 0);
});

test('MEMORIAL_ENTITY_LINKS matches all 62 linked names in the mobile seed and valid memorial entries', () => {
  const seedPath = resolve(here, '../../../../../mobile/src/features/memorial/catalog-seed.json');
  const seed = JSON.parse(readFileSync(seedPath, 'utf8')) as {
    readonly names: readonly { readonly name: string; readonly entityId?: string }[];
  };
  const seedLinks: Record<string, string> = {};
  for (const row of seed.names) {
    if (row.entityId) {
      seedLinks[row.name] = row.entityId;
    }
  }

  assert.equal(Object.keys(MEMORIAL_ENTITY_LINKS).length, 62);
  assert.deepEqual(MEMORIAL_ENTITY_LINKS, seedLinks);

  const entryCounts = new Map<string, number>();
  for (const entry of MEMORIAL_ENTRIES) {
    entryCounts.set(entry.name, (entryCounts.get(entry.name) ?? 0) + 1);
  }
  for (const name of Object.keys(MEMORIAL_ENTITY_LINKS)) {
    assert.equal(entryCounts.get(name), 1, `linked name must match exactly one entry: ${name}`);
  }

  // Namesake protections stay pinned to the documented victims.
  assert.equal(MEMORIAL_ENTITY_LINKS['Charles Brown'], 'ent_charles_brown_1957_001');
  assert.equal(MEMORIAL_ENTITY_LINKS['Robert Johnson'], 'ent_robert_johnson_1934_001');
  assert.equal(MEMORIAL_ENTITY_LINKS['Trayvon Martin'], 'ent_trayvon_martin_001');
});
