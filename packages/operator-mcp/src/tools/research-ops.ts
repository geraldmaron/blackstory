/**
 * Typed MCP tools for BlackStory research grading, sweeping, drafting, and bulk staging.
 *
 * Credentials (`DATABASE_URL`, `SUPABASE_SECRET_KEY`) live only in the MCP server's own process
 * environment (injected by the host via `scripts/start-operator-mcp-op.sh`). Agents invoke
 * typed verbs and never see secrets, `.env` files, or arbitrary shell execution.
 */
import { execFile } from 'node:child_process';
import { lstatSync, readlinkSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { redactSecretText } from '@repo/domain';
import { z } from 'zod';

const execFileAsync = promisify(execFile);
const REPO_ROOT = realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), '../../../..'));
const DEFAULT_EXEC_TIMEOUT_MS = 180_000;

function resolveCanonicalPath(target: string, depth = 0): string {
  if (depth > 16) {
    throw new Error('Too many symbolic links while resolving path');
  }
  const abs = resolve(target);
  try {
    const stat = lstatSync(abs);
    if (stat.isSymbolicLink()) {
      const linkTarget = readlinkSync(abs);
      return resolveCanonicalPath(resolve(dirname(abs), linkTarget), depth + 1);
    }
    return realpathSync(abs);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const parent = dirname(abs);
  if (parent === abs) return abs;
  const baseName = abs.slice(parent.length + (parent.endsWith('/') ? 0 : 1));
  return join(resolveCanonicalPath(parent, depth + 1), baseName);
}

function assertSafePathArg(
  value: string,
  label: string,
  options: { readonly mustBeOutsideRepo?: boolean } = {},
): string {
  const trimmed = value.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/u.test(trimmed)) {
    throw new Error(`${label} must be a non-empty path without control characters`);
  }
  if (options.mustBeOutsideRepo) {
    const resolved = resolveCanonicalPath(trimmed);
    const rel = relative(REPO_ROOT, resolved);
    const insideRepo = rel === '' || (!rel.startsWith('../') && rel !== '..' && !isAbsolute(rel));
    if (insideRepo) {
      throw new Error(`${label} must resolve outside the repository root`);
    }
  }
  return trimmed;
}

/** Redacts connection strings, API keys, secret tokens, JWTs, auth headers, and query secrets. */
export const redactSensitiveOutput = redactSecretText;

export type ResearchOpCommand = {
  readonly script: string;
  readonly args: readonly string[];
  readonly env: Readonly<Record<string, string>>;
};

export type ResearchOpExecutor = (
  cmd: ResearchOpCommand,
) => Promise<{ readonly exitCode: number; readonly stdout: string; readonly stderr: string }>;

const SAFE_ID = z
  .string()
  .trim()
  .min(1)
  .max(180)
  .regex(/^[A-Za-z0-9._:-]+$/u, 'entity id contains unsupported characters');

const SAFE_SLUG = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[A-Za-z0-9._:-]+$/u);

export function buildAuditCommand(input: {
  readonly limit?: number | undefined;
  readonly entityIds?: readonly string[] | undefined;
  readonly waveTag?: string | undefined;
  readonly apply?: boolean | undefined;
}): ResearchOpCommand {
  const args: string[] = [];
  if (input.limit !== undefined) args.push(`--limit=${input.limit}`);
  if (input.entityIds && input.entityIds.length > 0)
    args.push(`--entity-ids=${input.entityIds.join(',')}`);
  if (input.waveTag) args.push(`--wave-tag=${input.waveTag}`);
  return {
    script: 'packages/ops-data/scripts/audit-entity-content.ts',
    args,
    env: input.apply === true ? { DRY_RUN: '0', CONTENT_AUDIT_APPLY: '1' } : { DRY_RUN: '1' },
  };
}

export function buildSweepCommand(input: {
  readonly entityIds?: readonly string[] | undefined;
  readonly lanes?: readonly string[] | undefined;
  readonly limit?: number | undefined;
  readonly apply?: boolean | undefined;
  readonly refetch?: boolean | undefined;
  readonly websearchLeadsPath?: string | undefined;
}): ResearchOpCommand {
  const args: string[] = [];
  if (input.entityIds && input.entityIds.length > 0) {
    args.push(`--entity-ids=${input.entityIds.join(',')}`);
  }
  if (input.lanes && input.lanes.length > 0) {
    args.push(`--lanes=${input.lanes.join(',')}`);
  }
  if (input.limit !== undefined) args.push(`--limit=${input.limit}`);
  if (input.refetch === true) args.push('--refetch');
  if (input.websearchLeadsPath) {
    args.push(
      `--websearch-leads=${assertSafePathArg(input.websearchLeadsPath, 'websearchLeadsPath')}`,
    );
  }
  return {
    script: 'packages/ops-data/scripts/sweep-entity-evidence.ts',
    args,
    env: input.apply === true ? { DRY_RUN: '0', EVIDENCE_SWEEP_APPLY: '1' } : { DRY_RUN: '1' },
  };
}

export function buildEnrichPrepareCommand(input: {
  readonly entityIds: readonly string[];
}): ResearchOpCommand {
  return {
    script: 'packages/ops-data/scripts/session-enrich-prepare.ts',
    args: [`--entity-ids=${input.entityIds.join(',')}`],
    env: {},
  };
}

export function buildEnrichApplyCommand(input: {
  readonly inputPath: string;
  readonly apply?: boolean | undefined;
}): ResearchOpCommand {
  return {
    script: 'packages/ops-data/scripts/session-enrich-apply.ts',
    args: [`--answers-file=${assertSafePathArg(input.inputPath, 'inputPath')}`],
    env: input.apply === true ? { DRY_RUN: '0', ENRICH_ENTITIES_LLM_APPLY: '1' } : { DRY_RUN: '1' },
  };
}

export function buildSelectWaveCommand(input: {
  readonly tiers?: readonly string[] | undefined;
  readonly lanes?: readonly string[] | undefined;
  readonly limit?: number | undefined;
  readonly waveSize?: number | undefined;
  readonly onlyHeld?: boolean | undefined;
  readonly includeGreenbook?: boolean | undefined;
  readonly floorVersion?: string | undefined;
  readonly minScore?: number | undefined;
  readonly maxScore?: number | undefined;
}): ResearchOpCommand {
  const args: string[] = [];
  if (input.tiers && input.tiers.length > 0) args.push(`--tiers=${input.tiers.join(',')}`);
  if (input.lanes && input.lanes.length > 0) args.push(`--lanes=${input.lanes.join(',')}`);
  if (input.limit !== undefined) args.push(`--limit=${input.limit}`);
  if (input.waveSize !== undefined) args.push(`--wave-size=${input.waveSize}`);
  if (input.onlyHeld === true) args.push('--only-held');
  if (input.includeGreenbook === true) args.push('--include-greenbook');
  if (input.floorVersion) args.push(`--floor-version=${input.floorVersion}`);
  if (input.minScore !== undefined) args.push(`--min-score=${input.minScore}`);
  if (input.maxScore !== undefined) args.push(`--max-score=${input.maxScore}`);
  return {
    script: 'packages/ops-data/scripts/select-enrichment-wave.ts',
    args,
    env: {},
  };
}

export function buildApplyLandscapeCommand(input: {
  readonly entityIds?: readonly string[] | undefined;
  readonly allowShrinkIds?: readonly string[] | undefined;
  readonly lanes?: readonly string[] | undefined;
  readonly apply?: boolean | undefined;
}): ResearchOpCommand {
  const args: string[] = [];
  if (input.entityIds && input.entityIds.length > 0) {
    args.push(`--entity-ids=${input.entityIds.join(',')}`);
  }
  if (input.lanes && input.lanes.length > 0) {
    args.push(`--lanes=${input.lanes.join(',')}`);
  }
  if (input.allowShrinkIds && input.allowShrinkIds.length > 0)
    args.push(`--allow-shrink-ids=${input.allowShrinkIds.join(',')}`);
  return {
    script: 'packages/ops-data/scripts/apply-enrichment-to-landscape.ts',
    args,
    env:
      input.apply === true
        ? { DRY_RUN: '0', APPLY_ENRICHMENT_TO_LANDSCAPE_APPLY: '1' }
        : { DRY_RUN: '1' },
  };
}

export function buildExportLiveCommand(input: {
  readonly entityIds: readonly string[];
  readonly outPath: string;
}): ResearchOpCommand {
  return {
    script: 'packages/ops-data/scripts/export-live-records.ts',
    args: [
      `--entity-ids=${input.entityIds.join(',')}`,
      `--out=${assertSafePathArg(input.outPath, 'outPath', { mustBeOutsideRepo: true })}`,
    ],
    env: {},
  };
}

export function buildStagePersonCommand(input: {
  readonly inputPath: string;
  readonly approvedBy: string;
  readonly apply?: boolean | undefined;
}): ResearchOpCommand {
  return {
    script: 'packages/ops-data/scripts/stage-person-file.ts',
    args: [`--file=${assertSafePathArg(input.inputPath, 'inputPath')}`],
    env: {
      PERSON_REVIEW_APPROVED_BY: input.approvedBy,
      ...(input.apply === true ? { DRY_RUN: '0', APPLY: '1' } : { DRY_RUN: '1' }),
    },
  };
}

export function buildFetchPagesCommand(input: {
  readonly leadsPath: string;
  readonly outPath: string;
  readonly basePath?: string | undefined;
}): ResearchOpCommand {
  return {
    script: 'packages/ops-data/scripts/fetch-outside-pages.ts',
    args: [
      `--leads=${assertSafePathArg(input.leadsPath, 'leadsPath')}`,
      `--out=${assertSafePathArg(input.outPath, 'outPath', { mustBeOutsideRepo: true })}`,
      ...(input.basePath ? [`--base=${assertSafePathArg(input.basePath, 'basePath')}`] : []),
    ],
    env: {},
  };
}

export function buildStageBatchCommand(input: {
  readonly entityIds: readonly string[];
  readonly workDir: string;
  readonly drafterActor: string;
  readonly drafterFamily: 'anthropic' | 'openai' | 'google';
  readonly reviewerBackend?: 'auto' | 'codex' | 'agy' | 'claude' | undefined;
  readonly reviewerModel?: string | undefined;
  readonly webCheckBackend?: 'auto' | 'codex' | 'agy' | 'claude' | undefined;
  readonly webCheckModel?: string | undefined;
  readonly webCheckPagesPath?: string | undefined;
  readonly apply?: boolean | undefined;
  readonly correct?: boolean | undefined;
  readonly allowPublish?: boolean | undefined;
  readonly deferCatalogRepublish?: boolean | undefined;
  readonly waveTag?: string | undefined;
  readonly max?: number | undefined;
}): ResearchOpCommand {
  const args = [
    `--ids=${input.entityIds.join(',')}`,
    `--work-dir=${assertSafePathArg(input.workDir, 'workDir', { mustBeOutsideRepo: true })}`,
    `--drafter-actor=${input.drafterActor}`,
    `--drafter-family=${input.drafterFamily}`,
  ];
  if (input.reviewerBackend) args.push(`--reviewer-backend=${input.reviewerBackend}`);
  if (input.reviewerModel) args.push(`--reviewer-model=${input.reviewerModel}`);
  if (input.webCheckBackend) args.push(`--web-check-backend=${input.webCheckBackend}`);
  if (input.webCheckModel) args.push(`--web-check-model=${input.webCheckModel}`);
  if (input.webCheckPagesPath) {
    args.push(
      `--web-check-pages=${assertSafePathArg(input.webCheckPagesPath, 'webCheckPagesPath')}`,
    );
  }
  if (input.max !== undefined) args.push(`--max=${input.max}`);
  if (input.waveTag) args.push(`--wave-tag=${input.waveTag}`);
  if (input.apply === true) args.push('--apply');
  if (input.correct === true) args.push('--correct');
  if (input.allowPublish !== true) args.push('--stage-only');
  if (input.deferCatalogRepublish === true) args.push('--defer-catalog-republish');
  return {
    script: 'packages/ops-data/scripts/research-batch.ts',
    args,
    env: {},
  };
}

export function buildRecordVerificationCommand(input: {
  readonly entityIds: readonly string[];
  readonly truth: 'unchecked' | 'wrong' | 'unresolved' | 'supported';
  readonly depth: 'unchecked' | 'listing_only' | 'hollow' | 'adequate';
  readonly eligibility: 'unchecked' | 'hold' | 'eligible';
  readonly reviewerActor?: string | undefined;
  readonly reviewerFamily?: 'anthropic' | 'openai' | 'google' | undefined;
  readonly holdReason?: string | undefined;
  readonly incrementHoldCycles?: boolean | undefined;
  readonly livingOrActive?: boolean | undefined;
  readonly fromServed?: boolean | undefined;
  readonly apply?: boolean | undefined;
}): ResearchOpCommand {
  const args = [
    `--ids=${input.entityIds.join(',')}`,
    `--truth=${input.truth}`,
    `--depth=${input.depth}`,
    `--eligibility=${input.eligibility}`,
  ];
  if (input.reviewerActor) args.push(`--reviewer-actor=${input.reviewerActor}`);
  if (input.reviewerFamily) args.push(`--reviewer-family=${input.reviewerFamily}`);
  if (input.holdReason) args.push(`--hold-reason=${input.holdReason}`);
  if (input.incrementHoldCycles === true) args.push('--increment-hold-cycles');
  if (input.livingOrActive === true) args.push('--living-or-active');
  if (input.fromServed === true) args.push('--from-served');
  if (input.apply === true) args.push('--apply');
  return {
    script: 'packages/ops-data/scripts/record-verification-state.ts',
    args,
    env: input.apply === true ? { DRY_RUN: '0' } : { DRY_RUN: '1' },
  };
}

const defaultExecutor: ResearchOpExecutor = async (cmd) => {
  try {
    const { stdout, stderr } = await execFileAsync(
      process.execPath,
      ['--conditions', 'development', '--import', 'tsx', cmd.script, ...cmd.args],
      {
        cwd: REPO_ROOT,
        env: { ...process.env, DATABASE_SSL: '1', ...cmd.env },
        maxBuffer: 10 * 1024 * 1024,
        timeout: DEFAULT_EXEC_TIMEOUT_MS,
      },
    );
    return {
      exitCode: 0,
      stdout: redactSensitiveOutput(stdout),
      stderr: redactSensitiveOutput(stderr),
    };
  } catch (error) {
    const err = error as { code?: number; stdout?: string; stderr?: string; message?: string };
    return {
      exitCode: typeof err.code === 'number' ? err.code : 1,
      stdout: redactSensitiveOutput(err.stdout ?? ''),
      stderr: redactSensitiveOutput(err.stderr ?? err.message ?? 'command failed'),
    };
  }
};

function formatToolResponse(result: {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
}) {
  const payload = {
    ok: result.exitCode === 0,
    exitCode: result.exitCode,
    stdout: result.stdout,
    stderr: result.stderr,
  };
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
    structuredContent: payload,
    ...(result.exitCode !== 0 ? { isError: true as const } : {}),
  };
}

export function registerResearchOpsTools(
  server: McpServer,
  executor: ResearchOpExecutor = defaultExecutor,
): void {
  server.registerTool(
    'research_audit',
    {
      title: 'Grade catalog records and update operational tags',
      description:
        'Run audit-entity-content.ts (dry-run by default). Computes tier:*, gap:*, and skip tags.',
      inputSchema: {
        limit: z.number().int().min(1).max(10000).optional(),
        entityIds: z.array(SAFE_ID).max(500).optional(),
        waveTag: SAFE_SLUG.optional(),
        apply: z.boolean().optional(),
      },
    },
    async (input) => formatToolResponse(await executor(buildAuditCommand(input))),
  );

  server.registerTool(
    'research_select_wave',
    {
      title:
        'Select next enrichment batch (up to 500, chunked into waves) using standing verification state',
      description:
        'Run select-enrichment-wave.ts to return up to 500 eligible entity IDs (and pre-chunked waves of 50), skipping verified-good records at the current floor, exhausted rows in cooldown, and holds past max cycles.',
      inputSchema: {
        tiers: z.array(z.enum(['tier:T0-stub', 'tier:T1-thin'])).optional(),
        lanes: z.array(SAFE_SLUG).max(20).optional(),
        limit: z.number().int().min(1).max(500).optional(),
        waveSize: z.number().int().min(1).max(100).optional(),
        onlyHeld: z.boolean().optional(),
        includeGreenbook: z.boolean().optional(),
        floorVersion: SAFE_SLUG.optional(),
        minScore: z.number().min(0).max(100).optional(),
        maxScore: z.number().min(0).max(100).optional(),
      },
    },
    async (input) => formatToolResponse(await executor(buildSelectWaveCommand(input))),
  );

  server.registerTool(
    'research_sweep',
    {
      title: 'Sweep deterministic evidence for entities',
      description:
        'Run sweep-entity-evidence.ts (dry-run by default). Call research_enrich_prepare first to skip rows that already have captured evidence; keep batches <=5 for NRHP PDFs or <=15 for HTML lanes to stay under the 3-minute MCP timeout.',
      inputSchema: {
        entityIds: z.array(SAFE_ID).max(150).optional(),
        lanes: z.array(SAFE_SLUG).max(20).optional(),
        limit: z.number().int().min(1).max(200).optional(),
        apply: z.boolean().optional(),
        refetch: z.boolean().optional(),
        websearchLeadsPath: z.string().min(1).optional(),
      },
    },
    async (input) => formatToolResponse(await executor(buildSweepCommand(input))),
  );

  server.registerTool(
    'research_enrich_prepare',
    {
      title: 'Prepare offline drafting prompts for entities with evidence',
      description: 'Run session-enrich-prepare.ts and return JSONL prompts + responseSchema.',
      inputSchema: {
        entityIds: z.array(SAFE_ID).min(1).max(50),
      },
    },
    async (input) => formatToolResponse(await executor(buildEnrichPrepareCommand(input))),
  );

  server.registerTool(
    'research_enrich_apply',
    {
      title: 'Validate and stage enrichment drafts',
      description: 'Run session-enrich-apply.ts (dry-run by default) against a JSONL draft file.',
      inputSchema: {
        inputPath: z.string().min(1),
        apply: z.boolean().optional(),
      },
    },
    async (input) => formatToolResponse(await executor(buildEnrichApplyCommand(input))),
  );

  server.registerTool(
    'research_apply_landscape',
    {
      title: 'Apply validated enrichment drafts to landscape_candidates',
      description:
        'Run apply-enrichment-to-landscape.ts (dry-run by default) to build single-fact summaryClaims on landscape rows before research_stage_batch.',
      inputSchema: {
        entityIds: z.array(SAFE_ID).max(150).optional(),
        allowShrinkIds: z.array(SAFE_ID).max(20).optional(),
        lanes: z.array(SAFE_SLUG).max(20).optional(),
        apply: z.boolean().optional(),
      },
    },
    async (input) => formatToolResponse(await executor(buildApplyLandscapeCommand(input))),
  );

  server.registerTool(
    'research_export_live',
    {
      title: 'Export live record text and citations',
      description:
        'Run export-live-records.ts (read only). Writes the current live text to a new file outside the repo: the drafting baseline and the before-copy for corrections.',
      inputSchema: { entityIds: z.array(SAFE_ID).min(1).max(100), outPath: z.string().min(1) },
    },
    async (input) => formatToolResponse(await executor(buildExportLiveCommand(input))),
  );

  server.registerTool(
    'research_stage_person',
    {
      title: 'Stage a new deceased person the owner asked for',
      description:
        'Run stage-person-file.ts (dry-run by default) on a JSON array of person records with quoted evidence. Stages only; research_stage_batch still reviews and publishes.',
      inputSchema: {
        inputPath: z.string().min(1),
        approvedBy: z.string().trim().min(3).max(160),
        apply: z.boolean().optional(),
      },
    },
    async (input) => formatToolResponse(await executor(buildStagePersonCommand(input))),
  );

  server.registerTool(
    'research_fetch_pages',
    {
      title: 'Fetch outside pages for a web check',
      description:
        'Run fetch-outside-pages.ts on a {entityId: [url]} file. The output is webCheckPagesPath for research_stage_batch, needed when the web checker (agy) cannot open pages.',
      inputSchema: {
        leadsPath: z.string().min(1),
        outPath: z.string().min(1),
        basePath: z.string().min(1).optional(),
      },
    },
    async (input) => formatToolResponse(await executor(buildFetchPagesCommand(input))),
  );

  server.registerTool(
    'research_stage_batch',
    {
      title: 'Capture, cross-vendor review, and stage or auto-promote a batch',
      description:
        'Run research-batch.ts with pluggable cross-vendor reviewer (auto/codex/agy/claude). Forces --stage-only unless allowPublish=true; pass deferCatalogRepublish=true inside a 500-record batch to rebuild CDN once at session end.',
      inputSchema: {
        entityIds: z.array(SAFE_ID).min(1).max(50),
        workDir: z.string().min(1),
        drafterActor: SAFE_SLUG,
        drafterFamily: z.enum(['anthropic', 'openai', 'google']),
        reviewerBackend: z.enum(['auto', 'codex', 'agy', 'claude']).optional(),
        reviewerModel: SAFE_SLUG.optional(),
        webCheckBackend: z.enum(['auto', 'codex', 'agy', 'claude']).optional(),
        webCheckModel: SAFE_SLUG.optional(),
        webCheckPagesPath: z.string().min(1).optional(),
        apply: z.boolean().optional(),
        correct: z.boolean().optional(),
        allowPublish: z.boolean().optional(),
        deferCatalogRepublish: z.boolean().optional(),
        waveTag: SAFE_SLUG.optional(),
        max: z.number().int().min(1).max(50).optional(),
      },
    },
    async (input) => formatToolResponse(await executor(buildStageBatchCommand(input))),
  );

  server.registerTool(
    'research_record_verification',
    {
      title: 'Record standing verification or hold state for entities',
      description:
        'Run record-verification-state.ts (dry-run by default) to stamp verified-good records or durable secondary-review holds in research.entity_verification_state.',
      inputSchema: {
        entityIds: z.array(SAFE_ID).min(1).max(500),
        truth: z.enum(['unchecked', 'wrong', 'unresolved', 'supported']),
        depth: z.enum(['unchecked', 'listing_only', 'hollow', 'adequate']),
        eligibility: z.enum(['unchecked', 'hold', 'eligible']),
        reviewerActor: SAFE_SLUG.optional(),
        reviewerFamily: z.enum(['anthropic', 'openai', 'google']).optional(),
        holdReason: z
          .string()
          .min(1)
          .max(500)
          .describe(
            'Required for a hold. Starts with "kept_live: ", "retry: " or "human:<privacy|identity|wrongdoing|unresolved-contradiction>: ".',
          )
          .optional(),
        incrementHoldCycles: z.boolean().optional(),
        livingOrActive: z.boolean().optional(),
        fromServed: z.boolean().optional(),
        apply: z.boolean().optional(),
      },
    },
    async (input) => formatToolResponse(await executor(buildRecordVerificationCommand(input))),
  );
}
