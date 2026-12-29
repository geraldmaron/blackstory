/**
 * Export the unified memorial name roll (`MEMORIAL_ENTRIES`, 1,686 distinct person records)
 * plus verified entity/map anchors into `apps/mobile/src/features/memorial/catalog-seed.json`.
 *
 * Uses `MEMORIAL_ENTRIES` (never deduplicated `MEMORIAL_NAMES`) so all 8 distinct same-name
 * victims, years, places, composite IDs, and archival alternate-spelling notes stay intact.
 *
 * Offline by default (zero DATABASE_URL required; preserves committed verified entity links):
 *   node --conditions=development --import tsx apps/mobile/scripts/export-memorial-seed.mjs
 *   node --conditions=development --import tsx apps/mobile/scripts/export-memorial-seed.mjs --check
 *
 * Optional Supabase refresh of entity links from active release:
 *   set -a && source apps/web/.env.local && set +a
 *   export DATABASE_SSL=1
 *   node --conditions=development --import tsx apps/mobile/scripts/export-memorial-seed.mjs --from-db
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BLOCKED_MEMORIAL_ENTITY_IDS,
  MEMORIAL_ENTITY_LINKS,
} from '../../web/src/components/patterns/memorial-wall/memorial-entity-links.ts';
import {
  MEMORIAL_ENTRIES,
  memorialEntriesAlphabetical,
} from '../../web/src/components/patterns/memorial-wall/memorial-names.ts';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const outPath = resolve(here, '../src/features/memorial/catalog-seed.json');

const DEFAULT_VERSION = '2026.12.23-unified-memorial';
const DEFAULT_GENERATED_AT = '2026-12-23T00:00:00.000Z';

function plainEmDash(value) {
  return value
    .replace(/\u2014/g, ' - ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function normalizeName(value) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Explicit memorial identity aliases. Common names must not be linked using first/last-token
 * similarity: a namesake can carry plausible dates or coordinates while identifying a different
 * person. Add an alias only after checking the record's evidence against the memorial subject;
 * source rosters retain inclusion and exclusion decisions.
 */
const VERIFIED_ENTITY_ALIASES = new Map([
  // Emanuel AME Church, Charleston, June 17 2015.
  ['clementa c. pinckney|2015|charleston, south carolina', 'ent_clementa_c_pinckney_001'],
  ['cynthia graham hurd|2015|charleston, south carolina', 'ent_cynthia_graham_hurd_001'],
  ['daniel l. simmons sr.|2015|charleston, south carolina', 'ent_daniel_l_simmons_sr_001'],
  ['depayne middleton-doctor|2015|charleston, south carolina', 'ent_depayne_middleton_doctor_001'],
  ['ethel lee lance|2015|charleston, south carolina', 'ent_ethel_lee_lance_001'],
  [
    'sharonda coleman-singleton|2015|charleston, south carolina',
    'ent_sharonda_coleman_singleton_001',
  ],
  // Orangeburg Massacre, February 8 1968.
  ['delano herman middleton|1968|orangeburg, south carolina', 'gap_delano_middleton'],
  // NAACP chapter president, killed by Klan arson in Hattiesburg, January 1966.
  ['vernon ferdinand dahmer|1966|hattiesburg, mississippi', 'ent_vernon_dahmer_001'],
  // Explicit identifiers distinguish these memorial victims from unrelated namesakes, including
  // Charles I. Brown and Robert L. Johnson.
  ['charles brown|1957|benton, mississippi', 'ent_charles_brown_1957_001'],
  ['robert johnson|1934|tampa, florida', 'ent_robert_johnson_1934_001'],
]);

function extractLinkFields(row) {
  if (!row || typeof row !== 'object' || typeof row.entityId !== 'string' || !row.entityId.trim()) {
    return null;
  }
  const link = { entityId: row.entityId.trim() };
  if (typeof row.locationLabel === 'string' && row.locationLabel.trim()) {
    link.locationLabel = plainEmDash(row.locationLabel);
  }
  if (
    typeof row.lat === 'number' &&
    Number.isFinite(row.lat) &&
    typeof row.lng === 'number' &&
    Number.isFinite(row.lng)
  ) {
    link.lat = row.lat;
    link.lng = row.lng;
  }
  if (typeof row.locationPrecision === 'string' && row.locationPrecision.trim()) {
    link.locationPrecision = row.locationPrecision.trim();
  }
  return link;
}

function readCommittedSnapshot() {
  if (!existsSync(outPath)) return null;
  try {
    return JSON.parse(readFileSync(outPath, 'utf8'));
  } catch {
    return null;
  }
}

async function fetchDbCandidates() {
  const databaseUrl = process.env.DATABASE_URL?.trim() || process.env.APP_DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error('DATABASE_URL (or APP_DATABASE_URL) is required for --from-db mode');
  }
  const requireFromOpsData = createRequire(
    resolve(here, '../../../packages/ops-data/package.json'),
  );
  const pg = requireFromOpsData('pg');
  const { normalizePgConnectionString } =
    await import('../../../packages/ops-data/scripts/lib/pg-connection.ts');
  const conn = normalizePgConnectionString(databaseUrl);
  const client = new pg.Client({
    connectionString: conn.connectionString,
    ...(conn.ssl ? { ssl: conn.ssl } : {}),
  });
  await client.connect();
  const { rows: candidates } = await client.query(`
    SELECT entity_id, display_name, lat, lng,
           location->>'precision' AS location_precision,
           projection->>'locationLabel' AS location_label,
           projection->>'jurisdictionLabel' AS jurisdiction_label
    FROM published.release_entities
    WHERE release_id = (SELECT release_id FROM published.active_release WHERE id = 'active')
      AND kind = 'person'
  `);
  await client.end();
  return candidates;
}

function linkFromDbRow(hit) {
  const link = { entityId: hit.entity_id };
  if (typeof hit.location_label === 'string' && hit.location_label.trim()) {
    link.locationLabel = plainEmDash(hit.location_label);
  }
  if (typeof hit.lat === 'number' && typeof hit.lng === 'number') {
    link.lat = hit.lat;
    link.lng = hit.lng;
  }
  if (typeof hit.location_precision === 'string' && hit.location_precision.trim()) {
    link.locationPrecision = hit.location_precision.trim();
  }
  return link;
}

export async function buildMemorialCatalogSnapshot({ fromDb = false } = {}) {
  if (MEMORIAL_ENTRIES.length === 0) {
    throw new Error('MEMORIAL_ENTRIES import returned no entries');
  }

  const alphabetical = memorialEntriesAlphabetical();
  const committed = readCommittedSnapshot();
  const existingLinksById = new Map();
  for (const row of committed?.names ?? []) {
    if (typeof row?.id === 'string') {
      const link = extractLinkFields(row);
      if (link) existingLinksById.set(row.id, link);
    }
  }

  const nameCounts = new Map();
  for (const entry of alphabetical) {
    const key = normalizeName(entry.name);
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }

  let dbCandidates = null;
  let dbByEntityId = null;
  if (fromDb) {
    dbCandidates = await fetchDbCandidates();
    dbByEntityId = new Map(dbCandidates.map((row) => [row.entity_id, row]));
  }

  const unusedAliases = new Set(VERIFIED_ENTITY_ALIASES.keys());
  const seenIds = new Set();
  const seenLinkedEntityIds = new Set();

  const entries = alphabetical.map((item) => {
    if (seenIds.has(item.id)) {
      throw new Error(`Duplicate memorial composite id: ${item.id}`);
    }
    seenIds.add(item.id);

    const normalized = normalizeName(item.name);
    const aliasId = VERIFIED_ENTITY_ALIASES.get(item.id);
    if (aliasId) unusedAliases.delete(item.id);

    const approvedEntityId = MEMORIAL_ENTITY_LINKS[item.id];
    const committedLink = existingLinksById.get(item.id) ?? null;
    let link =
      approvedEntityId &&
      committedLink?.entityId === approvedEntityId &&
      !BLOCKED_MEMORIAL_ENTITY_IDS.has(approvedEntityId)
        ? committedLink
        : approvedEntityId && !BLOCKED_MEMORIAL_ENTITY_IDS.has(approvedEntityId)
          ? { entityId: approvedEntityId }
          : null;
    let fallbackPlaceLabel;

    if (fromDb && dbCandidates && dbByEntityId) {
      let hit = null;
      if (aliasId) {
        hit = dbByEntityId.get(aliasId) ?? null;
      } else if (link?.entityId && dbByEntityId.has(link.entityId)) {
        hit = dbByEntityId.get(link.entityId) ?? null;
      } else if (nameCounts.get(normalized) === 1 && approvedEntityId) {
        hit = dbByEntityId.get(approvedEntityId) ?? null;
      }
      if (hit && BLOCKED_MEMORIAL_ENTITY_IDS.has(hit.entity_id)) {
        throw new Error(`Refusing to link blocked homonym entityId: ${hit.entity_id}`);
      }
      link = hit ? linkFromDbRow(hit) : null;
      if (hit && typeof hit.jurisdiction_label === 'string' && hit.jurisdiction_label.trim()) {
        fallbackPlaceLabel = plainEmDash(hit.jurisdiction_label);
      }
    }

    if (link?.entityId) {
      if (BLOCKED_MEMORIAL_ENTITY_IDS.has(link.entityId)) {
        throw new Error(`Refusing to emit blocked homonym entityId: ${link.entityId}`);
      }
      if (seenLinkedEntityIds.has(link.entityId)) {
        throw new Error(`Duplicate entityId linked to multiple memorial rows: ${link.entityId}`);
      }
      seenLinkedEntityIds.add(link.entityId);
    }

    const placeLabel = item.place ? plainEmDash(item.place) : fallbackPlaceLabel;
    const entry = {
      id: item.id,
      name: plainEmDash(item.name),
      ...(item.year !== undefined ? { year: item.year } : {}),
      ...(placeLabel ? { placeLabel } : {}),
      ...(item.alternateNote ? { alternateNote: plainEmDash(item.alternateNote) } : {}),
      ...(link ?? {}),
    };
    return entry;
  });

  if (unusedAliases.size > 0) {
    throw new Error(
      `VERIFIED_ENTITY_ALIASES has ${unusedAliases.size} entr(ies) matching no memorial name: ` +
        `${[...unusedAliases].join(', ')}. Remove them or fix the spelling.`,
    );
  }
  if (fromDb && dbByEntityId) {
    const unresolvedAliases = [...VERIFIED_ENTITY_ALIASES.entries()].filter(
      ([, id]) => !dbByEntityId.has(id),
    );
    if (unresolvedAliases.length > 0) {
      throw new Error(
        `VERIFIED_ENTITY_ALIASES points at entity ids absent from the active release: ` +
          `${unresolvedAliases.map(([name, id]) => `${name} -> ${id}`).join(', ')}`,
      );
    }
  }

  return {
    version: committed?.version ?? DEFAULT_VERSION,
    generatedAt: fromDb
      ? new Date().toISOString()
      : (committed?.generatedAt ?? DEFAULT_GENERATED_AT),
    incompleteByDesign: true,
    names: entries,
  };
}

function stripGeneratedAt(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return snapshot;
  const copy = { ...snapshot };
  delete copy.generatedAt;
  return copy;
}

async function formatJson(snapshot) {
  const raw = `${JSON.stringify(snapshot, null, 2)}\n`;
  try {
    const requireFromMobile = createRequire(resolve(here, '../package.json'));
    const prettier = requireFromMobile('prettier');
    const prettierConfig = JSON.parse(readFileSync(resolve(repoRoot, '.prettierrc.json'), 'utf8'));
    return await prettier.format(raw, { ...prettierConfig, parser: 'json' });
  } catch {
    return raw;
  }
}

async function main() {
  const checkOnly = process.argv.includes('--check');
  const fromDb = process.argv.includes('--from-db');

  const snapshot = await buildMemorialCatalogSnapshot({ fromDb });
  const formatted = await formatJson(snapshot);
  if (formatted.includes('\u2014')) {
    throw new Error('Refusing to emit memorial catalog seed containing an em dash (U+2014).');
  }

  const linked = snapshot.names.filter((e) => e.entityId).length;
  const withCoords = snapshot.names.filter((e) => typeof e.lat === 'number').length;

  if (checkOnly) {
    if (!existsSync(outPath)) {
      console.error(`Memorial catalog seed is missing: ${outPath}`);
      process.exit(1);
    }
    const rawExisting = readFileSync(outPath, 'utf8');
    if (rawExisting.includes('\u2014')) {
      console.error(`Memorial catalog seed contains em dashes (U+2014): ${outPath}`);
      process.exit(1);
    }
    const existing = JSON.parse(rawExisting);
    if (
      existing.names?.length !== MEMORIAL_ENTRIES.length ||
      JSON.stringify(stripGeneratedAt(existing)) !== JSON.stringify(stripGeneratedAt(snapshot))
    ) {
      console.error(
        `Memorial catalog seed drifted from MEMORIAL_ENTRIES (${existing.names?.length ?? 0} vs ${MEMORIAL_ENTRIES.length}): ${outPath}\n` +
          'Run "node --conditions=development --import tsx apps/mobile/scripts/export-memorial-seed.mjs" and commit the result.',
      );
      process.exit(1);
    }
    console.log(
      `Memorial catalog seed: no drift (${snapshot.names.length} entries, ${linked} entity links, ${withCoords} map anchors).`,
    );
    return;
  }

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, formatted, 'utf8');
  console.log(
    `Wrote ${outPath} (${snapshot.names.length} names, ${linked} entity links, ${withCoords} map anchors)`,
  );
}

const isEntrypoint = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  await main();
}
