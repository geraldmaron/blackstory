/**
 * Selects the next bounded enrichment wave from Postgres using operational tags and skip rules.
 * Excludes stable tiers, active holds, escalations, and recently exhausted rows.
 *
 * Usage:
 *   node --conditions development --import tsx packages/ops-data/scripts/select-enrichment-wave.ts \
 *     [--tiers=tier:T0-stub,tier:T1-thin] [--lanes=nrhp-black-heritage] [--limit=50]
 */
import pg from 'pg';
import { isValidOperationalTag, type OperationalTag } from '@repo/domain';
import { normalizePgConnectionString } from './lib/pg-connection.ts';
import {
  DEFAULT_EXHAUSTED_COOLDOWN_DAYS,
  DEFAULT_WAVE_EXCLUDED_TAGS,
  selectEntitiesForEnrichment,
} from './lib/entity-enrichment-selector.ts';

function flag(name: string, fallback: string): string {
  const hit = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  return hit === undefined ? fallback : hit.slice(name.length + 3);
}

const TIERS = flag('tiers', 'tier:T0-stub,tier:T1-thin')
  .split(',')
  .map((t) => t.trim())
  .filter((t): t is OperationalTag => isValidOperationalTag(t));

const LANES = flag('lanes', '')
  .split(',')
  .map((l) => l.trim())
  .filter(Boolean);

const LIMIT = Math.max(1, Math.min(200, Number.parseInt(flag('limit', '50'), 10) || 50));

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  const pool = new pg.Pool({ ...normalizePgConnectionString(databaseUrl), max: 2 });
  try {
    const all = await selectEntitiesForEnrichment(pool, {
      ...(LANES.length > 0 ? { lanes: LANES } : {}),
      requireAnyTags: TIERS,
      excludeTags: DEFAULT_WAVE_EXCLUDED_TAGS,
      exhaustedCooldownDays: DEFAULT_EXHAUSTED_COOLDOWN_DAYS,
    });
    const selected = all.slice(0, LIMIT);
    console.log(
      JSON.stringify(
        {
          totalEligible: all.length,
          selectedCount: selected.length,
          tiers: TIERS,
          lanes: LANES,
          entityIds: selected,
        },
        null,
        2,
      ),
    );
  } finally {
    await pool.end();
  }
}

await main();
