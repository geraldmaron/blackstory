import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildApplyLandscapeCommand,
  buildAuditCommand,
  buildEnrichApplyCommand,
  buildRecordVerificationCommand,
  buildSelectWaveCommand,
  buildStageBatchCommand,
  buildSweepCommand,
  redactSensitiveOutput,
} from './research-ops.js';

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
