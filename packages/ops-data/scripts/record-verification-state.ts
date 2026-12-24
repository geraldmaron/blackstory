/**
 * Records standing per-entity verification verdicts in `research.entity_verification_state` so
 * periodic enrichment waves skip known-good records until content, evidence, floor version, or
 * expiry changes, and route held records cleanly through bounded secondary review (max 2 cycles).
 *
 * Dry-run by default; pass `--apply` (with `DRY_RUN=0`) to write.
 *
 * Usage:
 *   node --conditions development --import tsx packages/ops-data/scripts/record-verification-state.ts \
 *     --ids=id1,id2 --truth=supported --depth=adequate --eligibility=eligible \
 *     --reviewer-actor=agy-review:gemini-4-neon-medium --reviewer-family=google [--apply]
 *
 *   ... --ids=id3 --truth=unresolved --depth=hollow --eligibility=hold \
 *     --hold-reason="web check unconfirmed date" --increment-hold-cycles [--apply]
 *
 * --from-served grades depth and expiry per record from what is live (`floor:v4`) and ignores
 * --depth, so publishing alone never earns `adequate`.
 */
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { FLOOR_VERSION } from './lib/enrichment-non-regression.ts';
import { evidenceDigestFor } from './lib/entity-enrichment-fetch.ts';
import {
  HISTORICAL_EXPIRY_DAYS,
  LIVING_OR_ACTIVE_EXPIRY_DAYS,
  assessServedRecord,
} from './lib/served-record-assessment.ts';
import { connectWithDeadline, normalizePgConnectionString } from './lib/pg-connection.ts';
import { HOLD_RETRY_DAYS, assertHoldReason } from './lib/hold-reasons.ts';
import { WEB_CHECK_POLICY } from './lib/web-fact-check.ts';

export type TruthAxis = 'unchecked' | 'wrong' | 'unresolved' | 'supported';
export type DepthAxis = 'unchecked' | 'listing_only' | 'hollow' | 'adequate';
export type EligibilityAxis = 'unchecked' | 'hold' | 'eligible';

/** Deterministic fingerprint of the served public record so any content edit reopens verification. */
export function computeServedContentHash(row: {
  readonly display_name: string;
  readonly summary: string | null;
  readonly lat: number | null;
  readonly lng: number | null;
  readonly claims: unknown;
  readonly projection: Record<string, unknown> | null;
}): string {
  const proj = row.projection ?? {};
  const claims = Array.isArray(row.claims)
    ? row.claims
        .map((c) => {
          const rec = c && typeof c === 'object' ? (c as Record<string, unknown>) : {};
          return [
            String(rec.predicate ?? ''),
            String(rec.object ?? ''),
            String(rec.citationHref ?? ''),
          ];
        })
        .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
    : [];
  return createHash('sha256')
    .update(
      JSON.stringify([
        row.display_name,
        row.summary ?? '',
        typeof proj.historicalContext === 'string' ? proj.historicalContext : '',
        typeof proj.extendedNarrative === 'string' ? proj.extendedNarrative : '',
        typeof proj.impactStatement === 'string' ? proj.impactStatement : '',
        row.lat,
        row.lng,
        claims,
      ]),
    )
    .digest('hex');
}

export async function recordVerificationStates(
  client: Pick<pg.PoolClient, 'query'>,
  input: {
    readonly entityIds: readonly string[];
    readonly truth: TruthAxis;
    readonly depth: DepthAxis;
    readonly eligibility: EligibilityAxis;
    readonly floorVersion?: string;
    readonly policyVersion?: string;
    readonly reviewerActor?: string;
    readonly reviewerFamily?: string;
    readonly holdReason?: string | null;
    readonly incrementHoldCycles?: boolean;
    readonly expiryDays?: number;
    /** Grade depth and expiry per record from the served row instead of trusting `depth`. */
    readonly fromServed?: boolean;
  },
): Promise<{ readonly updated: number; readonly belowFloor: Record<string, readonly string[]> }> {
  const belowFloor: Record<string, readonly string[]> = {};
  if (input.entityIds.length === 0) return { updated: 0, belowFloor };
  if (input.eligibility === 'hold') assertHoldReason(input.holdReason);
  const floorVersion = input.floorVersion ?? FLOOR_VERSION;
  const policyVersion = input.policyVersion ?? WEB_CHECK_POLICY;

  const liveRows = await client.query<{
    entity_id: string;
    kind: string;
    display_name: string;
    summary: string | null;
    lat: number | null;
    lng: number | null;
    claims: unknown;
    projection: Record<string, unknown> | null;
  }>(
    `SELECT re.entity_id, re.kind, re.display_name, re.summary, re.lat, re.lng, re.claims, re.projection
       FROM published.release_entities re
       JOIN published.active_release a ON a.release_id = re.release_id
      WHERE re.entity_id = ANY($1::text[])`,
    [input.entityIds],
  );
  const liveById = new Map(liveRows.rows.map((r) => [r.entity_id, r]));

  const evRows = await client.query<{ entity_id: string; content_hash: string | null }>(
    `SELECT entity_id, content_hash
       FROM research.entity_evidence
      WHERE entity_id = ANY($1::text[]) AND status = 'captured'`,
    [input.entityIds],
  );
  const evById = new Map<string, { content_hash: string | null }[]>();
  for (const r of evRows.rows) {
    const list = evById.get(r.entity_id) ?? [];
    list.push({ content_hash: r.content_hash });
    evById.set(r.entity_id, list);
  }

  const now = new Date();
  const actors = input.reviewerActor ? [input.reviewerActor] : [];
  const families = input.reviewerFamily ? [input.reviewerFamily] : [];

  for (const id of input.entityIds) {
    const live = liveById.get(id);
    const served = input.fromServed && live ? assessServedRecord(live) : null;
    if (input.fromServed && served === null)
      throw new Error(`${id} is not in the active release; nothing to grade`);
    if (served !== null && served.depth !== 'adequate') belowFloor[id] = served.depthReasons;
    const depth = served?.depth ?? input.depth;
    const expiryDays = served?.expiryDays ?? input.expiryDays ?? HISTORICAL_EXPIRY_DAYS;
    const isVerifiedGood =
      input.truth === 'supported' && depth === 'adequate' && input.eligibility === 'eligible';
    const verifiedAt = isVerifiedGood ? now.toISOString() : null;
    const expiresAt = isVerifiedGood
      ? new Date(now.getTime() + expiryDays * 86_400_000).toISOString()
      : input.eligibility === 'hold' && !input.holdReason?.startsWith('human:')
        ? new Date(now.getTime() + HOLD_RETRY_DAYS * 86_400_000).toISOString()
        : null;
    const contentHash = live ? computeServedContentHash(live) : null;
    const evidenceHash = evidenceDigestFor(evById.get(id) ?? []);
    await client.query(
      `INSERT INTO research.entity_verification_state
         (entity_id, truth, depth, eligibility, content_hash, evidence_hash,
          floor_version, policy_version, reviewer_actors, reviewer_families,
          hold_reason, hold_cycles, verified_at, expires_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::text[], $10::text[], $11, $12, $13, $14, now())
       ON CONFLICT (entity_id) DO UPDATE SET
         truth = EXCLUDED.truth,
         depth = EXCLUDED.depth,
         eligibility = EXCLUDED.eligibility,
         content_hash = COALESCE(EXCLUDED.content_hash, research.entity_verification_state.content_hash),
         evidence_hash = COALESCE(EXCLUDED.evidence_hash, research.entity_verification_state.evidence_hash),
         floor_version = EXCLUDED.floor_version,
         policy_version = EXCLUDED.policy_version,
         reviewer_actors = ARRAY(
           SELECT DISTINCT x FROM unnest(
             research.entity_verification_state.reviewer_actors || EXCLUDED.reviewer_actors
           ) AS x
         ),
         reviewer_families = ARRAY(
           SELECT DISTINCT x FROM unnest(
             research.entity_verification_state.reviewer_families || EXCLUDED.reviewer_families
           ) AS x
         ),
         hold_reason = CASE
           WHEN EXCLUDED.truth = 'supported' AND EXCLUDED.eligibility = 'eligible'
             THEN NULL
           ELSE EXCLUDED.hold_reason
         END,
         hold_cycles = CASE
           -- A clean publish ends the hold count even when the record is still below the floor.
           WHEN EXCLUDED.truth = 'supported' AND EXCLUDED.eligibility = 'eligible'
             THEN 0
           WHEN $15::boolean
             THEN research.entity_verification_state.hold_cycles + 1
           ELSE research.entity_verification_state.hold_cycles
         END,
         verified_at = COALESCE(EXCLUDED.verified_at, research.entity_verification_state.verified_at),
         expires_at = EXCLUDED.expires_at,
         updated_at = now()`,
      [
        id,
        input.truth,
        depth,
        input.eligibility,
        contentHash,
        evidenceHash,
        floorVersion,
        policyVersion,
        actors,
        families,
        input.holdReason ?? null,
        input.incrementHoldCycles ? 1 : 0,
        verifiedAt,
        expiresAt,
        input.incrementHoldCycles === true,
      ],
    );
  }
  return { updated: input.entityIds.length, belowFloor };
}

/**
 * Verified-good records whose served text, claims, pin or captured evidence no longer match what
 * was verified, and holds AI can retry whose captured evidence changed. The selector reopens these; without this comparison the stored hashes do nothing.
 */
export async function findDriftedVerified(client: Pick<pg.Pool, 'query'>): Promise<string[]> {
  const rows = await client.query<{
    entity_id: string;
    display_name: string;
    summary: string | null;
    lat: number | null;
    lng: number | null;
    claims: unknown;
    projection: Record<string, unknown> | null;
    content_hash: string | null;
    evidence_hash: string | null;
    eligibility: string;
    evidence: { content_hash: string | null }[] | null;
  }>(
    `SELECT re.entity_id, re.display_name, re.summary, re.lat, re.lng, re.claims, re.projection,
            evs.content_hash, evs.evidence_hash, evs.eligibility,
            (SELECT jsonb_agg(jsonb_build_object('content_hash', ev.content_hash))
               FROM research.entity_evidence ev
              WHERE ev.entity_id = re.entity_id AND ev.status = 'captured') AS evidence
       FROM research.entity_verification_state evs
       JOIN published.active_release a ON a.id = 'active'
       JOIN published.release_entities re
         ON re.release_id = a.release_id AND re.entity_id = evs.entity_id
      WHERE (evs.truth = 'supported' AND evs.depth = 'adequate' AND evs.eligibility = 'eligible')
         OR (evs.eligibility = 'hold' AND COALESCE(evs.hold_reason, '') NOT LIKE 'human:%')`,
  );
  return rows.rows
    .filter(
      (row) =>
        (row.eligibility !== 'hold' && row.content_hash !== computeServedContentHash(row)) ||
        row.evidence_hash !== evidenceDigestFor(row.evidence ?? []),
    )
    .map((row) => row.entity_id);
}

function flag(name: string, fallback = ''): string {
  const hit = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  return hit === undefined ? fallback : hit.slice(name.length + 3);
}

async function main(): Promise<void> {
  const ids = [
    ...new Set(
      flag('ids')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];
  if (ids.length === 0) throw new Error('--ids=id1,id2,... is required');
  const truth = flag('truth', 'unchecked') as TruthAxis;
  const depth = flag('depth', 'unchecked') as DepthAxis;
  const eligibility = flag('eligibility', 'unchecked') as EligibilityAxis;
  const floorVersion = flag('floor-version', FLOOR_VERSION);
  const reviewerActor = flag('reviewer-actor');
  const reviewerFamily = flag('reviewer-family');
  const holdReason = flag('hold-reason') || null;
  const incrementHoldCycles = process.argv.includes('--increment-hold-cycles');
  const livingOrActive = process.argv.includes('--living-or-active');
  const fromServed = process.argv.includes('--from-served');
  const apply = process.argv.includes('--apply') && process.env.DRY_RUN === '0';

  const summary = {
    mode: apply ? 'applied' : 'dry-run',
    idsCount: ids.length,
    truth,
    depth: fromServed ? 'graded from the served record' : depth,
    eligibility,
    floorVersion,
    reviewerActor: reviewerActor || null,
    reviewerFamily: reviewerFamily || null,
    holdReason,
    incrementHoldCycles,
    expiryDays: fromServed
      ? 'graded from the served record'
      : livingOrActive
        ? LIVING_OR_ACTIVE_EXPIRY_DAYS
        : HISTORICAL_EXPIRY_DAYS,
  };
  if (!apply) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  const pool = new pg.Pool(normalizePgConnectionString(databaseUrl));
  const client = await connectWithDeadline<pg.PoolClient>(pool);
  try {
    await client.query('BEGIN');
    const result = await recordVerificationStates(client, {
      entityIds: ids,
      truth,
      depth,
      eligibility,
      floorVersion,
      ...(reviewerActor ? { reviewerActor } : {}),
      ...(reviewerFamily ? { reviewerFamily } : {}),
      holdReason,
      incrementHoldCycles,
      fromServed,
      expiryDays: livingOrActive ? LIVING_OR_ACTIVE_EXPIRY_DAYS : HISTORICAL_EXPIRY_DAYS,
    });
    await client.query('COMMIT');
    console.log(JSON.stringify({ ...summary, ...result }, null, 2));
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
