import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readWorkAuditReceipt } from './audit-ledger.js';

const current = {
  scopeId: 'blackstory:test',
  targetId: 'canonical:entity-1',
  checkId: 'rights',
  checkVersion: '1',
  policyVersion: '2',
  policyTier: 'standard',
  inputDigest: 'a'.repeat(64),
  evidenceDigest: 'b'.repeat(64),
};
const input = { generation: '42', current, nowMs: 200, maxAgeMs: 150, reopenedAtMs: null };
const row = {
  ...current,
  generation: input.generation,
  outcome: 'passed',
  checkedAtMs: '100',
  expiresAtMs: '300',
};

function stub(read: () => readonly unknown[]) {
  const queries: { sql: string; params: [string, string, string, string] }[] = [];
  return {
    queries,
    db: {
      async query(sql: string, params: [string, string, string, string]) {
        queries.push({ sql, params });
        return { rows: read() };
      },
    },
  };
}

test('reads only the exact current generation in one parameterized query', async () => {
  // Accepted exactly as text: converting this to a JavaScript number loses precision.
  const generation = '9223372036854775807';
  const { db, queries } = stub(() => [{ ...row, generation }]);
  assert.deepEqual(await readWorkAuditReceipt(db, { ...input, generation }), {
    reusable: true,
    reason: 'eligible',
  });
  assert.equal(queries.length, 1);
  const query = queries[0]!;
  assert.match(query.sql, /\bresearch\.management_audit_receipts\b/i);
  assert.match(query.sql, /\b(?:\w+\.)?scope_id\s*=\s*\$1\b/i);
  assert.match(query.sql, /\b(?:\w+\.)?target_id\s*=\s*\$2\b/i);
  assert.match(query.sql, /\b(?:\w+\.)?check_id\s*=\s*\$3\b/i);
  assert.match(query.sql, /\b(?:\w+\.)?generation\s*=\s*\$4\b/i);
  assert.deepEqual(query.params, [current.scopeId, current.targetId, current.checkId, generation]);
  assert.ok(!query.sql.includes(current.scopeId));
  assert.ok(!query.sql.includes(generation));
});

test('does not retry or fall back if the current receipt is missing or unavailable', async () => {
  const missing = stub(() => []);
  assert.deepEqual(await readWorkAuditReceipt(missing.db, input), {
    reusable: false,
    reason: 'no_receipt',
  });
  assert.equal(missing.queries.length, 1);

  const unavailable = stub(() => {
    throw new Error('ledger unavailable');
  });
  assert.equal((await readWorkAuditReceipt(unavailable.db, input)).reusable, false);
  assert.equal(unavailable.queries.length, 1);
});

test('rejects ambiguous, stale, incorrectly bound, and malformed rows', async () => {
  const cases: readonly (readonly unknown[])[] = [
    [row, row],
    [{ ...row, generation: '41' }],
    [{ ...row, generation: 42 }],
    [{ ...row, scopeId: 'blackstory:other' }],
    [{ ...row, evidenceDigest: 'c'.repeat(64) }],
    [{ ...row, checkedAtMs: '1e2' }],
    [{ ...row, expiresAtMs: '9007199254740992' }],
    [null],
  ];
  for (const rows of cases) {
    const { db, queries } = stub(() => rows);
    assert.equal((await readWorkAuditReceipt(db, input)).reusable, false);
    assert.equal(queries.length, 1);
  }
});

test('a newer failure or authoritative reopen invalidates reuse', async () => {
  const fail = stub(() => [{ ...row, outcome: 'failed' }]);
  assert.deepEqual(await readWorkAuditReceipt(fail.db, input), {
    reusable: false,
    reason: 'not_passed',
  });
  assert.equal(fail.queries.length, 1);

  const reopened = stub(() => [row]);
  assert.deepEqual(await readWorkAuditReceipt(reopened.db, { ...input, reopenedAtMs: 101 }), {
    reusable: false,
    reason: 'reopened',
  });
});

test('rejects malformed or out-of-range generations without touching the database', async () => {
  const { db, queries } = stub(() => [row]);
  const invalid = ['', '0', '-1', '01', '1.1', '1e3', ' 1', '1 ', '1\n', '9223372036854775808'];
  for (const generation of invalid) {
    assert.equal((await readWorkAuditReceipt(db, { ...input, generation })).reusable, false);
  }
  assert.equal(queries.length, 0);
});
