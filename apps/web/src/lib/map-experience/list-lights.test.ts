import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listPublicEntities } from '../../data/public-seed';
import { buildExploreMapSource } from './build-explore-map-source';
import { toListLight } from './list-lights';

const SENT = [
  'displayName',
  'entityId',
  'eraBuckets',
  'href',
  'kind',
  'precision',
  'statePostalCode',
];

test('a list light carries what the map beside the list reads, and no record prose', () => {
  const { features } = buildExploreMapSource(listPublicEntities()).featureCollection;
  assert.ok(features.length > 0);
  for (const feature of features) {
    const light = toListLight(feature);
    assert.deepEqual(light.geometry, feature.geometry);
    for (const key of Object.keys(light.properties)) assert.ok(SENT.includes(key), key);
    for (const key of SENT as (keyof typeof light.properties)[]) {
      assert.deepEqual(light.properties[key], feature.properties[key], key);
    }
  }
});
