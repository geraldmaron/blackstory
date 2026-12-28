/**
 * New records, one command: capture -> claim review -> ledger -> public-text review -> web fact
 * check -> publish -> catalog republish, for landscape ids that already carry their evidence. It
 * runs the existing steps in the order docs/research/claim-review-handoff.md fixes and stops the
 * whole batch when a step is incomplete. Exit codes of those steps are not trusted: the reviewer
 * exits 0 with verdicts missing and the ledger apply exits 0 with refusals, so each result is read
 * and counted.
 *
 * Dry run by default: packets, Sol's claim review and the ledger dry run, nothing written. Capture
 * writes, so a dry run never captures: a new record whose sources are not yet captured has no
 * reviewable claims until a run with --apply. Keep the same --work-dir across a correction loop:
 * verdict-cache.jsonl there lets claims whose packetHash did not change skip Sol.
 * DATA LEAVES THIS MACHINE in both modes (claim and source text go to OpenAI through Codex).
 *
 * The reviews prove the text matches its sources, not that the sources are right, so after text
 * review each record's public text is checked against the open web (lib/web-fact-check.ts). A
 * high or medium finding with a quote holds the record. web-check.jsonl in the work dir keeps the
 * verdicts, and text that already passed is not checked again.
 *
 * --web-check-only audits records that are already reviewed or live: it builds their text packets
 * (read only), runs the web check alone and writes nothing to the database.
 *
 * A step that dies on a dropped connection is retried three times, and a publish that still
 * fails that way is published in groups of three. The two Sol review steps are never retried.
 *
 *   cd apps/web && set -a && . ./.env.local && set +a && cd - && export DATABASE_SSL=1
 *   DATABASE_URL="$ADMIN_DATABASE_URL" node --conditions development --import tsx \
 *     packages/ops-data/scripts/research-batch.ts --ids=id1,id2 --work-dir=<dir outside the repo> \
 *     --drafter-actor=<who wrote the text> --drafter-family=anthropic \
 *     [--preservation-decisions=<file>] [--max=50] [--apply] [--correct] [--stage-only]
 *     [--web-check-only] [--wave-tag=wave:YYYY-MM-label]
 *
 * --stage-only (with --apply) runs capture, claim review, both ledgers, and the publisher dry-run
 * gate, then appends eligible ids to <work-dir>/staged-ready-ids.txt and stops before touching
 * published.release_entities or dispatching the catalog republish workflow.
 *
 * Before anything else, records whose text fails `preReviewTextCheck` (lowercase display name, a
 * month with no year, an em dash) are held with the reason, so they never cost a Sol cycle.
 *
 * --correct changes records that are already live, in place, after the same review.
 * Captures use the standing rule below plus any decisions passed in; a source with neither stays
 * uncaptured and blocks its claims. RESEARCH_RUN_LOG=<file> appends one JSON line per run.
 *
 * A blocked claim, a missing verdict, a ledger refusal or a rejected claim holds that record
 * alone, and so does a record the publisher's own gates skip.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import {
  isHostAllowedByProfile,
  loadResearchProfile,
  type ResearchProfile,
} from '@repo/research-kernel';
import { normalizePgConnectionString } from './lib/pg-connection.ts';
import { preReviewTextCheck } from './lib/pre-review-text-check.ts';
import type { PublicTextPacket } from './lib/public-text-review.ts';
import {
  resolveCrossVendorReviewer,
  reviewerActorIdFor,
  type ResolvedReviewer,
  type ReviewerBackend,
} from './lib/reviewer-exec.ts';
import { lookupSourceRegisterByUrl } from './lib/source-register.ts';
import { isReputableSecondaryHost, isTier1Host, isWikipediaHost } from './lib/tier1-sources.ts';
import {
  runWebChecks,
  webCheckKey,
  webCheckOutcome,
  needsMorePages,
  pagesWereAdded,
  priorFindingsToAnswer,
  recordText,
  WEB_CHECK_CLEARED_SQL,
  usableOutsidePages,
  WEB_CHECK_PRIOR_FINDINGS_SQL,
  type WebCheckSuppliedPage,
} from './lib/web-fact-check.ts';

const SCRIPTS = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(SCRIPTS, '../../..');
const KILL_SWITCH_ID = 'research-campaigns';
const DEFAULT_REVIEWER = {
  actorId: 'codex-review:gpt-6.1-sol',
  family: 'openai',
  model: 'gpt-6.1-sol',
};

export function resolveReviewer(profile: ResearchProfile): {
  readonly actorId: string;
  readonly family: string;
  readonly model: string;
} {
  if (profile.reviewer) {
    return {
      actorId: profile.reviewer.actorId,
      family: profile.reviewer.modelFamily,
      model: profile.reviewer.model,
    };
  }
  return DEFAULT_REVIEWER;
}

/**
 * Standing capture rule: a page permitted by the active ResearchProfile's standingCaptureHosts
 * policy (or, for the black-history profile, the legacy source-register / tier-1 allowlist) may be
 * kept as a private text copy for the profile's retention window so review can check claims against
 * it; it is never publicly archived. Wikipedia and unrecognized hosts get no decision.
 */
export function standingDecisions(
  urls: readonly string[],
  now: Date,
  profile?: ResearchProfile,
): Record<string, unknown>[] {
  const retentionDays = profile?.standingCaptureHosts?.retentionDays ?? 365;
  const expires = new Date(now.getTime() + retentionDays * 86_400_000);
  const useLegacyBlackHistoryHosts = !profile || profile.id === 'black-history';
  return [...new Set(urls)]
    .filter((url) => {
      if (isWikipediaHost(url)) return false;
      if (profile && isHostAllowedByProfile(url, profile)) return true;
      if (!useLegacyBlackHistoryHosts) return false;
      return (
        isTier1Host(url) ||
        isReputableSecondaryHost(url) ||
        lookupSourceRegisterByUrl(url) !== undefined
      );
    })
    .map((sourceUrl) => ({
      sourceUrl,
      allowTextRetention: true,
      allowArchive: false,
      sensitivity: 'public',
      reviewedBy: `standing rule (${profile?.id ?? 'black-history'})`,
      reviewedAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      basis:
        'Private evidence copy from a profile-recognized publisher, kept only so claim review can check each claim against its source; never republished or publicly archived.',
    }));
}

/** The first top-level JSON object in a step's stdout; steps print prose after their report. */
export function firstJson(stdout: string): Record<string, unknown> {
  const start = stdout.indexOf('{');
  for (
    let end = stdout.lastIndexOf('}');
    start >= 0 && end > start;
    end = stdout.lastIndexOf('}', end - 1)
  ) {
    try {
      return JSON.parse(stdout.slice(start, end + 1)) as Record<string, unknown>;
    } catch {
      // keep shrinking until the slice is the report alone
    }
  }
  throw new Error('step printed no JSON report');
}

/** Appends eligible ids to a deduplicated cutover manifest in the work dir. */
export function recordStagedReadyIds(filePath: string, ids: readonly string[]): string[] {
  let raw = '';
  try {
    raw = readFileSync(filePath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const existing = raw
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);
  const merged = [...new Set([...existing, ...ids.map((id) => id.trim()).filter(Boolean)])];
  writeFileSync(filePath, `${merged.join('\n')}\n`);
  return merged;
}

/** The ids the publisher's dry run lists as eligible, limited to the ones that were asked for. */
export function eligibleIds(dryRunOutput: string, asked: readonly string[]): string[] {
  const listed = new Set(
    [...dryRunOutput.matchAll(/^ {2}(\S+) \(basis=[^)]*\)$/gmu)].map((match) => match[1]),
  );
  return asked.filter((id) => listed.has(id));
}

/**
 * Which records clear claim review, and why each of the others is held. A record is held, alone,
 * when one of its claims is blocked, unreviewed, refused by the ledger or rejected; the rest of
 * the batch goes on.
 */
export function passingEntities(
  packets: readonly { packetId: string; entityId: string }[],
  verdictPacketIds: readonly string[],
  report: { rejected?: { entityId: string }[]; refused?: { packetId: string }[] },
  blockedEntityIds: readonly string[] = [],
): { passing: string[]; held: Record<string, string> } {
  const entityOf = new Map(packets.map((packet) => [packet.packetId, packet.entityId]));
  const reviewed = new Set(verdictPacketIds);
  const held: Record<string, string> = {};
  const hold = (entityId: string | undefined, reason: string): void => {
    if (entityId !== undefined && held[entityId] === undefined) held[entityId] = reason;
  };
  for (const entityId of blockedEntityIds) hold(entityId, 'a claim has no reviewable capture');
  for (const packet of packets) {
    if (!reviewed.has(packet.packetId)) hold(packet.entityId, 'a claim got no verdict');
  }
  for (const refusal of report.refused ?? []) {
    hold(entityOf.get(refusal.packetId), 'the ledger refused a verdict');
  }
  for (const rejection of report.rejected ?? []) hold(rejection.entityId, 'a claim was rejected');
  const all = [...new Set([...packets.map((packet) => packet.entityId), ...blockedEntityIds])];
  return { passing: all.filter((id) => held[id] === undefined), held };
}

/**
 * Split packets into those a cached verdict already covers and those Sol still has to read. A
 * verdict binds to `packetHash`, which covers the claim, its capture and the text, so an unchanged
 * hash from the same reviewer is the same review; the ledger apply re-checks every quote either
 * way. A correction loop that only rewords the summary then re-reviews nothing at claim level.
 */
export function splitByCachedVerdict<P extends { packetHash: string }>(
  packets: readonly P[],
  cache: readonly Record<string, unknown>[],
  reviewerActorId: string,
): { cached: Record<string, unknown>[]; todo: P[] } {
  const byHash = new Map<string, Record<string, unknown>>();
  for (const verdict of cache) {
    if (verdict.reviewerActorId === reviewerActorId && typeof verdict.packetHash === 'string') {
      byHash.set(verdict.packetHash, verdict);
    }
  }
  const cached: Record<string, unknown>[] = [];
  const todo: P[] = [];
  for (const packet of packets) {
    const hit = byHash.get(packet.packetHash);
    if (hit === undefined) todo.push(packet);
    else cached.push(hit);
  }
  return { cached, todo };
}

/** Packets whose verdict the ledger's mechanical check refused. */
export function refusedPacketIds(dry: Record<string, unknown>): ReadonlySet<string> {
  const refused = Array.isArray(dry.refused) ? (dry.refused as { packetId?: unknown }[]) : [];
  return new Set(refused.flatMap((entry) => (entry?.packetId ? [String(entry.packetId)] : [])));
}

function flag(name: string, fallback?: string): string {
  const hit = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  if (hit) return hit.slice(name.length + 3);
  if (fallback === undefined) throw new Error(`--${name}= is required`);
  return fallback;
}

const RETRIES = 3;
const RETRY_PAUSE_MS = 4000;

/** True when a failed step's output shows the uplink dropped, which a second try can get past. */
// shortcut: matches anywhere in the output, so a step that fails for another reason while its
// output holds one of these words is retried too; narrow it if that ever costs more than time.
export function isConnectionFailure(output: string): boolean {
  return /ECONNRESET|EPIPE|ETIMEDOUT|SSL|bad record mac|Connection terminated|socket hang up/u.test(
    output,
  );
}

/** A step that still failed on the connection after its retries. */
export class ConnectionError extends Error {}

/**
 * Publish in one transaction. When that still dies on the connection after its retries, publish
 * three records at a time: a short transaction gets through an uplink that drops a long one. It
 * returns what went live and what did not, so a partial result still reaches the catalog step.
 */
export function publishWithFallback(
  ids: readonly string[],
  publish: (ids: readonly string[]) => void,
): { published: string[]; unpublished: string[] } {
  try {
    publish(ids);
    return { published: [...ids], unpublished: [] };
  } catch (error) {
    if (!(error instanceof ConnectionError)) throw error;
    const published: string[] = [];
    const unpublished: string[] = [];
    for (let at = 0; at < ids.length; at += 3) {
      const group = ids.slice(at, at + 3);
      try {
        publish(group);
        published.push(...group);
      } catch (groupError) {
        console.error(`Not published: ${group.join(', ')} (${String(groupError)})`);
        unpublished.push(...group);
      }
    }
    if (published.length === 0) throw error;
    return { published, unpublished };
  }
}

/**
 * Run one step. A dropped connection is retried; any other failure stops at once. Pass
 * `retry = false` for a step that is not safe or not worth running twice.
 */
function step(
  label: string,
  script: string,
  args: string[],
  env: Record<string, string> = {},
  retry = true,
): string {
  for (let attempt = 0; ; attempt += 1) {
    console.log(`\n== ${label} ==`);
    const result = spawnSync(
      process.execPath,
      ['--conditions', 'development', '--import', 'tsx', join(REPO_ROOT, script), ...args],
      {
        cwd: REPO_ROOT,
        env: { ...process.env, ...env },
        encoding: 'utf8',
        maxBuffer: 256 * 1024 * 1024,
      },
    );
    process.stdout.write(result.stdout ?? '');
    process.stderr.write(result.stderr ?? '');
    if (result.status === 0) return result.stdout ?? '';
    const failure = `${label} exited ${result.status}`;
    if (!retry || !isConnectionFailure(`${result.stdout ?? ''}${result.stderr ?? ''}`))
      throw new Error(failure);
    if (attempt === RETRIES) throw new ConnectionError(failure);
    console.log(
      `\n${label}: the connection dropped; retry ${attempt + 1} of ${RETRIES} in ${RETRY_PAUSE_MS / 1000} seconds`,
    );
    // spawnSync keeps step() synchronous, so the pause blocks too.
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, RETRY_PAUSE_MS);
  }
}

const jsonl = (path: string): Record<string, unknown>[] =>
  readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line) as Record<string, unknown>);

/** A JSONL file that may not exist yet. Read it directly rather than check first, which races. */
const jsonlIfPresent = (path: string): Record<string, unknown>[] => {
  try {
    return jsonl(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
};

/**
 * Check each record against the open web and return the held ones with why. Every
 * record starts held and a passing verdict clears it, so one that was never checked cannot slip
 * through. Verdicts land in web-check.jsonl one by one. The latest usable verdict for the exact
 * name, text and claims stands, pass or hold: a held record must change before it is sent again,
 * so a second draw cannot pass what the first one caught. `notes` collects the low findings.
 */
export async function webCheckHolds(
  approved: readonly string[],
  kindOf: ReadonlyMap<string, string>,
  workDir: string,
  notes: Record<string, readonly string[]> = {},
  options: {
    readonly backend?: ReviewerBackend;
    readonly model?: string;
    readonly family?: string;
    readonly actorId?: string;
    readonly suppliedPagesByEntity?: ReadonlyMap<string, readonly WebCheckSuppliedPage[]>;
    /** Findings that held each record before, from the ledger. */
    readonly priorFindings?: ReadonlyMap<string, readonly string[]>;
    /** Sentences an earlier check passed, from the ledger. */
    readonly cleared?: ReadonlyMap<string, readonly string[]>;
  } = {},
): Promise<Record<string, readonly string[]>> {
  const backend: ReviewerBackend = options.backend ?? 'codex';
  const reviewerActorId =
    options.actorId ??
    (options.model ? reviewerActorIdFor(backend, options.model, 'web-check') : undefined);
  const held: Record<string, readonly string[]> = Object.fromEntries(
    approved.map((id) => [id, ['the web check did not run for this record']]),
  );
  const file = join(workDir, 'web-check.jsonl');
  const key = (id: unknown, checkKey: unknown): string => `${String(id)} ${String(checkKey)}`;
  const strings = (value: unknown): readonly string[] =>
    Array.isArray(value) ? value.map(String) : [];
  const priorFor = (id: string): readonly string[] =>
    priorFindingsToAnswer(options.priorFindings?.get(id) ?? []);
  type Scope = {
    readonly text?: string;
    readonly name?: string;
    readonly cleared?: readonly string[];
  };
  const scopeOf = (line: Record<string, unknown>): Scope => ({
    ...(typeof line.text === 'string' ? { text: line.text } : {}),
    ...(typeof line.displayName === 'string' ? { name: line.displayName } : {}),
    cleared: strings(line.cleared),
  });
  const settle = (id: string, verdict: unknown, from: string, scope: Scope): void => {
    const outcome = webCheckOutcome(verdict, priorFor(id), scope);
    if (outcome.holds.length > 0) held[id] = outcome.holds;
    else delete held[id];
    if (outcome.notes.length > 0) notes[id] = outcome.notes;
    console.log(`${id}: ${outcome.holds.length > 0 ? 'held' : 'passed'}${from}`);
    for (const note of outcome.notes) console.log(`  note ${note}`);
  };
  const pageUrls = (id: string, citedUrls: readonly string[]): readonly string[] =>
    usableOutsidePages(citedUrls, options.suppliedPagesByEntity?.get(id) ?? []).map((p) => p.url);
  const standing = new Map<string, Record<string, unknown>>();
  for (const line of jsonlIfPresent(file)) {
    if (webCheckOutcome(line.verdict, strings(line.priorFindings), scopeOf(line)).usable)
      standing.set(key(line.id, line.checkKey), line);
  }
  // The text packets hold the exact text and citations the text review just approved.
  const todo = (jsonl(join(workDir, 'text-packets.jsonl')) as unknown as PublicTextPacket[])
    .filter((packet) => approved.includes(packet.entityId))
    .map((packet) => ({
      id: packet.entityId,
      displayName: packet.displayName,
      kind: kindOf.get(packet.entityId) ?? 'unknown',
      textHash: packet.textHash,
      ...packet.text,
      citedUrls: [...new Set(packet.claims.map((claim) => claim.citationHref))],
      priorFindings: priorFor(packet.entityId),
      // Only what is still in the text: a sentence that was edited is checked afresh.
      cleared: (options.cleared?.get(packet.entityId) ?? []).filter((sentence) =>
        recordText(packet.text).replace(/\s+/gu, ' ').includes(sentence),
      ),
    }))
    .filter((record) => {
      const before = standing.get(key(record.id, webCheckKey(record.textHash)));
      if (before === undefined) return true;
      const earlierPages = strings(before.suppliedUrls);
      const nowPages = pageUrls(record.id, record.citedUrls);
      if (
        needsMorePages(
          before.verdict,
          strings(before.priorFindings),
          earlierPages.length > 0 || nowPages.length > 0,
          scopeOf(before),
        ) &&
        pagesWereAdded(earlierPages, nowPages)
      )
        return true;
      settle(record.id, before.verdict, ' before, record unchanged', scopeOf(before));
      return false;
    });
  await runWebChecks(
    todo,
    join(workDir, backend),
    (record, verdict) => {
      const line = {
        id: record.id,
        displayName: record.displayName,
        textHash: record.textHash,
        checkKey: webCheckKey(record.textHash),
        priorFindings: record.priorFindings ?? [],
        text: recordText(record),
        cleared: record.cleared ?? [],
        suppliedUrls: pageUrls(record.id, record.citedUrls),
        ...(reviewerActorId !== undefined ? { reviewerActorId } : {}),
        ...(options.family !== undefined ? { reviewerFamily: options.family } : {}),
        verdict: verdict ?? null,
      };
      appendFileSync(file, `${JSON.stringify(line)}\n`);
      settle(record.id, verdict, '', {
        text: recordText(record),
        name: record.displayName,
        cleared: record.cleared ?? [],
      });
    },
    {
      backend,
      ...(options.model !== undefined ? { model: options.model } : {}),
      ...(options.suppliedPagesByEntity !== undefined
        ? { suppliedPagesByEntity: options.suppliedPagesByEntity }
        : {}),
    },
  );
  return held;
}

async function query<T extends pg.QueryResultRow>(sql: string, params: unknown[]): Promise<T[]> {
  const client = new pg.Client(normalizePgConnectionString(process.env.DATABASE_URL ?? ''));
  await client.connect();
  try {
    return (await client.query<T>(sql, params)).rows;
  } finally {
    await client.end();
  }
}

// Same citation fields capture-backfill reads for --landscape-ids.
const CITED_URLS_SQL = `
  SELECT DISTINCT btrim(cited.url) AS url
  FROM research.landscape_candidates lc
  CROSS JOIN LATERAL (
    SELECT lc.canonical_url AS url
    UNION ALL
    SELECT lc.payload->>'registrySourceUrl'
    UNION ALL
    SELECT citation->>'sourceUrl' FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(lc.payload->'evidenceCitations') = 'array'
        THEN lc.payload->'evidenceCitations' ELSE '[]'::jsonb END) citation
    UNION ALL
    SELECT claim->>'citationHref' FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(lc.payload->'summaryClaims') = 'array'
        THEN lc.payload->'summaryClaims' ELSE '[]'::jsonb END) claim
  ) cited
  WHERE lc.id = ANY($1::text[]) AND nullif(btrim(cited.url), '') IS NOT NULL`;

/** What a run did, for the run log. Filled as the run goes so a stopped run still reports. */
const log: Record<string, unknown> = {};

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');
  const requested = [
    ...new Set(
      flag('ids')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ];
  const max = Number(flag('max', '50'));
  const workDir = resolve(flag('work-dir'));
  const drafterActor = flag('drafter-actor');
  const drafterFamily = flag('drafter-family');
  const drafter = [`--drafter-actor=${drafterActor}`, `--drafter-family=${drafterFamily}`];
  const profile = loadResearchProfile(flag('profile', 'black-history'));
  const profileReviewer = resolveReviewer(profile);
  const reviewer: ResolvedReviewer = resolveCrossVendorReviewer({
    drafterFamily,
    requestedBackend: flag('reviewer-backend', 'auto'),
    requestedModel: flag('reviewer-model', ''),
    profileDefault: profileReviewer,
  });
  const webCheckReviewer: ResolvedReviewer = resolveCrossVendorReviewer({
    drafterFamily,
    requestedBackend: flag('web-check-backend', reviewer.backend),
    requestedModel: flag('web-check-model', reviewer.model),
    profileDefault: profileReviewer,
  });
  const webCheckPagesPath = flag('web-check-pages', '');
  const suppliedPagesByEntity: Map<string, readonly WebCheckSuppliedPage[]> | undefined =
    webCheckPagesPath
      ? new Map(
          Object.entries(
            JSON.parse(readFileSync(webCheckPagesPath, 'utf8')) as Record<
              string,
              readonly WebCheckSuppliedPage[]
            >,
          ),
        )
      : undefined;
  const deferCatalogRepublish = process.argv.includes('--defer-catalog-republish');
  const decisions = flag('preservation-decisions', '');
  const waveTag = flag('wave-tag', '');
  if (requested.length === 0 || requested.length > max)
    throw new Error(`${requested.length} ids; this run allows 1 to ${max}`);
  if (workDir.startsWith(REPO_ROOT)) throw new Error('--work-dir must be outside the repository');
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required (the admin login)');
  const correct = process.argv.includes('--correct');
  const stageOnly = process.argv.includes('--stage-only');
  Object.assign(log, {
    startedAt: new Date().toISOString(),
    profileId: profile.id,
    profileVersion: profile.version,
    drafterActor,
    drafterFamily,
    reviewerBackend: reviewer.backend,
    reviewerModel: reviewer.model,
    reviewerFamily: reviewer.family,
    webCheckBackend: webCheckReviewer.backend,
    webCheckModel: webCheckReviewer.model,
    apply,
    correct,
    stageOnly,
    deferCatalogRepublish,
    attempted: requested,
  });
  const switches = await query<{ enabled: boolean }>(
    'SELECT enabled FROM ops.kill_switches WHERE id = $1',
    [KILL_SWITCH_ID],
  );
  if (switches[0]?.enabled === true)
    throw new Error(`kill switch ${KILL_SWITCH_ID} is engaged; nothing run`);

  // Hold records whose text would bounce at Sol's text review anyway, before any capture or call.
  const textRows = await query<{
    id: string;
    kind: string;
    display_name: string;
    summary: string;
    historical_context: string | null;
  }>(
    `SELECT id, kind, display_name, coalesce(summary, '') AS summary,
            payload->>'historicalContext' AS historical_context
       FROM research.landscape_candidates WHERE id = ANY($1::text[])`,
    [requested],
  );
  const heldAtPreReview: Record<string, readonly string[]> = {};
  for (const row of textRows) {
    const { problems, warnings } = preReviewTextCheck({
      displayName: row.display_name,
      summary: row.summary,
      historicalContext: row.historical_context,
    });
    for (const warning of warnings) console.log(`Warning ${row.id}: ${warning}`);
    if (problems.length > 0) {
      heldAtPreReview[row.id] = problems;
      console.log(`Held ${row.id} before review: ${problems.join('; ')}`);
    }
  }
  log.heldAtPreReview = heldAtPreReview;
  const ids = requested.filter((id) => heldAtPreReview[id] === undefined);
  if (ids.length === 0)
    throw new Error('every record failed the pre-review text check; nothing run');
  mkdirSync(join(workDir, 'codex'), { recursive: true });
  const S = 'packages/ops-data/scripts';
  const kindOf = new Map(textRows.map((row) => [row.id, row.kind]));
  const webCheckNotes: Record<string, readonly string[]> = {};
  const priorFindings = new Map<string, string[]>();
  for (const row of await query<{ entityId: string; finding: string }>(
    WEB_CHECK_PRIOR_FINDINGS_SQL,
    [ids],
  ))
    priorFindings.set(row.entityId, [...(priorFindings.get(row.entityId) ?? []), row.finding]);
  const cleared = new Map<string, string[]>();
  for (const row of await query<{ entityId: string; sentence: string }>(WEB_CHECK_CLEARED_SQL, [
    ids,
  ]))
    cleared.set(row.entityId, [...(cleared.get(row.entityId) ?? []), row.sentence]);
  const reportWebHolds = (heldAtWebCheck: Record<string, readonly string[]>): void => {
    log.heldAtWebCheck = heldAtWebCheck;
    // Low findings hold nothing, and every one is on the run log for whoever corrects the record.
    log.webCheckNotes = webCheckNotes;
    for (const [id, problems] of Object.entries(heldAtWebCheck)) {
      console.log(`Held ${id} at the web check:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    }
  };
  if (process.argv.includes('--web-check-only')) {
    const idsFile = join(workDir, 'text-ids.txt');
    writeFileSync(idsFile, `${requested.join('\n')}\n`);
    step('text packets', `${S}/session-public-text-review.ts`, [
      '--step=prepare',
      `--ids-file=${idsFile}`,
      `--work-dir=${workDir}`,
    ]);
    console.log(`\n== web fact check (${webCheckReviewer.backend}:${webCheckReviewer.model}) ==`);
    const heldAtWebCheck = await webCheckHolds(requested, kindOf, workDir, webCheckNotes, {
      backend: webCheckReviewer.backend,
      model: webCheckReviewer.model,
      family: webCheckReviewer.family,
      actorId: reviewerActorIdFor(webCheckReviewer.backend, webCheckReviewer.model, 'web-check'),
      ...(suppliedPagesByEntity !== undefined ? { suppliedPagesByEntity } : {}),
      priorFindings,
      cleared,
    });
    reportWebHolds(heldAtWebCheck);
    const heldCount = Object.keys(heldAtWebCheck).length;
    console.log(
      `\nWeb check only: ${requested.length - heldCount} passed, ${heldCount} held. Nothing written.`,
    );
    return;
  }
  const packets = join(workDir, 'packets.jsonl');
  const verdicts = join(workDir, 'verdicts.jsonl');

  if (apply) {
    const cited = (await query<{ url: string }>(CITED_URLS_SQL, [ids])).map((row) => row.url);
    const explicit = decisions
      ? (JSON.parse(readFileSync(decisions, 'utf8')) as Record<string, unknown>[])
      : [];
    const decided = new Set(explicit.map((decision) => String(decision.sourceUrl)));
    const standing = standingDecisions(
      cited.filter((url) => !decided.has(url)),
      new Date(),
      profile,
    );
    const undecided = cited.filter(
      (url) => !decided.has(url) && !standing.some((decision) => decision.sourceUrl === url),
    );
    if (undecided.length > 0) console.log(`No capture decision for: ${undecided.join(', ')}`);
    log.undecidedSources = undecided;
    const decisionsFile = join(workDir, 'preservation-decisions.json');
    writeFileSync(decisionsFile, JSON.stringify([...explicit, ...standing], null, 2));
    step('capture', 'packages/operator-cli/src/bin.ts', [
      'capture-backfill',
      '--landscape-ids',
      ids.join(','),
      '--preservation-decisions',
      decisionsFile,
      '--commit',
    ]);
  }

  step('claim packets', `${S}/session-claim-review-prepare.ts`, [
    `--entity-ids=${ids.join(',')}`,
    `--out=${packets}`,
  ]);
  const blocked = JSON.parse(readFileSync(join(workDir, 'packets.blocked.json'), 'utf8')) as {
    missingEntityIds: string[];
    blocked: { entityId: string; reason?: string }[];
  };
  const blockedEntityIds = [
    ...new Set([...blocked.missingEntityIds, ...blocked.blocked.map((claim) => claim.entityId)]),
  ];
  const packetList = jsonl(packets).map((packet) => ({
    packetId: String(packet.packetId),
    entityId: String(packet.entityId),
  }));
  const uncaptured = blocked.blocked.filter((c) => c.reason === 'no_retained_capture_text').length;
  if (!apply && uncaptured > 0) {
    // Capture writes, so a dry run never captures: a new record's claims cannot be reviewed yet.
    console.log(
      `\n${uncaptured} claim(s) cite sources not captured yet. Capture runs only with --apply; ` +
        'a first run on a new record has to use it. It still holds each record on any blocked, ' +
        'rejected or unreviewed claim and publishes nothing that fails review.',
    );
  }
  if (packetList.length === 0) throw new Error('no claims to review; see packets.blocked.json');

  // Reuse the work dir across a correction loop and unchanged claims skip Sol.
  const cacheFile = join(workDir, 'verdict-cache.jsonl');
  const { cached, todo } = splitByCachedVerdict(
    jsonl(packets) as (Record<string, unknown> & { packetHash: string })[],
    jsonlIfPresent(cacheFile),
    reviewer.actorId,
  );
  const fresh = join(workDir, 'verdicts.fresh.jsonl');
  writeFileSync(fresh, '');
  if (todo.length > 0) {
    const todoPackets = join(workDir, 'packets.todo.jsonl');
    writeFileSync(todoPackets, todo.map((packet) => `${JSON.stringify(packet)}\n`).join(''));
    try {
      // Not retried: a second run empties `fresh` before the cache below reads it, and pays again.
      step(
        `claim review (${reviewer.backend}:${reviewer.model})`,
        `${S}/session-claim-review-codex.ts`,
        [
          `--packets-file=${todoPackets}`,
          `--out=${fresh}`,
          `--work-dir=${join(workDir, reviewer.backend)}`,
          `--backend=${reviewer.backend}`,
          `--model=${reviewer.model}`,
          `--reviewer-family=${reviewer.family}`,
          `--reviewer-actor=${reviewer.actorId}`,
        ],
        {},
        false,
      );
    } finally {
      // Cache whatever the reviewer returned even if the step failed, so a retry does not pay for it again.
      const landed = jsonlIfPresent(fresh);
      if (landed.length > 0) {
        appendFileSync(cacheFile, landed.map((v) => `${JSON.stringify(v)}\n`).join(''));
      }
    }
  }
  const freshVerdicts = jsonlIfPresent(fresh);
  writeFileSync(
    verdicts,
    [...cached, ...freshVerdicts].map((verdict) => `${JSON.stringify(verdict)}\n`).join(''),
  );
  console.log(`claim verdicts: ${cached.length} reused, ${freshVerdicts.length} new`);
  log.claimVerdictsReused = cached.length;
  const verdictPacketIds = jsonlIfPresent(verdicts).map((verdict) => String(verdict.packetId));
  const reviewerEnv = {
    CLAIM_REVIEW_REVIEWER_ACTOR_ID: reviewer.actorId,
    CLAIM_REVIEW_REVIEWER_MODEL_FAMILY: reviewer.family,
  };
  const ledgerArgs = [`--packets-file=${packets}`, `--verdicts-file=${verdicts}`];
  const dry = firstJson(
    step('ledger dry run', `${S}/session-claim-review-apply.ts`, ledgerArgs, {
      ...reviewerEnv,
      DRY_RUN: '1',
    }),
  );
  // A refused verdict is malformed (a quote that is not verbatim, say), not a judgment. Left in the
  // cache it would be reused, and refused again, on every later run.
  const refusedIds = refusedPacketIds(dry);
  if (refusedIds.size > 0) {
    writeFileSync(
      cacheFile,
      jsonlIfPresent(cacheFile)
        .filter((verdict) => !refusedIds.has(String(verdict.packetId)))
        .map((verdict) => `${JSON.stringify(verdict)}\n`)
        .join(''),
    );
    console.log(
      `Dropped ${refusedIds.size} refused verdict(s) from the cache: ${JSON.stringify(dry.refused)}`,
    );
  }
  const { passing, held: heldWhy } = passingEntities(
    packetList,
    verdictPacketIds,
    dry as { rejected?: { entityId: string }[]; refused?: { packetId: string }[] },
    blockedEntityIds,
  );
  const held = Object.keys(heldWhy);
  for (const [id, why] of Object.entries(heldWhy)) console.log(`Held ${id}: ${why}`);
  Object.assign(log, {
    packets: packetList.length,
    claimsApproved: ((dry.approved as unknown[]) ?? []).length,
    claimsRejected: ((dry.rejected as unknown[]) ?? []).length,
    clearedClaimReview: passing,
    heldAtClaimReview: heldWhy,
  });
  if (!apply) {
    console.log(
      `\nDry run: ${passing.length} records clear claim review, ${held.length} held (${held.join(', ') || 'none'}).`,
    );
    console.log(
      'Nothing written. Text review, the web check and publishing need the ledger, so they run only with --apply.',
    );
    return;
  }

  step('ledger write', `${S}/session-claim-review-apply.ts`, ledgerArgs, {
    ...reviewerEnv,
    DRY_RUN: '0',
    CLAIM_REVIEW_APPLY: '1',
  });
  if (passing.length === 0)
    throw new Error(`no record cleared claim review; held: ${held.join(', ')}`);

  const idsFile = join(workDir, 'text-ids.txt');
  writeFileSync(idsFile, `${passing.join('\n')}\n`);
  const text = `${S}/session-public-text-review.ts`;
  step('text packets', text, ['--step=prepare', `--ids-file=${idsFile}`, `--work-dir=${workDir}`]);
  // Not retried: a second run would pay for every record's review again.
  step(
    `text review (${reviewer.backend}:${reviewer.model})`,
    text,
    [
      '--step=review',
      `--work-dir=${workDir}`,
      `--backend=${reviewer.backend}`,
      `--model=${reviewer.model}`,
      `--reviewer-actor=${reviewer.actorId}`,
    ],
    {},
    false,
  );
  const applyText = [
    '--step=apply',
    `--work-dir=${workDir}`,
    ...drafter,
    `--reviewer-family=${reviewer.family}`,
  ];
  const textDry = firstJson(step('text ledger dry run', text, applyText, { DRY_RUN: '1' })) as {
    approved?: string[];
    refused?: unknown[];
  };
  // A record with no text verdict, a refused one or requested changes is simply not in `approved`.
  if ((textDry.refused ?? []).length > 0)
    console.log(`Text ledger refused: ${JSON.stringify(textDry.refused)}`);
  step('text ledger write', text, applyText, { DRY_RUN: '0', PUBLIC_TEXT_REVIEW_APPLY: '1' });
  // Text already approved as it stands is not reviewed again; the prepare step lists it.
  const onFilePath = join(workDir, 'text-on-file.json');
  const onFile = existsSync(onFilePath)
    ? ((JSON.parse(readFileSync(onFilePath, 'utf8')) as { approved?: string[] }).approved ?? [])
    : [];
  const approved = [...new Set([...(textDry.approved ?? []), ...onFile])];
  log.clearedTextReview = approved;

  // Both reviews prove the text matches its sources, not that the sources are right, so the open
  // web is checked before anything publishes.
  const webActorId = reviewerActorIdFor(
    webCheckReviewer.backend,
    webCheckReviewer.model,
    'web-check',
  );
  console.log(`\n== web fact check (${webCheckReviewer.backend}:${webCheckReviewer.model}) ==`);
  // Records held at text review are checked too: a corrector then gets both sets of findings in
  // one pass, where a text hold used to hide the web findings until the next full review.
  const heldAtWebCheck = await webCheckHolds(passing, kindOf, workDir, webCheckNotes, {
    backend: webCheckReviewer.backend,
    model: webCheckReviewer.model,
    family: webCheckReviewer.family,
    actorId: webActorId,
    ...(suppliedPagesByEntity !== undefined ? { suppliedPagesByEntity } : {}),
    priorFindings,
    cleared,
  });
  reportWebHolds(heldAtWebCheck);
  // The publisher reads these verdicts from the ledger; the file in the work directory is a cache.
  step(
    'web check ledger write',
    text,
    [
      '--step=web-apply',
      `--work-dir=${workDir}`,
      ...drafter,
      `--reviewer-actor=${webActorId}`,
      `--reviewer-family=${webCheckReviewer.family}`,
    ],
    {
      DRY_RUN: '0',
      PUBLIC_TEXT_REVIEW_APPLY: '1',
    },
  );
  if (approved.length === 0) throw new Error('no record passed text review; nothing to publish');
  const checked = approved.filter((id) => heldAtWebCheck[id] === undefined);
  if (checked.length === 0) throw new Error('no record passed the web check; nothing to publish');

  const publisher = `${S}/publish-release-entities-incremental.ts`;
  const correction = correct ? ['--republish', '--correct'] : [];
  // The publisher has gates of its own (carried live claims, depth, privacy). What it skips is
  // held with the rest; what it finds eligible ships.
  const dryPublish = step(
    'publisher dry run',
    publisher,
    [`--ids=${checked.join(',')}`, ...correction],
    { DRY_RUN: '1' },
  );
  const eligible = eligibleIds(dryPublish, checked);
  const skipped = checked.filter((id) => !eligible.includes(id));
  if (skipped.length > 0) console.log(`Held by the publisher: ${skipped.join(', ')}`);
  log.heldAtPublisher = skipped;
  if (eligible.length === 0) throw new Error('the publisher finds no record eligible');
  if (stageOnly) {
    const stagedFile = join(workDir, 'staged-ready-ids.txt');
    const totalStaged = recordStagedReadyIds(stagedFile, eligible);
    log.stagedReady = eligible;
    log.stagedReadyFile = stagedFile;
    console.log(
      `\nStaged ${eligible.length} ready for cutover (${totalStaged.length} total in ${stagedFile}): ${eligible.join(', ')}. ` +
        `Held: ${[...held, ...passing.filter((id) => !eligible.includes(id))].join(', ') || 'none'}.`,
    );
    console.log(
      'Nothing published to live release or CDN (--stage-only). Run publish-release-entities-incremental.ts at cutover; it rechecks every gate, the web check included.',
    );
    return;
  }
  const { published, unpublished } = publishWithFallback(eligible, (ids) => {
    step('publish', publisher, [`--ids=${ids.join(',')}`, ...correction], {
      DRY_RUN: '0',
      INCREMENTAL_PUBLISH_APPLY: '1',
    });
  });
  log.published = published;

  if (published.length > 0) {
    step(
      'record verification state',
      `${S}/record-verification-state.ts`,
      [
        `--ids=${published.join(',')}`,
        '--truth=supported',
        '--from-served',
        '--eligibility=eligible',
        `--reviewer-actor=${reviewer.actorId}`,
        `--reviewer-family=${reviewer.family}`,
        '--apply',
      ],
      { DRY_RUN: '0' },
    );
    // Tags, tier and depth score describe the text just replaced until the record is regraded.
    step(
      'regrade published records',
      `${S}/audit-entity-content.ts`,
      [`--entity-ids=${published.join(',')}`, ...(waveTag ? [`--wave-tag=${waveTag}`] : [])],
      { DRY_RUN: '0', CONTENT_AUDIT_APPLY: '1' },
    );
  }

  if (deferCatalogRepublish) {
    console.log(
      `\nPublished ${published.length} (catalog republish deferred): ${published.join(', ')}. ` +
        `Held: ${[...held, ...passing.filter((id) => !eligible.includes(id))].join(', ') || 'none'}.`,
    );
    console.log(
      'Run publish-release-catalog-artifacts.yml once at the end of the 500-record batch, then purge Cloudflare.',
    );
    if (unpublished.length > 0)
      throw new Error(`the publish step failed for ${unpublished.join(', ')}; run them again`);
    return;
  }

  // Local uploads over about 5 MB are cut off on this machine, so the workflow republishes.
  console.log('\n== catalog republish ==');
  const dispatch = spawnSync(
    'gh',
    [
      'workflow',
      'run',
      'publish-release-catalog-artifacts.yml',
      '--ref',
      'main',
      '-f',
      'force=true',
    ],
    { cwd: REPO_ROOT, stdio: 'inherit' },
  );
  console.log(
    `\nPublished ${published.length}: ${published.join(', ')}. Held: ${[...held, ...passing.filter((id) => !eligible.includes(id))].join(', ') || 'none'}.`,
  );
  if (correct) {
    console.log(
      'Live records changed: purge the Cloudflare zone (docs/security/cost-resource-controls.md).',
    );
  }
  if (dispatch.status !== 0)
    throw new Error('records are published but the catalog workflow was not dispatched; run it');
  if (unpublished.length > 0)
    throw new Error(`the publish step failed for ${unpublished.join(', ')}; run them again`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main()
    .catch((error) => {
      log.stopped = error instanceof Error ? error.message : String(error);
      console.error(`\nSTOPPED: ${String(log.stopped)}`);
      process.exitCode = 1;
    })
    .finally(() => {
      // One line per run; RESEARCH_RUN_LOG names the file. Counts need the attempted denominator.
      const path = process.env.RESEARCH_RUN_LOG;
      if (path)
        appendFileSync(path, `${JSON.stringify({ ...log, endedAt: new Date().toISOString() })}\n`);
    });
}
