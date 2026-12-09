/**
 * The shell/catalog split must be lossless: page shell + catalog payload reassembled on the client
 * is the same serializable view model the server used to render in one piece. And the catalog
 * must be cacheable by the CDN, which is the entire point of the split.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getHistoryGraphReleaseArtifact } from '../../data/history-graph-seed';
import { listPublicEntities } from '../../data/public-seed';
import {
  ATLAS_CATALOG_CACHE_CONTROL,
  ATLAS_CATALOG_PATH,
  buildAtlasCatalogPayload,
} from './atlas-catalog';
import { toFirstPaintPins, toFirstPaintShell } from '../../lib/map-experience/first-paint-pins';
import { buildAtlasShell, buildExploreViewModel } from './explore-view-model';
import {
  assembleExploreViewModel,
  firstPaintCatalog,
  toAtlasShellModel,
  toSerializableExploreViewModel,
} from './explore-view-model-wire';

const entities = listPublicEntities();
const artifact = getHistoryGraphReleaseArtifact(entities);

test('shell + catalog reassembles to exactly the one-piece serializable view model', () => {
  for (const raw of [
    {},
    { lines: '1' },
    { lines: '1', decade: '1950s' },
    { era: '1970s', state: 'DC' },
    { kind: 'person', selected: 'ent_15th_st_church_001' },
  ]) {
    const onePiece = toSerializableExploreViewModel(
      buildExploreViewModel(raw, entities, 'none', artifact, {}),
    );
    const { shell } = buildAtlasShell(raw, entities, 'none');
    const catalog = buildAtlasCatalogPayload(entities, artifact, {}, 'none');
    assert.deepEqual(
      assembleExploreViewModel(shell, catalog),
      onePiece,
      `params ${JSON.stringify(raw)}`,
    );
    // And the shell is the view model minus the catalog, nothing more.
    assert.deepEqual(
      shell,
      toAtlasShellModel(buildExploreViewModel(raw, entities, 'none', artifact, {})),
    );
  }
});

test('the shell carries no catalog: no features, no edges', () => {
  const { shell } = buildAtlasShell({}, entities, 'none');
  const keys = Object.keys(shell);
  for (const heavy of ['source', 'edgeLineCatalog', 'historyEdges', 'edgeLineCollection']) {
    assert.ok(!keys.includes(heavy), `shell must not carry ${heavy}`);
  }
});

test('map features do not carry notabilityLabels (rubric sentences repeated per record)', () => {
  const catalog = buildAtlasCatalogPayload(entities, artifact, {}, 'none');
  for (const feature of catalog.source.featureCollection.features) {
    assert.ok(!('notabilityLabels' in feature.properties));
  }
});

test('the catalog is CDN-cacheable and served from a fixed path', () => {
  assert.equal(ATLAS_CATALOG_PATH, '/atlas/catalog?v=4');
  assert.match(ATLAS_CATALOG_CACHE_CONTROL, /\bpublic\b/);
  assert.match(ATLAS_CATALOG_CACHE_CONTROL, /s-maxage=\d+/);
  assert.match(ATLAS_CATALOG_CACHE_CONTROL, /stale-while-revalidate=\d+/);
  assert.doesNotMatch(ATLAS_CATALOG_CACHE_CONTROL, /no-store|private/);
});

test('the map view never puts the catalog back in the initial prop', async () => {
  const { readFileSync } = await import('node:fs');
  const pageSource = readFileSync(new URL('../(night)/page.tsx', import.meta.url), 'utf8');
  const explorePage = readFileSync(new URL('./page.tsx', import.meta.url), 'utf8');
  const mapView = readFileSync(new URL('../archive/map-view.tsx', import.meta.url), 'utf8');
  const mount = readFileSync(new URL('../archive/ArchiveMap.tsx', import.meta.url), 'utf8');
  const pageImports = pageSource
    .split('\n')
    .filter((line) => line.startsWith('import '))
    .join('\n');
  assert.doesNotMatch(pageSource, /toSerializableExploreViewModel/);
  assert.doesNotMatch(pageSource, /buildExploreViewModelAsync/);
  assert.doesNotMatch(pageSource, /wantsAtlasInstrument|atlas=1/);
  assert.match(pageImports, /components\/night\/NearLink/);
  assert.match(pageSource, /loadDoorPinPlate/);
  assert.doesNotMatch(pageSource, /AtlasHome/);
  assert.match(explorePage, /MapView/);
  assert.doesNotMatch(explorePage, /AtlasHome|DoorHome/);
  // A query view is a crawl trap: noindex AND nofollow, not the SP-19 noindex-but-follow.
  assert.match(
    mapView,
    /isQueryView \? \{ \.\.\.metadata, robots: \{ index: false, follow: false \} \} : metadata/,
  );
  assert.match(mapView, /buildAtlasShell/);
  assert.match(mount, /AtlasLoader/);
  assert.match(mount, /embedded/);
  // The view takes the plate for the reader and gives it back when it leaves.
  assert.match(mount, /setBrowseLive\(true\)/);
  assert.match(mount, /setBrowseLive\(false\)/);
});

test('first-paint catalog is the pin collection, not the history edge catalog', () => {
  const { shell, noscriptFeatures } = buildAtlasShell({}, entities, 'none');
  const pins = toFirstPaintPins(noscriptFeatures);
  const paint = firstPaintCatalog(pins, 'none');
  assert.equal(paint.schemaVersion, 1);
  assert.equal(paint.source.featureCollection.features.length, noscriptFeatures.length);
  assert.ok(paint.source.featureCollection.features.length > 0);
  assert.deepEqual(paint.edgeLineCatalog.allTime.edges, []);
  assert.deepEqual(paint.citesEdge, {});
  const assembled = assembleExploreViewModel(shell, paint);
  assert.equal(assembled.source.featureCollection.features.length, noscriptFeatures.length);
  const firstPaintShell = toFirstPaintShell(shell);
  const document = `${JSON.stringify(firstPaintShell)}${JSON.stringify(pins)}`;
  assert.doesNotMatch(document, /42Cb1758/);
  assert.doesNotMatch(document, /Grade A/);
  assert.doesNotMatch(document, /ent_/);
});
