/**
 * The place loader resolves one published record per slug, never the catalog, and never stands
 * somewhere else when the slug misses.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { PublicSearchIndexDoc } from '@repo/domain/search';
import { getPublicEntity, listPublicEntities } from '../../data/public-seed';
import { PLACE_PAGE_STAND_IDS, publicPlaceSlug } from '../../lib/place/public-place-path';
import { buildExploreMapSource } from '../../lib/map-experience/build-explore-map-source';
import { releasedRecordGate } from '../released-record-gate';
import { createPlaceRecordLoader, loadPlaceRecord } from './place-record';

test('every /place/ href on the seed map source resolves to its record', async () => {
  const source = buildExploreMapSource(listPublicEntities());
  const placeHrefs = source.featureCollection.features
    .map((feature) => feature.properties.href)
    .filter((href) => href.startsWith('/place/'));
  assert.ok(placeHrefs.length > 0);
  for (const href of placeHrefs) {
    assert.ok(await loadPlaceRecord(href.slice('/place/'.length)), `${href} must hold`);
  }
});

test('a named slug resolves to that place, and a miss resolves to nothing', async () => {
  const church = await loadPlaceRecord('fifteenth-street-presbyterian-church');
  assert.equal(church?.displayName, 'Fifteenth Street Presbyterian Church');
  assert.equal(await loadPlaceRecord('no-such-place'), undefined);
  assert.equal(await loadPlaceRecord('ent_dunbar_school_001'), undefined);
});

test('the loader reads one record, never the full catalog', () => {
  const source = readFileSync(new URL('./place-record.ts', import.meta.url), 'utf8');
  assert.match(source, /resolvePublicEntityView/);
  assert.match(source, /getPublicSearchIndex/);
  assert.doesNotMatch(source, /getSharedPublicEntities|listPublicEntityViews\(/);
  assert.doesNotMatch(source, /\/atlas\/catalog/);
});

function makeIndexDoc(
  entity: NonNullable<ReturnType<typeof getPublicEntity>>,
  aliases: readonly string[] = [],
): PublicSearchIndexDoc {
  return {
    id: entity.id,
    kind: entity.kind,
    displayName: entity.displayName,
    nameLower: entity.displayName.toLowerCase(),
    aliases,
    topicTags: [],
    eraBuckets: [],
    notabilityBasis: [],
    notabilityLabels: [],
    recordMaturity: '',
    researchCoverage: 'minimal',
    relatedCount: 0,
    claimCount: 0,
    releaseId: 'synthetic-release',
  };
}

const knownPlace = getPublicEntity('ent_15th_st_church_001')!;
const knownSlug = publicPlaceSlug(knownPlace.displayName);

function setup(overrides: Partial<Parameters<typeof createPlaceRecordLoader>[0]> = {}) {
  const loader = createPlaceRecordLoader({
    isPostgres: () => true,
    isPostgresMisconfigured: () => false,
    hasActiveRelease: async () => true,
    readIndex: async () => ({ data: [makeIndexDoc(knownPlace)] }),
    readRecord: async (id) => ({ data: id === knownPlace.id ? knownPlace : undefined }),
    seedById: () => assert.fail('live must not read one seed record'),
    listSeed: () => assert.fail('live must not read seed catalog'),
    ...overrides,
  });
  return { loader };
}

test('a live index outage propagates after one index attempt and no point reads', async () => {
  const incident = new Error('synthetic index unavailable');
  let attempts = 0;
  const { loader } = setup({
    async readIndex() {
      attempts++;
      throw incident;
    },
    readRecord: async () => assert.fail('no point read after index failure'),
  });
  await assert.rejects(loader(knownSlug), (error: unknown) => error === incident);
  assert.equal(attempts, 1);
});

test('an indexed place point failure propagates without substituting a fixture', async () => {
  const incident = new Error('synthetic point unavailable');
  const ids: string[] = [];
  const { loader } = setup({
    async readRecord(id) {
      ids.push(id);
      throw incident;
    },
  });
  await assert.rejects(loader(knownSlug), (error: unknown) => error === incident);
  assert.deepEqual(ids, [knownPlace.id]);
});

test('live misses and invalid slugs do not scan the stand allowlist or seed', async () => {
  let indexAttempts = 0;
  const { loader } = setup({
    async readIndex() {
      indexAttempts++;
      return { data: [makeIndexDoc(knownPlace)] };
    },
    readRecord: async () => assert.fail('no speculative point reads after a slug miss'),
  });
  assert.equal(await loader('ent_dunbar_school_001'), undefined);
  assert.equal(indexAttempts, 0);
  assert.equal(await loader('no-such-place'), undefined);
  assert.equal(indexAttempts, 1);
});

test('a released former name uses the live index and exactly one point read', async () => {
  const ids: string[] = [];
  const { loader } = setup({
    readIndex: async () => ({ data: [makeIndexDoc(knownPlace, ['Historic Church Name'])] }),
    async readRecord(id) {
      ids.push(id);
      return { data: knownPlace };
    },
  });
  assert.equal(await loader('historic-church-name'), knownPlace);
  assert.deepEqual(ids, [knownPlace.id]);
});

test('a disambiguated address uses the live point read without the index', async () => {
  const ids: string[] = [];
  const { loader } = setup({
    readIndex: async () => assert.fail('no index needed for a disambiguated address'),
    async readRecord(id) {
      ids.push(id);
      return { data: id === knownPlace.id ? knownPlace : undefined };
    },
  });
  assert.equal(await loader(`${knownSlug}--${knownPlace.id}`), knownPlace);
  assert.equal(await loader(`${knownSlug}--removed-id`), undefined);
  assert.deepEqual(ids, [knownPlace.id, 'removed-id']);
});

test('an indexed but no-longer-released place returns a verified miss, not seed', async () => {
  const { loader } = setup({ readRecord: async () => ({ data: undefined }) });
  assert.equal(await loader(knownSlug), undefined);
});

test('stand records indexed in a live release keep their canonical links', async () => {
  const stands = PLACE_PAGE_STAND_IDS.map(
    (id, i) =>
      getPublicEntity(id) ?? { ...knownPlace, id, displayName: `Stand Fixture ${i} Campus` },
  );
  const { loader } = setup({
    readIndex: async () => ({ data: stands.map((stand) => makeIndexDoc(stand)) }),
    readRecord: async (id) => ({ data: stands.find((record) => record.id === id) }),
  });
  for (const stand of stands) {
    assert.equal((await loader(publicPlaceSlug(stand.displayName)))?.id, stand.id);
  }
});

test('misconfigured Postgres cannot silently switch to bundled records', async () => {
  const { loader } = setup({
    isPostgresMisconfigured: () => true,
    readIndex: async () => assert.fail('misconfiguration should be detected before querying'),
    readRecord: async () => assert.fail('misconfiguration should be detected before querying'),
  });
  await assert.rejects(loader(knownSlug), /Postgres public place reads are not configured/);
  await assert.rejects(
    loader(`${knownSlug}--${knownPlace.id}`),
    /Postgres public place reads are not configured/,
  );
});

test('a disambiguated address without an active release is unavailable, not missing', async () => {
  let attempts = 0;
  const { loader } = setup({
    async hasActiveRelease() {
      attempts++;
      return false;
    },
    readIndex: async () => assert.fail('no index needed for a disambiguated address'),
    readRecord: async () => assert.fail('no point lookup without a release'),
  });
  await assert.rejects(loader(`${knownSlug}--${knownPlace.id}`), /Active release is unavailable/);
  assert.equal(attempts, 1);
});

test('the place route gate does not translate a dependency failure into notFound', async () => {
  const unavailable = new Error('synthetic public database unavailable');
  const { loader } = setup({
    readIndex: async () => {
      throw unavailable;
    },
  });
  await assert.rejects(
    releasedRecordGate(loader)({
      children: 'room',
      params: Promise.resolve({ slug: knownSlug }),
    }),
    (error: unknown) => error === unavailable,
  );
  await assert.rejects(
    releasedRecordGate(loader)({
      children: 'room',
      params: Promise.resolve({ slug: 'ent_dunbar_school_001' }),
    }),
    (error: unknown) =>
      typeof (error as { digest?: unknown })?.digest === 'string' &&
      (error as { digest: string }).digest.includes('404'),
  );
});
