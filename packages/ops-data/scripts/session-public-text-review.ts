/**
 * Review the exact text a new record will publish, against its claims and captured sources.
 *
 *   --step=prepare   build packets from the database (read only)
 *   --step=review    send each packet to Sol through Codex (DATA LEAVES THIS MACHINE: the record's
 *                    text, claims and captured public source text go to OpenAI; no database access)
 *   --step=apply     validate verdicts and record them; dry run unless DRY_RUN=0 PUBLIC_TEXT_REVIEW_APPLY=1
 *   --step=web-apply record the web fact check verdicts in <work-dir>/web-check.jsonl, so the
 *                    publisher can require a pass; same flags and switches as apply
 *
 * Usage (from repo root, after sourcing apps/web/.env.local and exporting DATABASE_SSL=1):
 *   node --conditions development --import tsx packages/ops-data/scripts/session-public-text-review.ts \
 *     --step=prepare --ids-file=<ids> --work-dir=<dir outside the repo> [--rejected-file=<json>]
 *   ... --step=review --work-dir=<dir> [--model=gpt-6.1-sol] [--concurrency=4]
 *   ... --step=apply --work-dir=<dir> --drafter-actor=<who actually wrote this text> --drafter-family=<model family>
 *
 * The drafter flags state the real author of the current text. They are required on apply because
 * a landscape row's metadata names whoever first produced the row, not whoever wrote this revision.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { mapPool } from '../../operator-cli/src/map-pool.ts';
import {
  DEFAULT_BACKEND_MODELS,
  reviewerActorIdFor,
  runReviewerExec,
  type ReviewerBackend,
} from './lib/reviewer-exec.ts';
import { connectWithDeadline, normalizePgConnectionString } from './lib/pg-connection.ts';
import { buildReleaseSourceFromLandscape } from './lib/incremental-publish.ts';
import { loadReviewClaims, recordDecision } from './lib/claim-review-ledger.ts';
import {
  PUBLIC_TEXT_OUTPUT_SCHEMA,
  PUBLIC_TEXT_REVIEW_ARTIFACT,
  buildPublicTextPrompt,
  completionPrompt,
  loadPublicTextReviews,
  providerOf,
  publicTextHash,
  standingRejectedFacts,
  textReviewsOnFile,
  validatePublicTextVerdict,
  type PublicTextPacket,
  type PublicTextVerdict,
} from './lib/public-text-review.ts';
import {
  WEB_CHECK_ARTIFACT,
  WEB_CHECK_MODEL,
  loadWebCheckReviews,
  webCheckKey,
  clearedSentences,
  needsMorePages,
  recordText,
  webCheckOutcome,
  WEB_CHECK_POLICY,
} from './lib/web-fact-check.ts';

const REPO_ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));

function flag(name: string, fallback?: string): string {
  const hit = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  if (hit) return hit.slice(name.length + 3);
  if (fallback === undefined) throw new Error(`--${name}= is required`);
  return fallback;
}

const workDir = resolve(flag('work-dir'));
if (workDir === REPO_ROOT || workDir.startsWith(`${REPO_ROOT}/`)) {
  throw new Error('--work-dir must be outside the repository so the reviewer cannot read it');
}
const packetsPath = join(workDir, 'text-packets.jsonl');
const verdictsPath = join(workDir, 'text-verdicts.jsonl');
const onFilePath = join(workDir, 'text-on-file.json');

const readJsonl = <T>(path: string): T[] =>
  readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line) as T);

async function withDb<T>(run: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required (source apps/web/.env.local)');
  const pool = new pg.Pool(normalizePgConnectionString(databaseUrl));
  const client = await connectWithDeadline<pg.PoolClient>(pool);
  try {
    return await run(client);
  } finally {
    client.release();
    await pool.end();
  }
}

/** Current packets, always rebuilt from the database so apply never trusts a file. */
async function buildPackets(
  client: pg.PoolClient,
  ids: readonly string[],
  rejectedFile: Record<string, { object: string }[]>,
): Promise<{ packets: PublicTextPacket[]; rows: Map<string, unknown>; blocked: unknown[] }> {
  const { prepared, blocked } = await loadReviewClaims(client, ids);
  const rejectedInLedger = await client.query<{ uri: string; object: string; href: string | null }>(
    `SELECT a.storage_uri AS uri, f->>'object' AS object, f->>'citationHref' AS href
     FROM research.artifacts a
     JOIN research.review_decisions r ON r.artifact_id = a.id AND r.decision = 'reject'
     CROSS JOIN LATERAL jsonb_array_elements(r.findings) f
     WHERE a.storage_uri = ANY($1::text[]) AND f ? 'object'`,
    [ids.map((id) => `landscape://${id}`)],
  );
  const approvedHashes = new Set(
    (
      await client.query<{ hash: string }>(
        `SELECT DISTINCT f->>'packetHash' AS hash
         FROM research.artifacts a
         JOIN research.review_decisions r ON r.artifact_id = a.id AND r.decision = 'approve'
         CROSS JOIN LATERAL jsonb_array_elements(r.findings) f
         WHERE a.storage_uri = ANY($1::text[]) AND f ? 'packetHash'`,
        [ids.map((id) => `landscape://${id}`)],
      )
    ).rows.map((row) => row.hash),
  );
  const packets: PublicTextPacket[] = [];
  const rows = new Map<string, unknown>();
  for (const id of new Set(prepared.map((claim) => claim.packet.entityId))) {
    const claims = prepared.filter((claim) => claim.packet.entityId === id);
    const entry = buildReleaseSourceFromLandscape(claims[0]!.row);
    if (!entry) continue;
    rows.set(id, claims[0]!.row);
    const sources = new Map(claims.map((claim) => [claim.claim.citationHref, claim.capture.text]));
    const rejected = new Set([
      ...(rejectedFile[id] ?? []).map((fact) => fact.object),
      ...standingRejectedFacts(
        rejectedInLedger.rows.filter((r) => r.uri === `landscape://${id}`),
        claims.map((claim) => claim.claim),
        new Set(
          claims
            .filter((claim) => approvedHashes.has(claim.packet.packetHash))
            .map((claim) => claim.claim.object),
        ),
      ),
    ]);
    packets.push({
      entityId: id,
      displayName: entry.displayName,
      textHash: publicTextHash(entry),
      text: {
        summary: entry.summary,
        ...(entry.historicalContext ? { historicalContext: entry.historicalContext } : {}),
        ...(entry.impactStatement ? { impactStatement: entry.impactStatement } : {}),
      },
      claims: claims.map((claim, index) => ({
        ref: `C${index + 1}`,
        object: claim.claim.object,
        citationHref: claim.claim.citationHref,
      })),
      sources: [...sources].map(([url, text]) => ({ url, text })),
      rejectedFacts: [...rejected],
    });
  }
  return { packets, rows, blocked };
}

async function prepare(): Promise<void> {
  const ids = readFileSync(flag('ids-file'), 'utf8')
    .trim()
    .split(/[\s,]+/u);
  const rejectedPath = flag('rejected-file', '');
  const rejected = rejectedPath ? JSON.parse(readFileSync(rejectedPath, 'utf8')) : {};
  mkdirSync(workDir, { recursive: true });
  const { packets, blocked, reviews } = await withDb(async (client) => ({
    ...(await buildPackets(client, ids, rejected)),
    reviews: await loadPublicTextReviews(client, ids),
  }));
  writeFileSync(packetsPath, `${packets.map((p) => JSON.stringify(p)).join('\n')}\n`);
  const onFile = textReviewsOnFile(packets, reviews);
  writeFileSync(onFilePath, JSON.stringify(onFile));
  console.log(`Already reviewed as they stand, not asked again: ${JSON.stringify(onFile)}`);
  console.log(`Packets: ${packets.length} of ${ids.length}; blocked claims: ${blocked.length}`);
  if (blocked.length > 0) console.log(JSON.stringify(blocked, null, 1));
}

async function review(): Promise<void> {
  const rawBackend = flag('backend', 'codex').trim().toLowerCase();
  if (rawBackend !== 'codex' && rawBackend !== 'agy' && rawBackend !== 'claude') {
    throw new Error(`Unsupported --backend="${rawBackend}"; expected codex, agy, or claude`);
  }
  const backend: ReviewerBackend = rawBackend;
  const model = flag('model', DEFAULT_BACKEND_MODELS[backend]);
  const reviewerActorId = flag('reviewer-actor', reviewerActorIdFor(backend, model));
  const concurrency = Number(flag('concurrency', '4'));
  const onFile = existsSync(onFilePath)
    ? (JSON.parse(readFileSync(onFilePath, 'utf8')) as { approved: string[]; rejected: string[] })
    : { approved: [], rejected: [] };
  const decided = new Set([...onFile.approved, ...onFile.rejected]);
  const packets = readJsonl<PublicTextPacket>(packetsPath).filter(
    (packet) => !decided.has(packet.entityId),
  );
  const schemaPath = join(workDir, 'text-schema.json');
  writeFileSync(schemaPath, JSON.stringify(PUBLIC_TEXT_OUTPUT_SCHEMA));
  // Records are reviewed `concurrency` at a time; lines keep packet order.
  const lines = await mapPool(
    packets,
    async (packet) => {
      const output = join(workDir, `text-${packet.entityId}.json`);
      if (existsSync(output)) rmSync(output);
      // Isolate each reviewer invocation in an empty per-record directory so untrusted sourceText
      // cannot instruct the read-only sandbox to inspect sibling packets or cached verdicts.
      const isolatedDir = join(workDir, `${backend}-text`, packet.entityId);
      mkdirSync(isolatedDir, { recursive: true });
      const ask = async (prompt: string): Promise<PublicTextVerdict | undefined> => {
        const result = await runReviewerExec({
          backend,
          model,
          workDir: isolatedDir,
          schemaPath,
          outputPath: output,
          prompt,
          timeoutMs: 20 * 60_000,
        });
        if (result.status !== 0 || !existsSync(output)) return undefined;
        return JSON.parse(readFileSync(output, 'utf8')) as PublicTextVerdict;
      };
      let verdict = await ask(buildPublicTextPrompt(packet));
      if (verdict === undefined) {
        console.error(`${packet.entityId}: ${backend} failed; no verdict`);
        return undefined;
      }
      // An approval that skips a claim ref is an unfinished answer, not a finding on the text. Ask
      // once more and take that answer, which may be a request for changes. Never for a rejection.
      const checked = validatePublicTextVerdict(packet, verdict);
      if (verdict.decision === 'approve' && !checked.ok) {
        console.log(`${packet.entityId}: approval incomplete (${checked.errors.join('; ')})`);
        verdict = (await ask(completionPrompt(packet, verdict, checked.errors))) ?? verdict;
      }
      console.log(`${packet.entityId}: ${verdict.decision}`);
      return JSON.stringify({
        entityId: packet.entityId,
        textHash: packet.textHash,
        reviewerActorId,
        verdict,
      });
    },
    { concurrency },
  );
  writeFileSync(verdictsPath, `${lines.filter((line) => line !== undefined).join('\n')}\n`);
}

type VerdictLine = {
  entityId: string;
  textHash: string;
  reviewerActorId: string;
  verdict: PublicTextVerdict;
};

async function apply(): Promise<void> {
  const write = process.env.DRY_RUN === '0' && process.env.PUBLIC_TEXT_REVIEW_APPLY === '1';
  const drafter = { actorId: flag('drafter-actor'), modelFamily: flag('drafter-family') };
  const reviewerFamily = flag('reviewer-family', 'openai');
  if (
    !providerOf(drafter.modelFamily) ||
    providerOf(drafter.modelFamily) === providerOf(reviewerFamily)
  ) {
    throw new Error('Drafter and reviewer must be known, different providers');
  }
  const lines = readJsonl<VerdictLine>(verdictsPath);
  const ids = lines.map((line) => line.entityId);
  if (lines.length === 0) {
    console.log(JSON.stringify({ approved: [], changesRequested: [], refused: [] }));
    return;
  }
  await withDb(async (client) => {
    await client.query(write ? 'BEGIN' : 'BEGIN READ ONLY');
    try {
      const { packets, rows } = await buildPackets(client, ids, {});
      const stored = new Map(readJsonl<PublicTextPacket>(packetsPath).map((p) => [p.entityId, p]));
      const profiles = (
        await client.query(`SELECT id, version FROM research.research_profiles WHERE active`)
      ).rows;
      if (profiles.length !== 1)
        throw new Error(`Expected one active research profile, found ${profiles.length}`);
      const report = {
        approved: [] as string[],
        changesRequested: [] as unknown[],
        refused: [] as unknown[],
      };
      for (const line of lines) {
        const current = packets.find((packet) => packet.entityId === line.entityId);
        const reviewed = stored.get(line.entityId);
        if (!current || !reviewed || current.textHash !== line.textHash) {
          report.refused.push({
            entityId: line.entityId,
            errors: ['text or claims changed since review'],
          });
          continue;
        }
        // Validate against the packet the reviewer actually saw, which also holds the rejected facts.
        const result = validatePublicTextVerdict(reviewed, line.verdict);
        if (!result.ok) {
          report.refused.push({ entityId: line.entityId, errors: result.errors });
          continue;
        }
        const approved = line.verdict.decision === 'approve';
        if (approved) report.approved.push(line.entityId);
        else
          report.changesRequested.push({
            entityId: line.entityId,
            findings: line.verdict.findings,
          });
        if (!write) continue;
        await recordDecision(client, {
          first: {
            row: rows.get(line.entityId) as never,
            producer: {
              actorId: drafter.actorId,
              actorType: 'model',
              modelFamily: drafter.modelFamily,
            },
          },
          decision: approved ? 'approve' : 'reject',
          claimVersionIds: [],
          findings: line.verdict.findings.map((finding) => ({ finding, textHash: line.textHash })),
          reviewer: { actorId: line.reviewerActorId, modelFamily: reviewerFamily },
          profile: { id: String(profiles[0]!.id), version: String(profiles[0]!.version) },
          artifact: {
            type: PUBLIC_TEXT_REVIEW_ARTIFACT,
            schemaId: 'PublicTextReview',
            contentHash: line.textHash,
            extensions: { entityId: line.entityId, clauses: line.verdict.clauses },
            independenceBasis:
              `Reviewer ${line.reviewerActorId} (${reviewerFamily}) reviewed the exact public text ` +
              `drafted by ${drafter.actorId} (${drafter.modelFamily}) against the record's claims ` +
              'and stored capture text. It tests support in those sources, not historical truth.',
          },
        });
      }
      await client.query(write ? 'COMMIT' : 'ROLLBACK');
      console.log(JSON.stringify({ mode: write ? 'applied' : 'dry-run', ...report }, null, 2));
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    }
  });
}

/**
 * Files the latest usable web-check verdict for each record's current text in the ledger. A
 * verdict for text that has since changed, or one already on file, is skipped.
 */
async function webApply(): Promise<void> {
  const write = process.env.DRY_RUN === '0' && process.env.PUBLIC_TEXT_REVIEW_APPLY === '1';
  const drafter = { actorId: flag('drafter-actor'), modelFamily: flag('drafter-family') };
  const reviewerFamily = flag('reviewer-family', 'openai');
  const reviewerActorId = flag('reviewer-actor', `codex-web-check:${WEB_CHECK_MODEL}`);
  if (
    !providerOf(drafter.modelFamily) ||
    !providerOf(reviewerFamily) ||
    providerOf(drafter.modelFamily) === providerOf(reviewerFamily)
  ) {
    throw new Error('Drafter and web checker must be known, different providers');
  }
  const latest = new Map<
    string,
    {
      id: string;
      checkKey: string;
      priorFindings?: readonly string[];
      text?: string;
      cleared?: readonly string[];
      suppliedUrls?: readonly string[];
      verdict: unknown;
      reviewerActorId?: string;
      reviewerFamily?: string;
    }
  >();
  for (const line of readJsonl<{
    id: string;
    checkKey: string;
    priorFindings?: readonly string[];
    text?: string;
    cleared?: readonly string[];
    suppliedUrls?: readonly string[];
    verdict: unknown;
    reviewerActorId?: string;
    reviewerFamily?: string;
  }>(join(workDir, 'web-check.jsonl'))) {
    if (webCheckOutcome(line.verdict, line.priorFindings, line).usable) latest.set(line.id, line);
  }
  const ids = [...latest.keys()];
  await withDb(async (client) => {
    await client.query(write ? 'BEGIN' : 'BEGIN READ ONLY');
    try {
      const { packets, rows } = await buildPackets(client, ids, {});
      const profiles = (
        await client.query(`SELECT id, version FROM research.research_profiles WHERE active`)
      ).rows;
      if (profiles.length !== 1)
        throw new Error(`Expected one active research profile, found ${profiles.length}`);
      const reviewsOnFile = await loadWebCheckReviews(client, ids);
      const keyed = (r: { entityId: string; checkKey: string }) => `${r.entityId} ${r.checkKey}`;
      // A hold for unconfirmed statements alone can be answered once, by a check given pages.
      const onFile = new Set(reviewsOnFile.filter((r) => r.pageGapOnly !== true).map(keyed));
      const pageGap = new Set(reviewsOnFile.filter((r) => r.pageGapOnly === true).map(keyed));
      const report = {
        passed: [] as string[],
        held: [] as string[],
        needsMorePages: [] as string[],
        skipped: [] as string[],
      };
      for (const line of latest.values()) {
        const current = packets.find((packet) => packet.entityId === line.id);
        if (
          !current ||
          webCheckKey(current.textHash) !== line.checkKey ||
          onFile.has(`${line.id} ${line.checkKey}`)
        ) {
          report.skipped.push(line.id);
          continue;
        }
        const suppliedPages = (line.suppliedUrls?.length ?? 0) > 0;
        if (pageGap.has(`${line.id} ${line.checkKey}`) && !suppliedPages) {
          report.skipped.push(line.id);
          continue;
        }
        if (needsMorePages(line.verdict, line.priorFindings ?? [], suppliedPages, line)) {
          report.needsMorePages.push(line.id);
          continue;
        }
        const outcome = webCheckOutcome(line.verdict, line.priorFindings, line);
        const passed = outcome.holds.length === 0;
        (passed ? report.passed : report.held).push(line.id);
        if (!write) continue;
        const lineActor = line.reviewerActorId ?? reviewerActorId;
        const lineFamily = line.reviewerFamily ?? reviewerFamily;
        if (!providerOf(lineFamily) || providerOf(drafter.modelFamily) === providerOf(lineFamily)) {
          throw new Error(
            `Web check verdict for ${line.id} used same/unknown provider (${lineFamily}) as drafter (${drafter.modelFamily})`,
          );
        }
        await recordDecision(client, {
          first: {
            row: rows.get(line.id) as never,
            producer: {
              actorId: drafter.actorId,
              actorType: 'model',
              modelFamily: drafter.modelFamily,
            },
          },
          decision: passed ? 'approve' : 'reject',
          claimVersionIds: [],
          findings: [
            ...outcome.holds.map((finding) => ({ finding, disposition: 'holds' })),
            ...outcome.notes.map((finding) => ({ finding, disposition: 'noted' })),
          ],
          reviewer: { actorId: lineActor, modelFamily: lineFamily },
          profile: { id: String(profiles[0]!.id), version: String(profiles[0]!.version) },
          artifact: {
            type: WEB_CHECK_ARTIFACT,
            schemaId: 'WebFactCheck',
            contentHash: line.checkKey,
            extensions: {
              entityId: line.id,
              textHash: current.textHash,
              policy: WEB_CHECK_POLICY,
              cleared: clearedSentences(recordText(current.text), line.verdict),
            },
            independenceBasis:
              `${lineActor} (${lineFamily}) checked the exact name and public text drafted by ` +
              `${drafter.actorId} (${drafter.modelFamily}) against pages on the open web outside ` +
              "the record's own sources.",
          },
        });
      }
      await client.query(write ? 'COMMIT' : 'ROLLBACK');
      console.log(JSON.stringify({ mode: write ? 'applied' : 'dry-run', ...report }, null, 2));
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    }
  });
}

const step = flag('step');
const done =
  step === 'prepare'
    ? prepare()
    : step === 'apply'
      ? apply()
      : step === 'web-apply'
        ? webApply()
        : review();
done.catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
