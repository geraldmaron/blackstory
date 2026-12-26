/**
 * Export the legal snapshot catalog from the active Supabase release into mobile JSON,
 * overlaying curated web seed snapshots not yet present in `published.release_legal_snapshots`
 * (mirroring `overlayMissingSeedSnapshots` in apps/web/src/lib/legal/public-source.ts).
 *
 * Run from repo root via the single entrypoint:
 *   node --conditions=development --import tsx apps/mobile/scripts/generate-seeds.mjs law
 *
 * Or reconcile curated overlays onto the existing committed snapshot offline:
 *   node --conditions=development --import tsx apps/mobile/scripts/export-law-seed.mjs --sync-overlay
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getLegalCatalogEntry, listLegalSnapshots } from '../../web/src/data/legal-seed.ts';
import { normalizePgConnectionString } from '../../../packages/ops-data/scripts/lib/pg-connection.ts';

const here = dirname(fileURLToPath(import.meta.url));
// `pg` is a dependency of ops-data, not the mobile app — resolve it from there.
const requireFromOpsData = createRequire(resolve(here, '../../../packages/ops-data/package.json'));
const pg = requireFromOpsData('pg');
const outPath = resolve(here, '../src/features/law/catalog-seed.json');

function mapLegalPayloadToEntry(payload, fallbackExplainer) {
  const explainer = payload.explainer ?? fallbackExplainer;
  return {
    id: payload.id,
    slug: payload.slug,
    title: payload.title,
    kind: payload.kind,
    lawStatus: payload.lawStatus,
    jurisdictionId: payload.jurisdictionId,
    topics: [...payload.topics],
    citation: payload.citation.canonicalCitation,
    sourceUrl: payload.citation.archive.sourceUrl,
    officialUrl: payload.citation.archive.officialUrl ?? payload.citation.archive.sourceUrl,
    archivedCaptureUrl: payload.citation.archive.archivedCaptureUrl,
    retrievedAt: payload.citation.archive.retrievedAt,
    licenseTag: payload.citation.licenseTag,
    ...(payload.factId ? { factId: payload.factId } : {}),
    ...(payload.canonicalEntityId ? { canonicalEntityId: payload.canonicalEntityId } : {}),
    ...(explainer
      ? {
          explainer: {
            whatItSays: explainer.whatItSays,
            whatItMeans: [...explainer.whatItMeans],
            whyItMatters: [...explainer.whyItMatters],
            rightsToday: explainer.rightsToday.map((row) => ({
              label: row.label,
              agencyUrl: row.agencyUrl,
            })),
            primarySources: explainer.primarySources.map((row) => ({
              label: row.label,
              url: row.url,
              licenseTag: row.licenseTag,
            })),
            reviewedAt: explainer.reviewedAt,
            ...(explainer.termOfArtLinks
              ? {
                  termOfArtLinks: explainer.termOfArtLinks.map((row) => ({
                    term: row.term,
                    wexUrl: row.wexUrl,
                  })),
                }
              : {}),
          },
        }
      : {}),
  };
}

function overlayMissingWebSeeds(baseEntries) {
  const existingIds = new Set(baseEntries.map((entry) => entry.id));
  const existingSlugs = new Set(baseEntries.map((entry) => entry.slug));
  const additions = [];
  for (const snapshot of listLegalSnapshots()) {
    if (existingIds.has(snapshot.id) || existingSlugs.has(snapshot.slug)) continue;
    additions.push(mapLegalPayloadToEntry(snapshot, getLegalCatalogEntry(snapshot.id)?.explainer));
  }
  return additions.length > 0 ? [...baseEntries, ...additions] : baseEntries;
}

const syncOverlayOnly = process.argv.includes('--sync-overlay');

if (syncOverlayOnly) {
  const current = JSON.parse(readFileSync(outPath, 'utf8'));
  const entries = overlayMissingWebSeeds(current.entries);
  const snapshot = {
    ...current,
    generatedAt: new Date().toISOString(),
    entries,
  };
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(
    `Synced ${outPath} (${entries.length} law entries, version ${snapshot.version}, +${entries.length - current.entries.length} overlaid from web legal-seed)`,
  );
  process.exit(0);
}

const databaseUrl = process.env.DATABASE_URL?.trim() || process.env.APP_DATABASE_URL?.trim();
if (!databaseUrl) {
  throw new Error('DATABASE_URL (or APP_DATABASE_URL) is required — source apps/web/.env.local');
}
const conn = normalizePgConnectionString(databaseUrl);
const client = new pg.Client({
  connectionString: conn.connectionString,
  ...(conn.ssl ? { ssl: conn.ssl } : {}),
});
await client.connect();
const { rows: released } = await client.query(`
  SELECT release_id, payload
  FROM published.release_legal_snapshots
  WHERE release_id = (SELECT release_id FROM published.active_release WHERE id = 'active')
  ORDER BY snapshot_id
`);
await client.end();

if (released.length === 0) {
  throw new Error(
    'active release contains no legal snapshots — run packages/ops-data/scripts/load-legal-snapshots-to-supabase.ts first',
  );
}

const entries = overlayMissingWebSeeds(
  released.map(({ payload }) =>
    mapLegalPayloadToEntry(payload, getLegalCatalogEntry(payload.id)?.explainer),
  ),
);

const snapshot = {
  version: released[0].release_id,
  generatedAt: new Date().toISOString(),
  source: 'supabase-active-release',
  entries,
};

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(`Wrote ${outPath} (${entries.length} law entries, version ${snapshot.version})`);
