/**
 * Pluggable cross-vendor reviewer runner supporting OpenAI (`codex`), Google (`agy`), and
 * Anthropic (`claude`). Keeps claim review, public-text review, and web fact-checking working
 * whenever any single vendor (such as Sol/GPT) is unavailable, while still enforcing strict
 * cross-vendor independence (`providerOf(drafter) !== providerOf(reviewer)`).
 *
 * Every backend runs read-only in an isolated scratch directory outside the repo with stdin closed
 * after the prompt and structured JSON Schema output written to `outputPath`.
 */
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { runCodexExec } from './codex-exec.ts';
import { providerOf } from './public-text-review.ts';

export type ReviewerBackend = 'codex' | 'agy' | 'claude';
export type ReviewerProvider = 'openai' | 'google' | 'anthropic';

export type ResolvedReviewer = {
  readonly backend: ReviewerBackend;
  readonly model: string;
  readonly family: ReviewerProvider;
  readonly actorId: string;
  /** True when the backend can directly browse and open live web pages in print mode. */
  readonly supportsNativeWebSearch: boolean;
};

export const DEFAULT_BACKEND_MODELS: Record<ReviewerBackend, string> = {
  codex: 'gpt-6.1-sol',
  agy: 'gemini-4-neon-medium',
  claude: 'claude-sonnet-5-5',
};

export const BACKEND_PROVIDER: Record<ReviewerBackend, ReviewerProvider> = {
  codex: 'openai',
  agy: 'google',
  claude: 'anthropic',
};

const BACKEND_BINARY: Record<ReviewerBackend, string> = {
  codex: 'codex',
  agy: 'agy',
  claude: 'claude',
};

export function backendForProvider(provider: ReviewerProvider): ReviewerBackend {
  if (provider === 'openai') return 'codex';
  if (provider === 'google') return 'agy';
  return 'claude';
}

export function reviewerActorIdFor(
  backend: ReviewerBackend,
  model: string,
  purpose: 'review' | 'web-check' = 'review',
): string {
  const prefix = purpose === 'web-check' ? `${backend}-web-check` : `${backend}-review`;
  return `${prefix}:${model}`;
}

/** Check whether a CLI binary exists on PATH (pure process check, no network or secrets). */
export function isBackendInstalled(backend: ReviewerBackend): boolean {
  const res = spawnSync('which', [BACKEND_BINARY[backend]], {
    stdio: 'ignore',
    timeout: 3_000,
  });
  return res.status === 0;
}

/**
 * Resolve a cross-vendor reviewer for a given drafter model family.
 *
 * - Explicit backend (`codex` | `agy` | `claude`): validates cross-vendor independence and uses it.
 * - `auto`: tries candidate backends in preference order (default `codex`, `agy`, `claude`, or
 *   `REVIEWER_BACKEND_ORDER` comma-separated env var), skips the drafter's own provider and any
 *   backend listed in `excludeBackends` (or `REVIEWER_UNAVAILABLE_BACKENDS`), and selects the first
 *   installed backend.
 */
export function resolveCrossVendorReviewer(input: {
  readonly drafterFamily: string;
  readonly requestedBackend?: string | undefined;
  readonly requestedModel?: string | undefined;
  readonly profileDefault?: {
    readonly model: string;
    readonly family: string;
    readonly actorId?: string;
  };
  readonly excludeBackends?: readonly ReviewerBackend[];
  readonly isInstalled?: (backend: ReviewerBackend) => boolean;
}): ResolvedReviewer {
  const drafterProvider = providerOf(input.drafterFamily);
  if (drafterProvider === null) {
    throw new Error(
      `Unknown drafter model family "${input.drafterFamily}"; expected anthropic, openai, or google`,
    );
  }

  const requested = (input.requestedBackend ?? 'auto').trim().toLowerCase();
  const excluded = new Set<ReviewerBackend>([
    ...(input.excludeBackends ?? []),
    ...(process.env.REVIEWER_UNAVAILABLE_BACKENDS ?? '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s): s is ReviewerBackend => s === 'codex' || s === 'agy' || s === 'claude'),
  ]);
  const checkInstalled = input.isInstalled ?? isBackendInstalled;

  if (requested !== 'auto' && requested !== '') {
    if (requested !== 'codex' && requested !== 'agy' && requested !== 'claude') {
      throw new Error(
        `Unsupported --reviewer-backend="${requested}"; expected auto, codex, agy, or claude`,
      );
    }
    const provider = BACKEND_PROVIDER[requested];
    if (provider === drafterProvider) {
      throw new Error(
        `Reviewer backend "${requested}" (${provider}) matches drafter provider (${drafterProvider}); cross-vendor review required`,
      );
    }
    const model =
      input.requestedModel?.trim() ||
      (input.profileDefault && providerOf(input.profileDefault.family) === provider
        ? input.profileDefault.model
        : DEFAULT_BACKEND_MODELS[requested]);
    return {
      backend: requested,
      model,
      family: provider,
      actorId: reviewerActorIdFor(requested, model),
      supportsNativeWebSearch: requested === 'codex' || requested === 'claude',
    };
  }

  const envOrder = (process.env.REVIEWER_BACKEND_ORDER ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is ReviewerBackend => s === 'codex' || s === 'agy' || s === 'claude');
  const preferredOrder: ReviewerBackend[] =
    envOrder.length > 0 ? envOrder : ['codex', 'agy', 'claude'];

  for (const backend of preferredOrder) {
    if (excluded.has(backend)) continue;
    const provider = BACKEND_PROVIDER[backend];
    if (provider === drafterProvider) continue;
    if (!checkInstalled(backend)) continue;
    const model =
      input.requestedModel?.trim() ||
      (input.profileDefault && providerOf(input.profileDefault.family) === provider
        ? input.profileDefault.model
        : DEFAULT_BACKEND_MODELS[backend]);
    return {
      backend,
      model,
      family: provider,
      actorId: reviewerActorIdFor(backend, model),
      supportsNativeWebSearch: backend === 'codex' || backend === 'claude',
    };
  }

  throw new Error(
    `No available cross-vendor reviewer backend for drafter provider "${drafterProvider}" ` +
      `(excluded: ${[...excluded].join(', ') || 'none'}). Install or enable another vendor CLI ` +
      `(codex, agy, or claude) or clear REVIEWER_UNAVAILABLE_BACKENDS.`,
  );
}

export type ReviewerExecInput = {
  readonly backend: ReviewerBackend;
  readonly model: string;
  readonly workDir: string;
  readonly schemaPath: string;
  readonly outputPath: string;
  readonly prompt: string;
  readonly timeoutMs: number;
  /** Enable live web search & page fetch on backends that support it (codex, claude). */
  readonly webSearch?: boolean;
};

export type ReviewerExecResult = {
  readonly status: number | null;
  readonly stderr: string;
};

/** Extract the first balanced JSON object or structured payload from CLI stdout. */
export function extractStructuredJson(rawStdout: string, backend: 'agy' | 'claude'): string | null {
  const trimmed = rawStdout.trim();
  if (trimmed.length === 0) return null;
  let envelope: Record<string, unknown>;
  try {
    envelope = JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    // Some CLIs print status lines before the JSON envelope; try the last JSON object line.
    const lines = trimmed
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.startsWith('{') && line.endsWith('}'));
    if (lines.length === 0) return null;
    try {
      envelope = JSON.parse(lines[lines.length - 1]!) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  if (backend === 'agy') {
    if (envelope.status !== 'SUCCESS' || envelope.denied_actions != null) {
      return null;
    }
    const response = typeof envelope.response === 'string' ? envelope.response.trim() : '';
    const start = response.indexOf('{');
    const end = response.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    const slice = response.slice(start, end + 1);
    JSON.parse(slice);
    return slice;
  }

  // Claude Code `--output-format json --json-schema` puts parsed JSON in `structured_output`
  // or raw text in `result`.
  if (envelope.is_error === true) return null;
  if (envelope.structured_output !== undefined && envelope.structured_output !== null) {
    return JSON.stringify(envelope.structured_output);
  }
  const result = typeof envelope.result === 'string' ? envelope.result.trim() : '';
  const start = result.indexOf('{');
  const end = result.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  const slice = result.slice(start, end + 1);
  JSON.parse(slice);
  return slice;
}

function runSpawnCapture(
  binary: string,
  args: readonly string[],
  input: { readonly cwd: string; readonly prompt: string; readonly timeoutMs: number },
): Promise<{ readonly status: number | null; readonly stdout: string; readonly stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(binary, [...args], {
      cwd: input.cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr = (stderr + chunk.toString('utf8')).slice(-4000);
    });
    const timer = setTimeout(() => child.kill('SIGTERM'), input.timeoutMs);
    child.on('error', (error) => {
      clearTimeout(timer);
      resolve({ status: null, stdout, stderr: `${stderr}\n${String(error)}` });
    });
    child.on('close', (status) => {
      clearTimeout(timer);
      resolve({ status, stdout, stderr });
    });
    child.stdin.end(input.prompt);
  });
}

export async function runReviewerExec(input: ReviewerExecInput): Promise<ReviewerExecResult> {
  rmSync(input.outputPath, { force: true });

  if (input.backend === 'codex') {
    return runCodexExec({
      model: input.model,
      workDir: input.workDir,
      schemaPath: input.schemaPath,
      outputPath: input.outputPath,
      prompt: input.prompt,
      timeoutMs: input.timeoutMs,
      ...(input.webSearch ? { config: ['web_search=live'], ignoreUserConfig: true } : {}),
    });
  }

  if (input.backend === 'agy') {
    const timeoutSeconds = Math.max(60, Math.ceil(input.timeoutMs / 1000));
    const args = [
      '--mode',
      'plan',
      '--model',
      input.model,
      '--output-format',
      'json',
      '--disable-slash-commands',
      '--json-schema',
      input.schemaPath,
      '--print-timeout',
      `${timeoutSeconds}s`,
    ];
    const res = await runSpawnCapture('agy', args, {
      cwd: input.workDir,
      prompt: input.prompt,
      timeoutMs: input.timeoutMs + 30_000,
    });
    if (res.status !== 0) {
      return { status: res.status, stderr: res.stderr };
    }
    try {
      const json = extractStructuredJson(res.stdout, 'agy');
      if (json === null) {
        return {
          status: 1,
          stderr: `agy returned unusable or denied structured output: ${res.stdout.slice(-400)}`,
        };
      }
      writeFileSync(input.outputPath, json);
      return { status: 0, stderr: res.stderr };
    } catch (error) {
      return { status: 1, stderr: `agy JSON parse error: ${String(error)}` };
    }
  }

  // Claude Code backend (`claude -p`), strictly read-only, no session persistence, no repo MCPs.
  const schemaText = readFileSync(input.schemaPath, 'utf8');
  const args = [
    '-p',
    '--model',
    input.model,
    '--output-format',
    'json',
    '--no-session-persistence',
    '--permission-mode',
    'plan',
    '--strict-mcp-config',
    '--mcp-config',
    '{"mcpServers":{}}',
    '--json-schema',
    schemaText,
    ...(input.webSearch ? ['--allowedTools', 'WebSearch,WebFetch'] : ['--restricted']),
  ];
  const res = await runSpawnCapture('claude', args, {
    cwd: input.workDir,
    prompt: input.prompt,
    timeoutMs: input.timeoutMs,
  });
  if (res.status !== 0) {
    return { status: res.status, stderr: res.stderr };
  }
  try {
    const json = extractStructuredJson(res.stdout, 'claude');
    if (json === null) {
      return {
        status: 1,
        stderr: `claude returned unusable structured output: ${res.stdout.slice(-400)}`,
      };
    }
    writeFileSync(input.outputPath, json);
    return { status: 0, stderr: res.stderr };
  } catch (error) {
    return { status: 1, stderr: `claude JSON parse error: ${String(error)}` };
  }
}
