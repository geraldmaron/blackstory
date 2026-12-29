/**
 * Unit tests for MapSourceV1 builder (GET /v1/map payload construction).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mapSourceV1Schema } from '@repo/public-contracts/v1/map';
import type { EntityV1 } from '@repo/public-contracts/v1/entity';
import { makeEntity } from './entity-fixture.js';
import {
  buildMapSourceV1,
  geoPrecisionTierForPublicPrecision,
  recordConfidenceTier,
  resolveMapToneV1,
} from './build-map-source-v1.js';
import { mapProjectionToEntityV1 } from './projection-mapping.js';

test('geoPrecisionTierForPublicPrecision maps public precision vocabulary', () => {
  assert.equal(geoPrecisionTierForPublicPrecision('institution'), 'exact');
  assert.equal(geoPrecisionTierForPublicPrecision('campus'), 'block');
  assert.equal(geoPrecisionTierForPublicPrecision('neighborhood'), 'neighborhood');
  assert.equal(geoPrecisionTierForPublicPrecision('city'), 'city');
  assert.equal(geoPrecisionTierForPublicPrecision('weird'), 'unknown');
});

test('recordConfidenceTier prefers the strongest claim tier once corroborated', () => {
  assert.equal(recordConfidenceTier([]), 'unrated');
  assert.equal(
    recordConfidenceTier([
      { confidenceLevel: 'low', citation: { source: 'nps.gov' } },
      { confidenceLevel: 'high', citation: { source: 'catalog.archives.gov' } },
    ] as EntityV1['claims']),
    'high',
  );
});

test('recordConfidenceTier caps Wikipedia-only and single-source records on the wire', () => {
  // The wire must grade a record exactly as the site and the phone do; Wikipedia alone never
  // reaches grade A or grade B, and a single independent non-Wikipedia source caps at grade B.
  assert.equal(
    recordConfidenceTier([
      { confidenceLevel: 'high', citation: { source: 'wikipedia_api' } },
      { confidenceLevel: 'high', citation: { source: 'en.wikipedia.org' } },
    ] as EntityV1['claims']),
    'low',
  );
  assert.equal(
    recordConfidenceTier([
      { confidenceLevel: 'high', citation: { source: 'npgallery.nps.gov' } },
    ] as EntityV1['claims']),
    'medium',
  );
});

test('buildMapSourceV1 skips entities without geoAnchor and validates the contract', () => {
  const withAnchor = makeEntity({
    id: 'ent_with_geo',
    geoAnchor: {
      lat: 38.9072,
      lng: -77.0369,
      geohash: 'dqcjq',
      matchMethod: 'fixture',
    },
  });
  const without = makeEntity({ id: 'ent_no_geo' });
  const source = buildMapSourceV1('rel_test', [withAnchor, without], {
    generatedAt: '2026-07-19T00:00:00.000Z',
  });
  const parsed = mapSourceV1Schema.parse(source);
  assert.equal(parsed.releaseId, 'rel_test');
  assert.equal(parsed.features.length, 1);
  assert.equal(parsed.features[0]!.properties.entityId, 'ent_with_geo');
  assert.equal(parsed.features[0]!.properties.shade.length > 0, true);
  assert.equal(parsed.features[0]!.properties.glyph.length > 0, true);
  // City precision is coarsened by redactLocationForPublic (2 decimal places).
  assert.deepEqual(parsed.features[0]!.geometry.coordinates, [-77.04, 38.91]);
  // Ordinary school record with sentinel sensitivityClass: 'none' carries no mapTone or sensitivityClass.
  assert.equal(parsed.features[0]!.properties.mapTone, undefined);
  assert.equal(parsed.features[0]!.properties.sensitivityClass, undefined);
});

const SAMPLE_GEO = {
  lat: 36.1595,
  lng: -95.9873,
  geohash: '9y7ukq',
  matchMethod: 'fixture',
} as const;

test('buildMapSourceV1 emits authoritative P-04 mapTone and sensitivityClass for harm/violence/massacre records', () => {
  const massacre = makeEntity({
    id: 'ent_tulsa_massacre',
    kind: 'event',
    displayName: 'Tulsa Race Massacre',
    topicTags: ['race-massacre', 'black-wall-street'],
    sensitivityClass: 'violence_associated',
    geoAnchor: SAMPLE_GEO,
  });
  const plantation = makeEntity({
    id: 'ent_whitney_plantation',
    kind: 'place',
    displayName: 'Whitney Plantation',
    topicTags: ['plantation'],
    sensitivityClass: 'enslaver_or_segregationist',
    geoAnchor: { lat: 30.0442, lng: -90.6656, geohash: '9vr9x7', matchMethod: 'fixture' },
  });
  const lynching = makeEntity({
    id: 'ent_lynching_site',
    kind: 'event',
    displayName: 'Duluth Lynching Site',
    topicTags: ['lynching'],
    sensitivityClass: 'racial_terror',
    geoAnchor: { lat: 46.7867, lng: -92.1005, geohash: 'cbj8p2', matchMethod: 'fixture' },
  });
  const bombing = makeEntity({
    id: 'ent_church_bombing',
    kind: 'event',
    displayName: '16th Street Baptist Church Bombing',
    topicTags: ['civil-rights'],
    sensitivityClass: undefined,
    geoAnchor: { lat: 33.5165, lng: -86.8147, geohash: 'djf882', matchMethod: 'fixture' },
  });
  const assassination = makeEntity({
    id: 'ent_evers_assassination',
    kind: 'event',
    displayName: 'Assassination of Medgar Evers',
    topicTags: ['civil-rights'],
    topicIds: ['assassination'],
    sensitivityClass: undefined,
    geoAnchor: { lat: 32.3408, lng: -90.2121, geohash: '9vyt5r', matchMethod: 'fixture' },
  });
  const epicenter = makeEntity({
    id: 'ent_parrish_street',
    kind: 'place',
    displayName: 'Parrish Street (Black Wall Street)',
    topicTags: ['black-wall-street', 'banking'],
    sensitivityClass: undefined,
    geoAnchor: { lat: 35.9967, lng: -78.9019, geohash: 'dnruw3', matchMethod: 'fixture' },
  });
  const racialTerrorBasis = makeEntity({
    id: 'ent_terror_basis',
    kind: 'person',
    status: 'deceased',
    displayName: 'Documented Victim Record',
    topicTags: ['history'],
    sensitivityClass: undefined,
    notabilityBasis: [
      {
        criterion: 'documented_racial_terror',
        note: 'Documented in historical archive.',
        evidenceIds: ['ev_1'],
      },
    ],
    geoAnchor: { lat: 32.2988, lng: -90.1848, geohash: '9vyt4x', matchMethod: 'fixture' },
  });

  const source = buildMapSourceV1(
    'rel_p04',
    [massacre, plantation, lynching, bombing, assassination, epicenter, racialTerrorBasis],
    { generatedAt: '2026-07-19T00:00:00.000Z' },
  );
  const parsed = mapSourceV1Schema.parse(source);
  const byId = new Map(parsed.features.map((f) => [f.properties.entityId, f.properties]));

  assert.equal(byId.get('ent_tulsa_massacre')?.mapTone, 'massacre');
  assert.equal(byId.get('ent_tulsa_massacre')?.sensitivityClass, 'violence_associated');
  assert.equal(byId.get('ent_tulsa_massacre')?.shade, '#5A5550');

  assert.equal(byId.get('ent_whitney_plantation')?.mapTone, 'plantation');
  assert.equal(byId.get('ent_whitney_plantation')?.sensitivityClass, 'enslaver_or_segregationist');

  assert.equal(byId.get('ent_lynching_site')?.mapTone, 'sensitive');
  assert.equal(byId.get('ent_lynching_site')?.sensitivityClass, 'racial_terror');

  assert.equal(byId.get('ent_church_bombing')?.mapTone, 'sensitive');
  assert.equal(byId.get('ent_evers_assassination')?.mapTone, 'sensitive');
  assert.equal(byId.get('ent_terror_basis')?.mapTone, 'sensitive');

  assert.equal(byId.get('ent_parrish_street')?.mapTone, 'epicenter');
  assert.equal(byId.get('ent_parrish_street')?.sensitivityClass, undefined);
});

test('resolveMapToneV1 avoids false positives on nonviolence, Lynchburg, patriots, and summary prose', () => {
  const lynchburg = makeEntity({
    displayName: 'Lynchburg Normal School',
    summary: 'An academy whose alumni spoke out against lynching and plantation labor.',
    topicTags: ['nonviolence', 'patriotism', 'education'],
    topicIds: ['nonviolence', 'education'],
    sensitivityClass: 'none',
  });
  assert.equal(resolveMapToneV1(lynchburg), undefined);
});

test('buildMapSourceV1 preserves deceased person precision while strictly capping living and unknown persons to city', () => {
  const deceasedPerson = makeEntity({
    id: 'ent_person_deceased',
    kind: 'person',
    displayName: 'Frederick Douglass',
    status: 'deceased',
    locationPrecision: 'institution',
    geoAnchor: { lat: 38.8632, lng: -76.9851, geohash: 'dqcjq1', matchMethod: 'fixture' },
  });
  const livingPerson = makeEntity({
    id: 'ent_person_living',
    kind: 'person',
    displayName: 'Living Public Figure',
    status: 'living',
    locationPrecision: 'institution',
    geoAnchor: { lat: 38.8632, lng: -76.9851, geohash: 'dqcjq1', matchMethod: 'fixture' },
  });
  const unknownPerson = makeEntity({
    id: 'ent_person_unknown',
    kind: 'person',
    displayName: 'Unknown Status Person',
    status: undefined,
    locationPrecision: 'institution',
    geoAnchor: { lat: 38.8632, lng: -76.9851, geohash: 'dqcjq1', matchMethod: 'fixture' },
  });

  const source = buildMapSourceV1('rel_persons', [deceasedPerson, livingPerson, unknownPerson], {
    generatedAt: '2026-07-19T00:00:00.000Z',
  });
  const byId = new Map(source.features.map((f) => [f.properties.entityId, f]));

  // Verified deceased figure retains commemorative institution precision and emits status.
  assert.equal(byId.get('ent_person_deceased')?.properties.precision, 'institution');
  assert.equal(byId.get('ent_person_deceased')?.properties.geoPrecisionTier, 'exact');
  assert.equal(byId.get('ent_person_deceased')?.properties.status, 'deceased');
  assert.deepEqual(byId.get('ent_person_deceased')?.geometry.coordinates, [-76.9851, 38.8632]);

  // Living and unknown-status persons fail safe to city precision (2 decimals).
  assert.equal(byId.get('ent_person_living')?.properties.precision, 'city');
  assert.equal(byId.get('ent_person_living')?.properties.geoPrecisionTier, 'city');
  assert.deepEqual(byId.get('ent_person_living')?.geometry.coordinates, [-76.99, 38.86]);

  assert.equal(byId.get('ent_person_unknown')?.properties.precision, 'city');
  assert.equal(byId.get('ent_person_unknown')?.properties.geoPrecisionTier, 'city');
  assert.deepEqual(byId.get('ent_person_unknown')?.geometry.coordinates, [-76.99, 38.86]);
});

test('mapProjectionToEntityV1 forwards topicIds, notabilityBasis, and person livingStatus into buildMapSourceV1', () => {
  const mapped = mapProjectionToEntityV1({
    id: 'ent_proj_person_001',
    releaseId: 'rel_proj',
    kind: 'person',
    displayName: 'Historical Civic Leader',
    nameLower: 'historical civic leader',
    summary:
      'A documented historical civic leader whose archive record carries verified biographical claims, ' +
      'public institutional affiliations, and primary source citations across multiple decades.',
    location: {
      lat: 33.7551,
      lng: -84.3792,
      geohash: 'dn5bpv',
      precision: 'institution',
      matchMethod: 'manual_research',
    },
    claimIds: ['claim_1'],
    livingStatus: 'deceased',
    sensitivityClass: 'violence_associated',
    topicTags: ['civil-rights'],
    topicIds: ['assassination'],
    mentionedEntityIds: [],
    keywords: [],
    campaignIds: [],
    notabilityBasis: [
      {
        criterion: 'documented_racial_killing',
        note: 'Documented by archival sources.',
        evidenceIds: ['ev_1'],
      },
    ],
  });

  assert.ok(mapped);
  assert.equal(mapped.status, 'deceased');
  assert.deepEqual(mapped.topicIds, ['assassination']);
  assert.equal(mapped.notabilityBasis?.[0]?.criterion, 'documented_racial_killing');

  const source = buildMapSourceV1('rel_proj', [mapped], {
    generatedAt: '2026-07-19T00:00:00.000Z',
  });
  const feature = source.features[0];
  assert.ok(feature);
  assert.equal(feature.properties.status, 'deceased');
  assert.equal(feature.properties.precision, 'institution');
  assert.equal(feature.properties.mapTone, 'sensitive');
  assert.equal(feature.properties.sensitivityClass, 'violence_associated');
});
