/**
 * Typed MCP tools for BlackStory research grading, sweeping, drafting, and bulk staging.
 *
 * Credentials (`DATABASE_URL`, `SUPABASE_SECRET_KEY`) live only in the MCP server's own process
 * environment (injected by the host via `scripts/start-operator-mcp-op.sh`). Agents invoke
 * typed verbs and never see secrets, `.env` files, or arbitrary shell execution.
 */
import { execFile } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

const execFileAsync = promisify(execFile);
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');

/** Redacts connection strings, Supabase secret keys, JWTs, and Bearer tokens before returning output. */
export function redactSensitiveOutput(text: string): string {
  return text
    .replace(/postgres(?:ql)?:\/\/[^\s"']+/giu, 'postgresql://[REDACTED]')
    .replace(/sb_secret_[A-Za-z0-9._-]+/gu, 'sb_secret_[REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/gu, '[REDACTED_JWT]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/giu, 'Bearer [REDACTED]');
}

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
  readonly apply?: boolean | undefined;
}): ResearchOpCommand {
  const args: string[] = [];
  if (input.limit !== undefined) args.push(`--limit=${input.limit}`);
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
  if (input.websearchLeadsPath) args.push(`--websearch-leads=${input.websearchLeadsPath}`);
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
    args: [`--answers-file=${input.inputPath}`],
    env: input.apply === true ? { DRY_RUN: '0', ENRICH_ENTITIES_LLM_APPLY: '1' } : { DRY_RUN: '1' },
  };
}

export function buildSelectWaveCommand(input: {
  readonly tiers?: readonly string[] | undefined;
  readonly lanes?: readonly string[] | undefined;
  readonly limit?: number | undefined;
}): ResearchOpCommand {
  const args: string[] = [];
  if (input.tiers && input.tiers.length > 0) args.push(`--tiers=${input.tiers.join(',')}`);
  if (input.lanes && input.lanes.length > 0) args.push(`--lanes=${input.lanes.join(',')}`);
  if (input.limit !== undefined) args.push(`--limit=${input.limit}`);
  return {
    script: 'packages/ops-data/scripts/select-enrichment-wave.ts',
    args,
    env: {},
  };
}

export function buildApplyLandscapeCommand(input: {
  readonly entityIds?: readonly string[] | undefined;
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
  return {
    script: 'packages/ops-data/scripts/apply-enrichment-to-landscape.ts',
    args,
    env:
      input.apply === true
        ? { DRY_RUN: '0', APPLY_ENRICHMENT_TO_LANDSCAPE_APPLY: '1' }
        : { DRY_RUN: '1' },
  };
}

export function buildStageBatchCommand(input: {
  readonly entityIds: readonly string[];
  readonly workDir: string;
  readonly drafterActor: string;
  readonly drafterFamily: 'anthropic' | 'openai' | 'google';
  readonly apply?: boolean | undefined;
  readonly correct?: boolean | undefined;
  readonly allowPublish?: boolean | undefined;
  readonly max?: number | undefined;
}): ResearchOpCommand {
  const args = [
    `--ids=${input.entityIds.join(',')}`,
    `--work-dir=${input.workDir}`,
    `--drafter-actor=${input.drafterActor}`,
    `--drafter-family=${input.drafterFamily}`,
  ];
  if (input.max !== undefined) args.push(`--max=${input.max}`);
  if (input.apply === true) args.push('--apply');
  if (input.correct === true) args.push('--correct');
  if (input.allowPublish !== true) args.push('--stage-only');
  return {
    script: 'packages/ops-data/scripts/research-batch.ts',
    args,
    env: {},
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
        apply: z.boolean().optional(),
      },
    },
    async (input) => formatToolResponse(await executor(buildAuditCommand(input))),
  );

  server.registerTool(
    'research_select_wave',
    {
      title: 'Select next enrichment wave using operational tags and skip rules',
      description:
        'Run select-enrichment-wave.ts to return the next N eligible entity IDs (automatically skips state:skip-stable, holds, escalations, and exhausted rows in cooldown).',
      inputSchema: {
        tiers: z.array(z.enum(['tier:T0-stub', 'tier:T1-thin'])).optional(),
        lanes: z.array(SAFE_SLUG).max(20).optional(),
        limit: z.number().int().min(1).max(200).optional(),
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
        lanes: z.array(SAFE_SLUG).max(20).optional(),
        apply: z.boolean().optional(),
      },
    },
    async (input) => formatToolResponse(await executor(buildApplyLandscapeCommand(input))),
  );

  server.registerTool(
    'research_stage_batch',
    {
      title: 'Capture, review (Sol), and stage a batch for cutover',
      description:
        'Run research-batch.ts. Forces --stage-only by default (no live publish or CDN republish) unless allowPublish=true.',
      inputSchema: {
        entityIds: z.array(SAFE_ID).min(1).max(50),
        workDir: z.string().min(1),
        drafterActor: SAFE_SLUG,
        drafterFamily: z.enum(['anthropic', 'openai', 'google']),
        apply: z.boolean().optional(),
        correct: z.boolean().optional(),
        allowPublish: z.boolean().optional(),
        max: z.number().int().min(1).max(50).optional(),
      },
    },
    async (input) => formatToolResponse(await executor(buildStageBatchCommand(input))),
  );
}
