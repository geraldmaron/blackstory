import assert from 'node:assert/strict';
import test from 'node:test';
import { CONTESTED_FACT_RULE } from './contested-fact-rule.ts';
import {
  BLACK_HISTORY_RELEVANCE,
  RECEIPT_SCHEMA,
  gatePrompt,
  inputHash,
  slotsFor,
  splitSentences,
  statementsOf,
  validateReceipt,
  type GateRecord,
  type Receipt,
} from './live-gate.ts';

const record: GateRecord = {
  id: 'e1',
  displayName: 'Dunbar Education Center',
  kind: 'school',
  summary: 'It opened in 1870. It served Black students.',
  historicalContext: 'The state funded it.',
  claims: [
    { text: 'Opened 1870', url: 'https://own.example.org/a' },
    { text: 'Closed 1954', url: 'https://own.example.org/b' },
  ],
  citedUrls: ['https://www.own.example.org/a'],
};
const statements = statementsOf(record);
const slots = slotsFor('school', BLACK_HISTORY_RELEVANCE);
const OUT = 'https://archive.example.net/dunbar';
const QUOTE = 'The Dunbar Education Center opened its doors in 1870.';
const pages: Record<string, string> = { [OUT]: `x ${QUOTE} y`, 'https://own.example.org/a': QUOTE };

function receipt(change: (r: Receipt) => void = () => {}): Receipt {
  const r: Receipt = {
    sources: [{ id: 's1', url: OUT, quote: QUOTE }],
    checks: statements.map((s) => ({
      assertionId: s.id,
      status: 'supported',
      sourceIds: ['s1'],
      note: '',
    })),
    slots: slots.map((s) => ({
      slotId: s.id,
      status: 'answered',
      assertionIds: ['a1'],
      reason: '',
    })),
    eligibility: {
      identityConfirmed: true,
      privacyCompliant: true,
      catalogRelevant: true,
      reason: '',
    },
    findings: [],
    leads: [],
  };
  change(r);
  return r;
}
const run = (r: unknown, over: { record?: GateRecord; pages?: Record<string, string> } = {}) => {
  const rec = over.record ?? record;
  const byUrl = over.pages ?? pages;
  const recSlots = slotsFor(rec.kind, BLACK_HISTORY_RELEVANCE);
  // A receipt built for the default kind answers its slots; refit it to the kind under test.
  const base = r as Receipt;
  const fitted =
    over.record === undefined
      ? r
      : { ...base, slots: recSlots.map((x) => ({ ...base.slots[0]!, slotId: x.id })) };
  return validateReceipt({
    receipt: fitted,
    record: rec,
    statements: statementsOf(rec),
    slots: recSlots,
    pageText: (url) => byUrl[url],
  });
};

test('sentences keep abbreviations, initials and quoted sentences whole', () => {
  assert.equal(
    splitSentences(
      'Dr. King met A. D. Williams in St. Louis. He left in 1954. Plessy v. Ferguson was decided.',
    ).length,
    3,
  );
  assert.deepEqual(splitSentences('He said "Go." Then he left.'), [
    'He said "Go."',
    'Then he left.',
  ]);
});

test('statements are the name then the prose sentences in order', () => {
  assert.deepEqual(
    statements.map((s) => s.id),
    ['name', 'a1', 'a2', 'a3'],
  );
  assert.equal(statements[3]!.text, 'The state funded it.');
});

test('the input hash follows claim urls and ignores claim order', () => {
  const swapped = { ...record, claims: [...record.claims].reverse() };
  const moved = {
    ...record,
    claims: [{ ...record.claims[0]!, url: 'https://x.org/' }, record.claims[1]!],
  };
  assert.equal(inputHash(swapped), inputHash(record));
  assert.notEqual(inputHash(moved), inputHash(record));
});

test('slots add the kind slot and the relevance question', () => {
  const ids = slotsFor('case', 'Why?').map((s) => s.id);
  assert.deepEqual(ids, ['identity', 'time', 'catalog_relevance', 'outcome']);
  assert.equal(slotsFor('case', 'Why?')[2]!.question, 'Why?');
});

test('the schema requires every property at every level', () => {
  const walk = (node: unknown): void => {
    if (typeof node !== 'object' || node === null) return;
    const n = node as { properties?: object; required?: string[]; items?: unknown };
    if (n.properties !== undefined) {
      assert.deepEqual([...(n.required ?? [])].sort(), Object.keys(n.properties).sort());
      Object.values(n.properties).forEach(walk);
    }
    walk(n.items);
  };
  walk(RECEIPT_SCHEMA);
});

test('the prompt lists statements and the rule; EVIDENCE only in evidence mode', () => {
  const first = gatePrompt(record, statements, slots);
  for (const s of statements) assert.ok(first.includes(`${s.id}: ${s.text}`));
  assert.ok(first.includes(CONTESTED_FACT_RULE));
  assert.ok(!first.includes('EVIDENCE:'));
  assert.ok(
    gatePrompt(record, statements, slots, [{ url: OUT, text: 'page' }]).includes('EVIDENCE:'),
  );
});

test('a clean receipt passes', () => {
  const out = run(receipt());
  assert.deepEqual(
    [out.usable, out.truth, out.depth, out.eligibility],
    [true, 'supported', 'adequate', 'eligible'],
  );
});

test('a receipt that skips a statement is unusable', () => {
  assert.equal(run(receipt((r) => r.checks.pop())).usable, false);
  assert.equal(run('nope').usable, false);
});

test('a Wikipedia source does not support', () => {
  const wiki = 'https://en.wikipedia.org/wiki/Dunbar';
  pages[wiki] = QUOTE;
  const out = run(receipt((r) => (r.sources[0]!.url = wiki)));
  assert.equal(out.truth, 'unresolved');
  assert.equal(out.sourceStates[0]!.state, 'wikipedia');
});

test("the record's own site alone does not support", () => {
  const out = run(receipt((r) => (r.sources[0]!.url = 'https://own.example.org/a')));
  assert.equal(out.truth, 'unresolved');
  assert.match(out.reasons.join('\n'), /supported only by the record's own source/u);
});

test('an unfetched-only statement is supported and counted as unconfirmed', () => {
  const out = run(receipt((r) => (r.sources[0]!.url = 'https://gone.example.net/x')));
  assert.equal(out.truth, 'supported');
  assert.equal(out.unconfirmed, statements.length);
});

test('a fetched page that lacks the quote is still unresolved', () => {
  const out = run(receipt(), { pages: { [OUT]: 'a page about something else entirely' } });
  assert.equal(out.truth, 'unresolved');
  assert.match(out.reasons.join('\n'), /no verified passage/u);
});

test('a place name passes from a cited page even when no quote has it', () => {
  const place = { ...record, kind: 'place' };
  const quote = 'The school opened its doors in 1870 to local students.';
  const out = run(
    receipt((r) => (r.sources[0]!.quote = quote)),
    {
      record: place,
      pages: { [OUT]: quote, 'https://www.own.example.org/a': 'The Dunbar Education Center, 1870' },
    },
  );
  assert.equal(out.truth, 'supported');
});

test('a place name fails when pages were fetched and none has it', () => {
  const quote = 'The Dunbar School opened its doors in 1870 to local students.';
  const out = run(
    receipt((r) => (r.sources[0]!.quote = quote)),
    { record: { ...record, kind: 'place' }, pages: { [OUT]: `x ${quote} y` } },
  );
  assert.equal(out.truth, 'unresolved');
  assert.match(out.reasons.join('\n'), /name: not found as written/u);
});

test('an invention name needs no verbatim match', () => {
  const invention = { ...record, kind: 'invention' };
  const quote = 'The device opened its doors in 1870 to local students.';
  const out = run(
    receipt((r) => (r.sources[0]!.quote = quote)),
    { record: invention, pages: { [OUT]: quote } },
  );
  assert.equal(out.truth, 'supported');
});

test('a verified wrong check is wrong', () => {
  assert.equal(run(receipt((r) => (r.checks[1]!.status = 'wrong'))).truth, 'wrong');
});

test('a low name finding on an invention is only a note', () => {
  const out = run(
    receipt((r) =>
      r.findings.push({ assertionId: 'name', severity: 'low', problem: 'Label.', sourceId: 's1' }),
    ),
    { record: { ...record, kind: 'invention' } },
  );
  assert.equal(out.truth, 'supported');
  assert.equal(out.notes.length, 1);
});

test('findings: unverified high is unresolved, low is only a note', () => {
  const finding = (severity: 'high' | 'low', sourceId: string) =>
    receipt((r) => r.findings.push({ assertionId: 'a1', severity, problem: 'Off.', sourceId }));
  assert.equal(run(finding('high', 's9')).truth, 'unresolved');
  const low = run(finding('low', 's1'));
  assert.equal(low.truth, 'supported');
  assert.equal(low.notes.length, 1);
});

test('a missing slot is hollow while truth stays supported', () => {
  const out = run(receipt((r) => (r.slots[0]!.status = 'missing')));
  assert.deepEqual([out.truth, out.depth], ['supported', 'hollow']);
});

test('a slot answered by an unresolved statement is not hollow', () => {
  const out = run(receipt((r) => (r.checks[1]!.status = 'unresolved')));
  assert.deepEqual([out.truth, out.depth], ['unresolved', 'adequate']);
});

test('one false eligibility boolean holds the record', () => {
  const out = run(receipt((r) => (r.eligibility.privacyCompliant = false)));
  assert.equal(out.eligibility, 'hold');
});

test('a proper name on the page passes even when its own quote is not located', () => {
  const out = run(
    receipt((r) => {
      r.sources.push({
        id: 's2',
        url: 'https://own.example.org/a',
        quote: 'Dunbar Education & Ctr.',
      });
      r.checks[0]!.sourceIds = ['s2'];
    }),
  );
  assert.equal(out.truth, 'supported');
});
