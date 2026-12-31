import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildApplyLandscapeCommand,
  buildAuditCommand,
  buildEnrichApplyCommand,
  buildExportLiveCommand,
  buildRecordVerificationCommand,
  buildSelectWaveCommand,
  buildStageBatchCommand,
  buildSweepCommand,
  redactSensitiveOutput,
} from './research-ops.js';
import { assertNoForbiddenCausalRequest } from './causal-guard.js';

test('redactSensitiveOutput scrubs postgres URLs, Supabase secret keys, JWTs, and Bearer tokens', () => {
  const raw =
    'connect failed postgresql://blackstory_admin.abc:s3cr3t@db.example.com:5432/postgres ' +
    'key=sb_secret_abc123.xyz jwt=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig123 Authorization: Bearer tok_999';
  const scrubbed = redactSensitiveOutput(raw);
  assert.doesNotMatch(scrubbed, /s3cr3t|sb_secret_abc123|eyJhbGci|tok_999/u);
  assert.match(scrubbed, /postgresql:\/\/\[REDACTED\]/u);
  assert.match(scrubbed, /sb_secret_\[REDACTED\]/u);
  assert.match(scrubbed, /\[REDACTED_JWT\]/u);
  assert.match(scrubbed, /Bearer \[REDACTED\]/u);
});

test('buildStageBatchCommand enforces --stage-only by default and only omits it with allowPublish:true', () => {
  const staged = buildStageBatchCommand({
    entityIds: ['id-1', 'id-2'],
    workDir: '/tmp/work',
    drafterActor: 'claude-session',
    drafterFamily: 'anthropic',
    apply: true,
    correct: true,
  });
  assert.ok(staged.args.includes('--stage-only'));
  assert.ok(staged.args.includes('--apply'));
  assert.ok(staged.args.includes('--correct'));

  const publishable = buildStageBatchCommand({
    entityIds: ['id-1'],
    workDir: '/tmp/work',
    drafterActor: 'claude-session',
    drafterFamily: 'anthropic',
    apply: true,
    allowPublish: true,
  });
  assert.equal(publishable.args.includes('--stage-only'), false);
});

test('buildAuditCommand and buildSweepCommand default to DRY_RUN=1', () => {
  assert.equal(buildAuditCommand({}).env.DRY_RUN, '1');
  assert.equal(buildAuditCommand({ apply: true }).env.CONTENT_AUDIT_APPLY, '1');
  assert.equal(buildSweepCommand({ entityIds: ['a'] }).env.DRY_RUN, '1');
  assert.equal(buildSweepCommand({ entityIds: ['a'], apply: true }).env.EVIDENCE_SWEEP_APPLY, '1');
});

test('buildEnrichApplyCommand, buildApplyLandscapeCommand, and buildSelectWaveCommand wire exact flags', () => {
  const enrichDry = buildEnrichApplyCommand({ inputPath: '/tmp/d.jsonl' });
  assert.deepEqual(enrichDry.args, ['--answers-file=/tmp/d.jsonl']);
  assert.equal(enrichDry.env.DRY_RUN, '1');

  const enrichApply = buildEnrichApplyCommand({ inputPath: '/tmp/d.jsonl', apply: true });
  assert.equal(enrichApply.env.ENRICH_ENTITIES_LLM_APPLY, '1');

  const landscapeApply = buildApplyLandscapeCommand({ entityIds: ['id-1', 'id-2'], apply: true });
  assert.deepEqual(landscapeApply.args, ['--entity-ids=id-1,id-2']);
  assert.equal(landscapeApply.env.APPLY_ENRICHMENT_TO_LANDSCAPE_APPLY, '1');

  const wave = buildSelectWaveCommand({
    tiers: ['tier:T0-stub'],
    lanes: ['dc-sites'],
    limit: 500,
    waveSize: 50,
    onlyHeld: true,
  });
  assert.deepEqual(wave.args, [
    '--tiers=tier:T0-stub',
    '--lanes=dc-sites',
    '--limit=500',
    '--wave-size=50',
    '--only-held',
  ]);

  const batch = buildStageBatchCommand({
    entityIds: ['id-1'],
    workDir: '/tmp/work',
    drafterActor: 'claude-sonnet-wave',
    drafterFamily: 'anthropic',
    reviewerBackend: 'agy',
    reviewerModel: 'gemini-4-neon-medium',
    apply: true,
    allowPublish: true,
    deferCatalogRepublish: true,
  });
  assert.ok(batch.args.includes('--reviewer-backend=agy'));
  assert.ok(batch.args.includes('--reviewer-model=gemini-4-neon-medium'));
  assert.ok(batch.args.includes('--defer-catalog-republish'));
  assert.equal(batch.args.includes('--stage-only'), false);

  const verify = buildRecordVerificationCommand({
    entityIds: ['id-1', 'id-2'],
    truth: 'unresolved',
    depth: 'hollow',
    eligibility: 'hold',
    holdReason: 'retry: contested date',
    incrementHoldCycles: true,
    apply: true,
  });
  assert.ok(verify.args.includes('--ids=id-1,id-2'));
  assert.ok(verify.args.includes('--increment-hold-cycles'));
  assert.ok(verify.args.includes('--apply'));
  assert.equal(verify.env.DRY_RUN, '0');
});

test('redactSensitiveOutput scrubs API keys, GitHub tokens, Basic/LOW auth, and query secrets', () => {
  const raw =
    'sbp_abc12345 ghp_XYZ98765 sk-1234567890abcdef1234 BSA123456789012345678 ' +
    'AIzaSyDummyKey123456789012345 x-api-key: hdrsec999 {"x-api-key":"jsonsec888","apikey":"jkey777"} ' +
    'redis://u:rpwd@host:6379 amqps://u:aqpwd@host/ https://u:httpPass9@example.org/p ' +
    'Authorization: Basic dXNlcjpwYXNz Authorization: Bearer tok+abc/def=123 ' +
    'Authorization: LOW acc123:sec456 basic validation failed ' +
    'entity fisk-university-nashville task-2026-04-01-abc123 below tier:T0-stub hollow record:123 ' +
    'https://example.org/api?api_key=mysecret&token=tok42&ok=1';
  const scrubbed = redactSensitiveOutput(raw);
  assert.doesNotMatch(
    scrubbed,
    /sbp_abc12345|ghp_XYZ98765|sk-1234567890|BSA123456|AIzaSyDummyKey|hdrsec999|jsonsec888|jkey777|rpwd|aqpwd|httpPass9|dXNlcjpwYXNz|tok\+abc\/def=123|acc123:sec456|mysecret|tok42/u,
  );
  assert.match(scrubbed, /basic validation failed/u);
  assert.match(scrubbed, /fisk-university-nashville/u);
  assert.match(scrubbed, /task-2026-04-01-abc123/u);
  assert.match(scrubbed, /below tier:T0-stub/u);
  assert.match(scrubbed, /hollow record:123/u);
  assert.match(scrubbed, /ok=1/u);
});

test('path guards reject control characters, symlinks into repo, and keep outputs outside repo', async () => {
  const { mkdtempSync, rmSync, symlinkSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  assert.throws(
    () => buildEnrichApplyCommand({ inputPath: '/tmp/bad\u0000.jsonl' }),
    /control characters/,
  );
  assert.throws(
    () => buildExportLiveCommand({ entityIds: ['ent-1'], outPath: `${process.cwd()}/inside.json` }),
    /outside the repository root/,
  );
  const dir = mkdtempSync(join(tmpdir(), 'mcp-symlink-'));
  try {
    const link = join(dir, 'repo-link');
    symlinkSync(process.cwd(), link);
    assert.throws(
      () => buildExportLiveCommand({ entityIds: ['ent-1'], outPath: join(link, 'escape.json') }),
      /outside the repository root/,
    );
    const dangling = join(dir, 'dangling-inside');
    symlinkSync(join(process.cwd(), 'nonexistent-target-12345.json'), dangling);
    assert.throws(
      () => buildExportLiveCommand({ entityIds: ['ent-1'], outPath: dangling }),
      /outside the repository root/,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const cmd = buildExportLiveCommand({ entityIds: ['ent-1'], outPath: '/tmp/outside-export.json' });
  assert.deepEqual(cmd.args, ['--entity-ids=ent-1', '--out=/tmp/outside-export.json']);
});

test('assertNoForbiddenCausalRequest inspects nested objects and fails closed past max depth', () => {
  assert.throws(
    () =>
      assertNoForbiddenCausalRequest({
        filters: [{ note: 'estimate the causal impact of zoning' }],
      }),
    (error: unknown) => {
      assert.match(error instanceof Error ? error.message : '', /causal/i);
      assert.equal(JSON.stringify(error).includes('estimate the causal impact of zoning'), false);
      return true;
    },
  );
  let deep: Record<string, unknown> = { ok: true };
  for (let i = 0; i < 12; i++) deep = { nested: deep };
  assert.throws(() => assertNoForbiddenCausalRequest(deep), /causal/i);
});
