/**
 * Selects the next bounded enrichment batch (up to 500 records, pre-chunked into waves of 50)
 * from Postgres using the standing verification state (`research.entity_verification_state`)
 * and operational tags. Skips verified-good records (matching floor version & unexpired), active
 * holds that exhausted retry cycles, and recently exhausted rows.
 *
 * Usage:
 *   node --conditions development --import tsx packages/ops-data/scripts/select-enrichment-wave.ts \
 *     [--tiers=tier:T0-stub,tier:T1-thin] [--lanes=nrhp-black-heritage] [--limit=500] [--wave-size=50] \
 *     [--include-greenbook] [--only-held] [--legacy-skip-stable] [--min-score=0] [--max-score=59]
 */
import pg from 'pg';
import { isValidOperationalTag, type OperationalTag } from '@repo/domain';
import { FLOOR_VERSION } from './lib/enrichment-non-regression.ts';
import { findDriftedVerified } from './record-verification-state.ts';
import { normalizePgConnectionString } from './lib/pg-connection.ts';
import {
  DEFAULT_EXHAUSTED_COOLDOWN_DAYS,
  DEFAULT_MAX_HOLD_CYCLES,
  DEFAULT_WAVE_EXCLUDED_TAGS,
  LEGACY_WAVE_EXCLUDED_TAGS,
  selectEntitiesForEnrichment,
} from './lib/entity-enrichment-selector.ts';

function flag(name: string, fallback: string): string {
  const hit = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  return hit === undefined ? fallback : hit.slice(name.length + 3);
}

const RAW_TIERS = flag('tiers', '').trim();
const TIERS = RAW_TIERS
  ? RAW_TIERS.split(',')
      .map((t) => t.trim())
      .filter((t): t is OperationalTag => isValidOperationalTag(t))
  : [];

const LANES = flag('lanes', '')
  .split(',')
  .map((l) => l.trim())
  .filter(Boolean);

const LIMIT = Math.max(1, Math.min(500, Number.parseInt(flag('limit', '50'), 10) || 50));
const WAVE_SIZE = Math.max(1, Math.min(100, Number.parseInt(flag('wave-size', '50'), 10) || 50));
const INCLUDE_GREENBOOK = process.argv.includes('--include-greenbook');
const ONLY_HELD = process.argv.includes('--only-held');
const LEGACY_SKIP = process.argv.includes('--legacy-skip-stable');
const PREFER_CAPTURED = !process.argv.includes('--no-prefer-captured');
const FLOOR = flag('floor-version', FLOOR_VERSION);

function scoreFlag(name: string): number | undefined {
  const raw = flag(name, '').trim();
  if (raw === '') return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 100)
    throw new Error(`--${name} must be 0 to 100`);
  return value;
}
const MIN_SCORE = scoreFlag('min-score');
const MAX_SCORE = scoreFlag('max-score');

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  const pool = new pg.Pool({ ...normalizePgConnectionString(databaseUrl), max: 2 });
  try {
    const reopened = LEGACY_SKIP ? [] : await findDriftedVerified(pool);
    const all = await selectEntitiesForEnrichment(pool, {
      ...(LANES.length > 0 ? { lanes: LANES } : {}),
      ...(TIERS.length > 0 ? { requireAnyTags: TIERS } : {}),
      excludeTags: LEGACY_SKIP ? LEGACY_WAVE_EXCLUDED_TAGS : DEFAULT_WAVE_EXCLUDED_TAGS,
      excludeLanes: INCLUDE_GREENBOOK || LANES.includes('greenbook') ? [] : ['greenbook'],
      exhaustedCooldownDays: DEFAULT_EXHAUSTED_COOLDOWN_DAYS,
      skipVerifiedGood: !LEGACY_SKIP,
      reopenEntityIds: reopened,
      ...(MIN_SCORE !== undefined ? { minScore: MIN_SCORE } : {}),
      ...(MAX_SCORE !== undefined ? { maxScore: MAX_SCORE } : {}),
      onlyHeldForSecondaryReview: ONLY_HELD,
      floorVersion: FLOOR,
      maxHoldCycles: DEFAULT_MAX_HOLD_CYCLES,
      prioritizeByImpact: true,
      preferCapturedEvidence: PREFER_CAPTURED,
    });
    const selected = all.slice(0, LIMIT);
    const waves = chunk(selected, WAVE_SIZE);
    console.log(
      JSON.stringify(
        {
          totalEligible: all.length,
          selectedCount: selected.length,
          waveCount: waves.length,
          waveSize: WAVE_SIZE,
          floorVersion: FLOOR,
          mode: ONLY_HELD ? 'secondary-review-holds' : 'enrichment-batch',
          reopenedChangedRecords: reopened,
          minScore: MIN_SCORE ?? null,
          maxScore: MAX_SCORE ?? null,
          tiers: TIERS,
          lanes: LANES,
          entityIds: selected,
          waves,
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
