import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  eligibleIds,
  firstJson,
  passingEntities,
  recordStagedReadyIds,
  splitByCachedVerdict,
  standingDecisions,
} from './research-batch.ts';

test('firstJson reads the report and ignores the prose a step prints after it', () => {
  const out =
    '== x ==\n{\n  "mode": "dry-run",\n  "refused": [{"a": 1}]\n}\n\nDRY_RUN (default): nothing {written}.';
  assert.deepEqual(firstJson(out), { mode: 'dry-run', refused: [{ a: 1 }] });
  assert.throws(() => firstJson('no report here'), /no JSON report/u);
});

test('a record is held alone for a blocked, unreviewed, refused or rejected claim', () => {
  const packets = [
    { packetId: 'p1', entityId: 'a' },
    { packetId: 'p2', entityId: 'a' },
    { packetId: 'p3', entityId: 'b' },
    { packetId: 'p4', entityId: 'c' },
    { packetId: 'p5', entityId: 'd' },
  ];
  const result = passingEntities(
    packets,
    ['p1', 'p2', 'p3', 'p4'],
    { rejected: [{ entityId: 'b' }], refused: [{ packetId: 'p4' }] },
    ['e'],
  );
  assert.deepEqual(result.passing, ['a']);
  assert.deepEqual(result.held, {
    e: 'a claim has no reviewable capture',
    d: 'a claim got no verdict',
    c: 'the ledger refused a verdict',
    b: 'a claim was rejected',
  });
  assert.deepEqual(passingEntities(packets, ['p1', 'p2', 'p3', 'p4', 'p5'], {}).passing, [
    'a',
    'b',
    'c',
    'd',
  ]);
});

test('the standing capture rule covers recognized publishers only and never allows archiving', () => {
  const decisions = standingDecisions(
    [
      'https://www.loc.gov/item/1',
      'https://www.loc.gov/item/1',
      'https://en.wikipedia.org/wiki/X',
      'https://loc.gov.evil.example/x',
      'not a url',
    ],
    new Date('2026-11-25T00:00:00Z'),
  );
  assert.deepEqual(
    decisions.map((decision) => decision.sourceUrl),
    ['https://www.loc.gov/item/1'],
  );
  assert.equal(decisions[0]!.allowArchive, false);
  assert.equal(decisions[0]!.expiresAt, '2027-11-25T00:00:00.000Z');
});

test('only the asked-for ids the publisher lists as eligible are published', () => {
  const out =
    'Eligible: 1\nSkipped: 1\n\nEligible IDs:\n  rec-a (basis=independent_review)\n  rec-x (basis=independent_review)\n\nSkip counts:\n  claim_assessment_required: 1\n';
  assert.deepEqual(eligibleIds(out, ['rec-a', 'rec-b']), ['rec-a']);
  assert.deepEqual(eligibleIds('Eligible: 0', ['rec-a']), []);
});

test('a cached verdict is reused only for the same packetHash from the same reviewer', () => {
  const packets = [
    { packetId: 'a', packetHash: 'h1' },
    { packetId: 'b', packetHash: 'h2' },
    { packetId: 'c', packetHash: 'h3' },
  ];
  const cache = [
    {
      packetId: 'a',
      packetHash: 'h1',
      reviewerActorId: 'codex-review:gpt-6.1-sol',
      decision: 'approve',
    },
    {
      packetId: 'b',
      packetHash: 'h2-old',
      reviewerActorId: 'codex-review:gpt-6.1-sol',
      decision: 'approve',
    },
    { packetId: 'c', packetHash: 'h3', reviewerActorId: 'codex-review:other', decision: 'approve' },
  ];
  const { cached, todo } = splitByCachedVerdict(packets, cache, 'codex-review:gpt-6.1-sol');
  assert.deepEqual(
    cached.map((v) => v.packetId),
    ['a'],
  );
  assert.deepEqual(
    todo.map((p) => p.packetId),
    ['b', 'c'],
  );
});

test('recordStagedReadyIds deduplicates and preserves order across waves', () => {
  const dir = mkdtempSync(join(tmpdir(), 'research-batch-stage-'));
  try {
    const file = join(dir, 'staged-ready-ids.txt');
    assert.deepEqual(recordStagedReadyIds(file, ['rec-1', 'rec-2']), ['rec-1', 'rec-2']);
    assert.deepEqual(recordStagedReadyIds(file, ['rec-2', 'rec-3']), ['rec-1', 'rec-2', 'rec-3']);
    assert.equal(readFileSync(file, 'utf8'), 'rec-1\nrec-2\nrec-3\n');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
