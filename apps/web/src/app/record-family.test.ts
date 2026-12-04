import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PublicSearchIndexDoc } from '@repo/domain/search';
import { discoveryFromSearchParams } from '../lib/discovery/discovery-state';
import { listPublicEntities } from '../data/public-seed';
import { exploreMapSourceFor } from '../lib/map-experience/build-explore-map-source';
import type { WarmRecordCatalogs } from '../lib/public-data/source';
import { recordDiscoveryReturn } from './record-family';

const release = { releaseId: 'rel_test', activatedAt: '2026-12-04T00:00:00.000Z' };
const search: PublicSearchIndexDoc[] = [
  ['ent_al_1', 'Alpha', 'Alabama'],
  ['ent_fl_1', 'Beta', 'Florida'],
  ['ent_al_2', 'Gamma', 'Alabama'],
].map(([id = '', displayName = '', jurisdictionState = '']) => ({
  id,
  displayName,
  jurisdictionState,
  nameLower: displayName.toLowerCase(),
  summary: 'Verified fixture',
  kind: 'place',
  releaseId: release.releaseId,
  aliases: [],
  topicTags: [],
  eraBuckets: ['1950s'],
  notabilityBasis: [],
  notabilityLabels: [],
  recordMaturity: 'partial_enrichment',
  researchCoverage: 'partial',
  relatedCount: 0,
  claimCount: 1,
  evidenceInputs: {
    strongestClaimLevel: 'high',
    citedLineageKeys: ['one', 'two'],
    evidenceLineageKeys: ['one', 'two'],
  },
}));
const warm: WarmRecordCatalogs = { release, search, entities: undefined };

test('cold list arrival keeps filters and chronology without guessing a pager', () => {
  const arrival = discoveryFromSearchParams({ from: 'list', state: 'AL', layout: 'chronology' });
  const result = recordDiscoveryReturn('ent_al_1', arrival, true, undefined);
  assert.match(result.listHref, /state=AL/);
  assert.match(result.listHref, /view=timeline/);
  assert.equal(result.previousHref, undefined);
  assert.equal(result.nextHref, undefined);
  assert.match(result.mapHref, /selected=ent_al_1/);
});

test('a warm slim index alone preserves the filter without creating an alias hop', () => {
  const arrival = discoveryFromSearchParams({ from: 'list', state: 'AL', sort: 'name' });
  const result = recordDiscoveryReturn('ent_al_1', arrival, true, warm);
  assert.equal(result.nextHref, undefined);
  assert.equal(result.previousHref, undefined);
  assert.match(result.listHref, /state=AL/);
});

test('an already drawn map preserves the direct link for same-name neighbors', () => {
  const sample = listPublicEntities()[0]!;
  const entities = ['ent_al_1', 'ent_al_2'].map((id) => ({
    ...sample,
    id,
    displayName: 'Union Hall',
    jurisdictionLabel: 'Alabama',
    geoAnchor: { lat: 32.377, lng: -86.298, geohash: 'djf85', matchMethod: 'fixture' },
  }));
  const query = discoveryFromSearchParams({ from: 'list', state: 'AL', sort: 'name' });
  const catalogs = {
    ...warm,
    entities,
    search: search.map((doc) =>
      doc.jurisdictionState === 'Alabama'
        ? { ...doc, displayName: 'Union Hall', nameLower: 'union hall' }
        : doc,
    ),
  };
  assert.equal(recordDiscoveryReturn('ent_al_1', query, true, catalogs).nextHref, undefined);
  exploreMapSourceFor(entities);
  assert.match(
    recordDiscoveryReturn('ent_al_1', query, true, catalogs).nextHref ?? '',
    /^\/place\/union-hall--ent_al_2\?/,
  );
  const collection = discoveryFromSearchParams({ from: 'list', collection: 'story:example' });
  const result = recordDiscoveryReturn('ent_al_1', collection, true, catalogs);
  assert.equal(result.nextHref, undefined);
  assert.match(result.listHref, /collection=story%3Aexample/);
});

test('an undrawn next record does not turn into a generated ID alias', () => {
  const sample = listPublicEntities()[0]!;
  const entities = [
    {
      ...sample,
      id: 'ent_al_1',
      geoAnchor: {
        lat: 32.377,
        lng: -86.298,
        geohash: 'djf85',
        matchMethod: 'fixture',
      },
    },
  ];
  exploreMapSourceFor(entities);
  const arrival = discoveryFromSearchParams({ from: 'list', state: 'AL', sort: 'name' });
  const result = recordDiscoveryReturn('ent_al_1', arrival, true, { ...warm, entities });
  assert.equal(result.nextHref, undefined);
  assert.match(result.listHref, /state=AL/);
});
