// Slims the running dev server's live catalog into the two files the prototype reads.
// Run: node .impeccable/proto/build-data.mjs   (needs the web dev server on 3048)
// The output is catalog data, so it is git-ignored (entity data never goes in git).
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const d = await (await fetch('http://localhost:3048/atlas/catalog')).json();
const PRECISION = { state: 0, county: 1, city: 2, neighborhood: 3, campus: 4, institution: 4, site: 5, address: 5 };
const points = { type: 'FeatureCollection', features: [] };
const records = [];
d.source.featureCollection.features.forEach((x, i) => {
  const p = x.properties;
  const years = (p.eraBuckets || []).map((s) => parseInt(s, 10)).filter((n) => !isNaN(n));
  points.features.push({
    type: 'Feature', id: i + 1, geometry: x.geometry,
    properties: { i, n: p.displayName, y: years.length ? Math.min(...years) : 1500, p: PRECISION[p.precision] ?? 2, s: p.sensitivityClass ? 1 : 0 },
  });
  records.push({
    n: p.displayName, t: p.oneLineStory, j: p.jurisdictionLabel, k: p.kind, d: p.eraBuckets || [],
    ev: p.evidenceCount || 0, src: p.sourceCount || 0, pr: p.precision, p: PRECISION[p.precision] ?? 2,
    h: p.href, s: p.sensitivityClass ? 1 : 0, c: x.geometry.coordinates,
  });
});
writeFileSync(join(here, 'points.json'), JSON.stringify(points));
writeFileSync(join(here, 'records.json'), JSON.stringify(records));
console.log(records.length, 'records written');
