/**
 * Export the legal snapshot catalog into mobile JSON (`apps/mobile/src/features/law/catalog-seed.json`).
 *
 * `apps/web/src/data/legal-seed.ts` is the authoritative source of truth for curated legal
 * snapshots and plain-language explainers, paired with verified canonical entity links from
 * `packages/ops-data/scripts/lib/legal-snapshot-entity-links.ts`.
 *
 * Offline by default (zero DATABASE_URL required):
 *   node apps/mobile/scripts/export-law-seed.mjs
 *   node apps/mobile/scripts/export-law-seed.mjs --check
 *
 * Optional Supabase merge (still authoritatively overwriting every curated seed entry):
 *   node --conditions=development --import tsx apps/mobile/scripts/export-law-seed.mjs --from-db
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LEGAL_SEED_RELEASE_ID,
  getLegalCatalogEntry,
  listLegalSnapshots,
} from '../../web/src/data/legal-seed.ts';
import { resolveCanonicalEntityId } from '../../../packages/ops-data/scripts/lib/legal-snapshot-entity-links.ts';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const outPath = resolve(here, '../src/features/law/catalog-seed.json');

/** Strip em/en dashes from user-facing strings (brand rule: zero em dashes in UI copy). */
export function plainDash(value) {
  return value
    .replace(/\u2014/g, ' - ')
    .replace(/\u2013/g, ' to ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function mapLegalPayloadToEntry(payload, fallbackExplainer, fallbackCanonicalEntityId) {
  const explainer = payload.explainer ?? fallbackExplainer;
  const rawCanonicalId = payload.canonicalEntityId ?? fallbackCanonicalEntityId ?? undefined;
  const canonicalEntityId =
    typeof rawCanonicalId === 'string' && !rawCanonicalId.startsWith('ent_seed_')
      ? rawCanonicalId
      : undefined;

  return {
    id: payload.id,
    slug: payload.slug,
    title: plainDash(payload.title),
    kind: payload.kind,
    lawStatus: payload.lawStatus,
    jurisdictionId: payload.jurisdictionId,
    topics: [...payload.topics],
    citation: plainDash(payload.citation.canonicalCitation),
    sourceUrl: payload.citation.archive.sourceUrl,
    officialUrl: payload.citation.archive.officialUrl ?? payload.citation.archive.sourceUrl,
    archivedCaptureUrl: payload.citation.archive.archivedCaptureUrl,
    retrievedAt: payload.citation.archive.retrievedAt,
    licenseTag: payload.citation.licenseTag,
    ...(payload.factId ? { factId: payload.factId } : {}),
    ...(canonicalEntityId ? { canonicalEntityId } : {}),
    ...(explainer
      ? {
          explainer: {
            whatItSays: plainDash(explainer.whatItSays),
            whatItMeans: explainer.whatItMeans.map(plainDash),
            whyItMatters: explainer.whyItMatters.map(plainDash),
            ...(explainer.standing ? { standing: plainDash(explainer.standing) } : {}),
            ...(explainer.today && explainer.today.length > 0
              ? { today: explainer.today.map(plainDash) }
              : {}),
            rightsToday: explainer.rightsToday.map((row) => ({
              label: plainDash(row.label),
              agencyUrl: row.agencyUrl,
              ...(row.note ? { note: plainDash(row.note) } : {}),
            })),
            primarySources: explainer.primarySources.map((row) => ({
              label: plainDash(row.label),
              url: row.url,
              licenseTag: row.licenseTag,
            })),
            reviewedAt: explainer.reviewedAt,
            ...(explainer.termOfArtLinks && explainer.termOfArtLinks.length > 0
              ? {
                  termOfArtLinks: explainer.termOfArtLinks.map((row) => ({
                    term: plainDash(row.term),
                    wexUrl: row.wexUrl,
                  })),
                }
              : {}),
          },
        }
      : {}),
  };
}

function buildAuthoritativeWebSeedEntries() {
  return listLegalSnapshots()
    .map((snapshot) =>
      mapLegalPayloadToEntry(
        snapshot,
        getLegalCatalogEntry(snapshot.id)?.explainer,
        resolveCanonicalEntityId(snapshot.slug),
      ),
    )
    .sort((a, b) => a.id.localeCompare(b.id, 'en'));
}

/**
 * Authoritatively syncs all web legal-seed entries onto an optional base list (e.g. active DB
 * rows), ALWAYS overwriting any matching id or slug with the curated web seed rather than
 * silently skipping existing slugs.
 */
function syncAuthoritativeWebSeeds(baseEntries) {
  const authoritative = buildAuthoritativeWebSeedEntries();
  const authoritativeIds = new Set(authoritative.map((entry) => entry.id));
  const authoritativeSlugs = new Set(authoritative.map((entry) => entry.slug));
  const extras = baseEntries.filter(
    (entry) => !authoritativeIds.has(entry.id) && !authoritativeSlugs.has(entry.slug),
  );
  return [...authoritative, ...extras].sort((a, b) => a.id.localeCompare(b.id, 'en'));
}

function deriveGeneratedAt(entries) {
  const dates = entries
    .map((entry) => entry.explainer?.reviewedAt ?? entry.retrievedAt?.slice(0, 10))
    .filter((value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value))
    .sort();
  const latest = dates.at(-1) ?? '2026-12-10';
  return `${latest}T00:00:00.000Z`;
}

function assertNoEmDashes(serialized) {
  if (serialized.includes('\u2014')) {
    throw new Error('Refusing to emit law catalog seed containing an em dash (U+2014).');
  }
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

function stripGeneratedAt(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return snapshot;
  const copy = { ...snapshot };
  delete copy.generatedAt;
  return copy;
}

async function loadDbEntries() {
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
  const { rows: released } = await client.query(`
    SELECT release_id, payload
    FROM published.release_legal_snapshots
    WHERE release_id = (SELECT release_id FROM published.active_release WHERE id = 'active')
    ORDER BY snapshot_id
  `);
  await client.end();

  if (released.length === 0) {
    throw new Error(
      'active release contains no legal snapshots - run packages/ops-data/scripts/load-legal-snapshots-to-supabase.ts first',
    );
  }
  return {
    version: released[0].release_id,
    entries: released.map(({ payload }) =>
      mapLegalPayloadToEntry(payload, getLegalCatalogEntry(payload.id)?.explainer),
    ),
  };
}

export async function buildLawCatalogSnapshot({ fromDb = false } = {}) {
  if (fromDb) {
    const db = await loadDbEntries();
    const entries = syncAuthoritativeWebSeeds(db.entries);
    return {
      version: db.version,
      generatedAt: deriveGeneratedAt(entries),
      source: 'supabase-active-release+web-legal-seed',
      entries,
    };
  }
  const entries = buildAuthoritativeWebSeedEntries();
  return {
    version: LEGAL_SEED_RELEASE_ID,
    generatedAt: deriveGeneratedAt(entries),
    source: 'web-legal-seed',
    entries,
  };
}

async function main() {
  const checkOnly = process.argv.includes('--check');
  const fromDb = process.argv.includes('--from-db');

  const snapshot = await buildLawCatalogSnapshot({ fromDb });
  const formatted = await formatJson(snapshot);
  assertNoEmDashes(formatted);

  if (checkOnly) {
    if (!existsSync(outPath)) {
      console.error(`Law catalog seed is missing: ${outPath}`);
      process.exit(1);
    }
    const rawExisting = readFileSync(outPath, 'utf8');
    if (rawExisting.includes('\u2014')) {
      console.error(`Law catalog seed contains em dashes (U+2014): ${outPath}`);
      process.exit(1);
    }
    const existing = JSON.parse(rawExisting);
    if (JSON.stringify(stripGeneratedAt(existing)) !== JSON.stringify(stripGeneratedAt(snapshot))) {
      const existingBySlug = new Map((existing.entries ?? []).map((e) => [e.slug, e]));
      const driftedSlugs = snapshot.entries
        .filter((entry) => JSON.stringify(existingBySlug.get(entry.slug)) !== JSON.stringify(entry))
        .map((entry) => entry.slug);
      console.error(
        `Law catalog seed drifted from apps/web/src/data/legal-seed.ts: ${outPath}\n` +
          (driftedSlugs.length > 0 ? `Drifted slugs: ${driftedSlugs.join(', ')}\n` : '') +
          'Run "node apps/mobile/scripts/export-law-seed.mjs" and commit the result.',
      );
      process.exit(1);
    }
    console.log(
      `Law catalog seed: no drift (${snapshot.entries.length} entries, version ${snapshot.version}).`,
    );
    return;
  }

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, formatted, 'utf8');
  console.log(
    `Wrote ${outPath} (${snapshot.entries.length} law entries, version ${snapshot.version}, source ${snapshot.source})`,
  );
}

const isEntrypoint = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  await main();
}
