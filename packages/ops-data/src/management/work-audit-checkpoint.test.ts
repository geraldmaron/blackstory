import assert from 'node:assert/strict';
import { test } from 'node:test';

import { inspectLeasedWorkAudit, type WorkAuditCheckpoint } from './work-audit-checkpoint.js';

const checkpoint: WorkAuditCheckpoint = {
  workId: 'synthetic-work',
  ownerId: 'synthetic-owner',
  leaseToken: 'synthetic-lease',
  workVersion: 2,
  current: {
    scopeId: 'synthetic-catalog',
    targetId: 'synthetic-target',
    checkId: 'identity',
    checkVersion: '1',
    policyVersion: '1',
    policyTier: 'standard',
    inputDigest: 'a'.repeat(64),
    evidenceDigest: 'b'.repeat(64),
  },
  maxAgeMs: 5000,
};

test('pins the owner, revision, and lease before consulting a server-owned audit generation', async () => {
  const invocations: Array<{ sql: string; args: Array<string | number> }> = [];
  const rows = [
    [{ id: checkpoint.workId }],
    [{ generation: '3', nowMs: '4000', reopenedAtMs: null, leaseCurrent: true }],
    [
      {
        ...checkpoint.current,
        generation: '3',
        checkedAtMs: '2000',
        expiresAtMs: '6000',
        outcome: 'passed',
      },
    ],
  ];
  const db = {
    async query(sql: string, args: Array<string | number>) {
      invocations.push({ sql, args });
      return { rows: rows.shift() ?? [] };
    },
  };
  assert.deepEqual(await inspectLeasedWorkAudit(db, checkpoint), {
    reusable: true,
    reason: 'eligible',
  });
  assert.match(invocations[0]!.sql, /FOR SHARE/u);
  assert.deepEqual(invocations[0]!.args, [
    checkpoint.workId,
    checkpoint.ownerId,
    checkpoint.workVersion,
    checkpoint.leaseToken,
  ]);
  assert.deepEqual(invocations[1]!.args, [
    checkpoint.workId,
    checkpoint.workVersion,
    checkpoint.current.scopeId,
    checkpoint.current.targetId,
    checkpoint.current.checkId,
  ]);
  assert.equal(invocations[2]!.args[3], '3');
});

test('does not query receipts for stale Work or missing, invalid, or expired pointers', async () => {
  async function run(
    workRows: unknown[],
    headRows: unknown[],
    expectedReason: string,
    expectedQueries: number,
  ) {
    let calls = 0;
    const db = {
      async query() {
        calls += 1;
        if (calls > 2) assert.fail('receipt query after a denied checkpoint');
        return { rows: calls === 1 ? workRows : headRows };
      },
    };
    const result = await inspectLeasedWorkAudit(db, checkpoint);
    assert.deepEqual(result, { reusable: false, reason: expectedReason });
    assert.equal(calls, expectedQueries);
  }
  await run([], [], 'work_not_current', 1);
  await run([{}], [], 'no_receipt', 2);
  await run(
    [{}],
    [{ generation: '1', nowMs: '4000', reopenedAtMs: null, leaseCurrent: false }],
    'work_not_current',
    2,
  );
  await run([{}], [{ generation: '5\n' }], 'checkpoint_unavailable', 2);
  await run(
    [{}],
    [{ generation: '5', nowMs: '4000', reopenedAtMs: undefined, leaseCurrent: true }],
    'checkpoint_unavailable',
    2,
  );
});

test('fails closed if a lookup fails rather than bypassing the Work gate', async () => {
  assert.deepEqual(
    await inspectLeasedWorkAudit(
      {
        async query() {
          throw new Error('storage unavailable');
        },
      },
      checkpoint,
    ),
    { reusable: false, reason: 'checkpoint_unavailable' },
  );
});
