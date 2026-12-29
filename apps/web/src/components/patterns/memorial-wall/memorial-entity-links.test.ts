/**
 * Tests for exact-match memorial-name-to-entity linking and parity with the mobile memorial seed.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  BLOCKED_MEMORIAL_ENTITY_IDS,
  MEMORIAL_ENTITY_LINKS,
  matchMemorialNamesToEntities,
} from './memorial-entity-links';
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

test('MEMORIAL_ENTITY_LINKS matches all 54 unique linked composite IDs in the mobile seed', () => {
  const seedPath = resolve(here, '../../../../../mobile/src/features/memorial/catalog-seed.json');
  const seed = JSON.parse(readFileSync(seedPath, 'utf8')) as {
    readonly names: readonly { readonly id: string; readonly entityId?: string }[];
  };
  const seedLinks: Record<string, string> = {};
  for (const row of seed.names) {
    if (row.entityId) {
      seedLinks[row.id] = row.entityId;
    }
  }

  const entityIds = Object.values(MEMORIAL_ENTITY_LINKS);
  assert.equal(Object.keys(MEMORIAL_ENTITY_LINKS).length, 54);
  assert.equal(
    new Set(entityIds).size,
    54,
    'every linked memorial row must have a unique entityId',
  );
  assert.deepEqual(MEMORIAL_ENTITY_LINKS, seedLinks);

  const entryIds = new Set(MEMORIAL_ENTRIES.map((entry) => entry.id));
  for (const [id, entityId] of Object.entries(MEMORIAL_ENTITY_LINKS)) {
    assert.ok(entryIds.has(id), `linked composite id must exist in MEMORIAL_ENTRIES: ${id}`);
    assert.equal(
      BLOCKED_MEMORIAL_ENTITY_IDS.has(entityId),
      false,
      `blocked homonym entityId must never be linked: ${entityId}`,
    );
  }

  // Namesake protections stay pinned to the documented victims.
  assert.equal(
    MEMORIAL_ENTITY_LINKS['charles brown|1957|benton, mississippi'],
    'ent_charles_brown_1957_001',
  );
  assert.equal(
    MEMORIAL_ENTITY_LINKS['robert johnson|1934|tampa, florida'],
    'ent_robert_johnson_1934_001',
  );
  assert.equal(
    MEMORIAL_ENTITY_LINKS['trayvon martin|2012|sanford, florida'],
    'ent_trayvon_martin_001',
  );
  // Confirm blocked homonyms cannot match even on exact displayName.
  const blocked = matchMemorialNamesToEntities(
    ['James West'],
    [{ id: 'ent_james_west_001', displayName: 'James West' }],
  );
  assert.equal(blocked.size, 0);
});
