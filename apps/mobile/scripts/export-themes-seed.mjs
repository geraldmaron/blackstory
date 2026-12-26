/**
 * Export theme-impact catalog + researched packet views into mobile JSON.
 *
 * Uses the canonical web `THEME_IMPACT_CATALOG` (`apps/web/src/lib/theme-impact/catalog.ts`)
 * so themes such as `wealth_gap` stay aligned with web `/themes` and `/data`, and reconciles
 * any active-release packet whose code-reviewed researched packet dropped secondary sources
 * (e.g. Q11 replacing EPI Chart 5 with primary NCES Digest Table 104.10).
 *
 * Run from repo root via the single entrypoint:
 *   node --conditions=development --import tsx apps/mobile/scripts/generate-seeds.mjs themes
 *
 * Or reconcile catalog & reviewed primary-source replacements onto the committed snapshot offline:
 *   node --conditions=development --import tsx apps/mobile/scripts/export-themes-seed.mjs --sync-overlay
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { themeImpactPacketToView } from '@repo/domain/statistics';
import { stripInternalIds } from '@repo/public-contracts/narrative-text';
import { THEME_IMPACT_CATALOG as WEB_THEME_IMPACT_CATALOG } from '../../web/src/lib/theme-impact/catalog.ts';
import { RESEARCHED_THEME_IMPACT_PACKETS } from '../../../packages/ops-data/fixtures/theme-impact/researched-packets.ts';
import { normalizePgConnectionString } from '../../../packages/ops-data/scripts/lib/pg-connection.ts';

const here = dirname(fileURLToPath(import.meta.url));
// `pg` is a dependency of ops-data, not the mobile app — resolve it from there.
const requireFromOpsData = createRequire(resolve(here, '../../../packages/ops-data/package.json'));
const pg = requireFromOpsData('pg');
const outPath = resolve(here, '../src/features/themes/catalog-seed.json');

/**
 * Released artifact summaries can carry the pipeline's own provenance parenthetical
 * (e.g. "(evidence ev_fha_1938_para935 / claim_fha1938_para935; public domain)") — a note
 * written for internal review, not a reader. The human citation already lives in
 * `provenance.humanCitation`, so this is stripped here rather than shipped to the app.
 */
function withCleanArtifactSummaries(packet) {
  return {
    ...packet,
    artifacts: packet.artifacts.map((artifact) => ({
      ...artifact,
      summary: stripInternalIds(artifact.summary),
    })),
  };
}

/**
 * Keep theme catalog entries synchronized with web's canonical catalog, marking each
 * theme `available` when at least one packet is present in the exported snapshot.
 */
function buildThemeCatalogEntries(packets) {
  const themeIdsWithPackets = new Set(packets.map((packet) => packet.themeId));
  return WEB_THEME_IMPACT_CATALOG.map((entry) => ({
    id: entry.id,
    title: entry.title,
    priority: entry.priority,
    lede: entry.lede,
    available: themeIdsWithPackets.has(entry.id),
  }));
}

/**
 * If the active release still carries the retired pre-v5 secondary EPI observations on Q11
 * (`tip_school_segregation_q11_cook`), replace that packet view with the reconciled primary
 * NCES Digest Table 104.10 packet from `RESEARCHED_THEME_IMPACT_PACKETS` (keeping `dataSource: 'release'`).
 */
function reconcilePrimarySourcePackets(packets) {
  const q11Reviewed = RESEARCHED_THEME_IMPACT_PACKETS.find(
    (packet) => packet.id === 'tip_school_segregation_q11_cook',
  );
  if (!q11Reviewed) return packets;
  const q11View = withCleanArtifactSummaries(
    themeImpactPacketToView(q11Reviewed, { dataSource: 'release' }),
  );
  return packets.map((packet) =>
    packet.packetId === 'tip_school_segregation_q11_cook' &&
    /epi\.org|Economic Policy Institute|\bEPI\b/.test(JSON.stringify(packet))
      ? q11View
      : packet,
  );
}

const syncOverlayOnly = process.argv.includes('--sync-overlay');

if (syncOverlayOnly) {
  const current = JSON.parse(readFileSync(outPath, 'utf8'));
  const packets = reconcilePrimarySourcePackets(current.packets);
  const themes = buildThemeCatalogEntries(packets);
  const snapshot = {
    ...current,
    generatedAt: new Date().toISOString(),
    themes,
    packets,
  };
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(
    `Synced ${outPath} (${themes.length} themes, ${packets.length} packets, Q11 reconciled to primary NCES Table 104.10)`,
  );
  process.exit(0);
}

// Source of truth is the active Supabase release, not a committed fixture. Reading
// the release is what keeps unreleased packets (status 'review') out of the app —
// the old fixture path shipped tip_drug_policy_q6_il_spine, which is not released.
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
  SELECT release_id, packet_id, payload
  FROM published.release_theme_impact_packets
  WHERE release_id = (SELECT release_id FROM published.active_release WHERE id = 'active')
  ORDER BY packet_id
`);
await client.end();

if (released.length === 0) {
  throw new Error(
    'active release contains no theme-impact packets — refusing to write an empty seed',
  );
}

const releaseId = released[0].release_id;
const packets = reconcilePrimarySourcePackets(
  released.map((row) =>
    withCleanArtifactSummaries(themeImpactPacketToView(row.payload, { dataSource: 'release' })),
  ),
);
const themes = buildThemeCatalogEntries(packets);

const snapshot = {
  version: `theme-impact-${releaseId}`,
  generatedAt: new Date().toISOString(),
  source: 'supabase-active-release',
  releaseId,
  releaseLabel: 'Published release',
  themes,
  packets,
};

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(`Wrote ${outPath} (${themes.length} themes, ${packets.length} packets)`);
