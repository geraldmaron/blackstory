import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  ConnectionError,
  eligibleIds,
  firstJson,
  isConnectionFailure,
  passingEntities,
  publishWithFallback,
  recordStagedReadyIds,
  refusedPacketIds,
  splitByCachedVerdict,
  standingDecisions,
  webCheckHolds,
} from './research-batch.ts';

test('the web check holds findings, failed calls and unchecked records, and skips passed text', async () => {
  // A stand-in `codex`: a finding for "Bad", a failed call for "Down", a clean verdict otherwise.
  const dir = mkdtempSync(join(tmpdir(), 'web-check-'));
  const bin = mkdtempSync(join(tmpdir(), 'web-check-bin-'));
  const finding =
    '{"field":"text","sentence":"s","problem":"p","severity":"high","quote":"q","url":"https://x.example/"}';
  writeFileSync(
    join(bin, 'codex'),
    '#!/bin/sh\nout=""\nwhile [ $# -gt 0 ]; do [ "$1" = "-o" ] && out="$2"; shift; done\n' +
      `prompt=$(cat)\necho call >> "${dir}/calls"\ncase "$prompt" in\n` +
      `  *"RECORD NAME: Bad"*) echo '{"pagesOpened":2,"findings":[${finding}],"couldNotCheck":[]}' > "$out" ;;\n` +
      '  *"RECORD NAME: Down"*) exit 1 ;;\n' +
      `  *) echo '{"pagesOpened":2,"findings":[],"couldNotCheck":[]}' > "$out" ;;\nesac\n`,
  );
  chmodSync(join(bin, 'codex'), 0o755);
  const packet = (entityId: string, displayName: string) =>
    JSON.stringify({
      entityId,
      displayName,
      textHash: `hash-${entityId}`,
      text: { summary: `${displayName} summary.` },
      claims: [{ ref: 'C1', object: 'o', citationHref: 'https://cited.example/' }],
    });
  writeFileSync(
    join(dir, 'text-packets.jsonl'),
    `${packet('good', 'Good')}\n${packet('bad', 'Bad')}\n${packet('down', 'Down')}\n`,
  );
  const calls = () => readFileSync(join(dir, 'calls'), 'utf8').trim().split('\n').length;
  const previousPath = process.env.PATH;
  process.env.PATH = `${bin}:${previousPath ?? ''}`;
  try {
    const run = () => webCheckHolds(['good', 'bad', 'down', 'ghost'], new Map(), dir);
    const held = await run();
    assert.deepEqual(Object.keys(held).sort(), ['bad', 'down', 'ghost']);
    assert.match(held.bad![0]!, /^high: "s" p Source: "q" \(https:\/\/x\.example\/\)$/u);
    assert.match(held.down![0]!, /no usable verdict/u);
    assert.match(held.ghost![0]!, /did not run/u);
    assert.equal(calls(), 3);
    // A usable verdict stands while the record is unchanged, pass or hold, so a held record
    // cannot be sent again for a luckier draw. Only the failed call is repeated.
    const again = await run();
    assert.deepEqual(Object.keys(again).sort(), ['bad', 'down', 'ghost']);
    assert.match(again.bad![0]!, /^high: "s" p/u);
    assert.equal(calls(), 4);
    assert.equal(readFileSync(join(dir, 'web-check.jsonl'), 'utf8').trim().split('\n').length, 4);
  } finally {
    process.env.PATH = previousPath;
  }
});

test('only a dropped connection is worth a retry', () => {
  assert.ok(isConnectionFailure('Error: Connection terminated unexpectedly'));
  assert.ok(
    isConnectionFailure('error:0A000119:SSL routines::decryption failed or bad record mac'),
  );
  assert.ok(isConnectionFailure('fetch failed (EPIPE: write EPIPE)'));
  assert.ok(!isConnectionFailure('Error: Live records changed after preflight (rec-a)'));
  assert.ok(!isConnectionFailure('DATABASE_URL is required (the admin login)'));
});

test('a publish the connection keeps dropping goes out three records at a time', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  const calls: string[] = [];
  // The whole batch drops, and so does the group holding "e"; the other groups get through.
  const result = publishWithFallback(ids, (group) => {
    calls.push(group.join(''));
    if (group.length > 3 || group.includes('e')) throw new ConnectionError('publish exited 1');
  });
  assert.deepEqual(calls, ['abcdefg', 'abc', 'def', 'g']);
  assert.deepEqual(result, { published: ['a', 'b', 'c', 'g'], unpublished: ['d', 'e', 'f'] });
  assert.deepEqual(
    publishWithFallback(ids, () => {}),
    { published: ids, unpublished: [] },
  );
  // Any other failure, or a connection that never comes back, still stops the run.
  const fail = (error: Error) => () =>
    publishWithFallback(ids, () => {
      throw error;
    });
  assert.throws(fail(new Error('publish exited 2')), /exited 2/u);
  assert.throws(fail(new ConnectionError('publish exited 1')), ConnectionError);
});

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

test('refused verdicts are named so the cache can drop them', () => {
  assert.deepEqual([...refusedPacketIds({ refused: [{ packetId: 'a', errors: ['x'] }] })], ['a']);
  assert.equal(refusedPacketIds({}).size, 0);
});
