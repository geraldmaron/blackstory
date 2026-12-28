import assert from 'node:assert/strict';
import test from 'node:test';
import { CONTESTED_FACT_RULE } from './contested-fact-rule.ts';
import { ENTITY_ENRICHMENT_SYSTEM_PROMPT } from './entity-enrichment-llm.ts';
import { buildPublicTextPrompt } from './public-text-review.ts';
import {
  assessWebCheck,
  clearedSentences,
  needsMorePages,
  pagesWereAdded,
  webCheckKey,
  webCheckOutcome,
  webCheckPrompt,
} from './web-fact-check.ts';

const finding = {
  field: 'text',
  sentence: 'She was born in Macon in 1901.',
  problem: 'Her birth record gives Savannah.',
  severity: 'high',
  quote: 'born in Savannah, Georgia',
  url: 'https://archive.example.org/record/1',
};

test('a missing or malformed verdict holds the record and is not a usable review', () => {
  for (const verdict of [undefined, null, 'approve', {}, { pagesOpened: 2 }, { findings: [] }]) {
    const outcome = webCheckOutcome(verdict);
    assert.equal(outcome.usable, false);
    assert.match(outcome.holds[0]!, /no usable verdict/u);
  }
});

test('a review that opened no page is a failed review, not a pass', () => {
  const outcome = webCheckOutcome({ pagesOpened: 0, findings: [] });
  assert.equal(outcome.usable, false);
  assert.match(outcome.holds[0]!, /opened no page/u);
});

test('a finding with no quote or no web address voids the review instead of passing', () => {
  for (const bad of [
    { ...finding, severity: 'medium', quote: '  ' },
    { ...finding, url: 'the county archive' },
    { ...finding, severity: 'low', quote: '' },
  ]) {
    const outcome = webCheckOutcome({ pagesOpened: 4, findings: [bad] });
    assert.equal(outcome.usable, false);
    assert.match(outcome.holds[0]!, /no quote or page/u);
  }
});

test('a low finding holds nothing and is kept as a note', () => {
  const outcome = webCheckOutcome({ pagesOpened: 4, findings: [{ ...finding, severity: 'low' }] });
  assert.deepEqual(outcome.holds, []);
  assert.equal(outcome.notes.length, 1);
  assert.match(outcome.notes[0]!, /^low: "She was born in Macon/u);
  assert.deepEqual(webCheckOutcome({ pagesOpened: 1, findings: [] }), {
    usable: true,
    holds: [],
    notes: [],
  });
});

test('a finding on the name holds at any severity', () => {
  const outcome = webCheckOutcome({
    pagesOpened: 2,
    findings: [{ ...finding, field: 'name', severity: 'low', sentence: 'Baptist Education' }],
  });
  assert.equal(outcome.holds.length, 1);
  assert.match(outcome.holds[0]!, /^low \(name\): "Baptist Education"/u);
  assert.deepEqual(outcome.notes, []);
});

test('a high or medium finding with a quote and its page holds, and says what to fix', () => {
  const { holds, notes } = webCheckOutcome({
    pagesOpened: 3,
    findings: [finding, { ...finding, severity: 'medium' }, { ...finding, severity: 'low' }],
  });
  assert.equal(holds.length, 2);
  assert.equal(notes.length, 1);
  for (const part of [finding.sentence, finding.problem, finding.quote, finding.url]) {
    assert.ok(holds[0]!.includes(part), part);
  }
  assert.match(holds[0]!, /^high: /u);
  assert.match(holds[1]!, /^medium: /u);
});

test('a statement no outside page confirmed holds the record, by name', () => {
  const { holds } = webCheckOutcome({
    pagesOpened: 5,
    findings: [],
    couldNotCheck: ['She founded the first Black-owned bank in the county.', '  '],
  });
  assert.equal(holds.length, 1);
  assert.match(holds[0]!, /^unconfirmed: "She founded the first Black-owned bank/u);
});

test('the brief carries the name to check, the text and the cited pages to stay off', () => {
  const prompt = webCheckPrompt({
    id: 'r',
    displayName: 'Ada Example',
    kind: 'person',
    textHash: 'a'.repeat(64),
    summary: 'A summary.',
    historicalContext: 'Some context.',
    citedUrls: ['https://cited.example/page'],
  });
  for (const part of [
    'RECORD NAME: Ada Example',
    'Check the RECORD NAME as well',
    'A summary.\n\nSome context.',
    'https://cited.example/page',
  ]) {
    assert.ok(prompt.includes(part), part);
  }
});

test('drafting, text review and the web check quote the same contested-fact rule', () => {
  const textReview = buildPublicTextPrompt({
    entityId: 'r',
    displayName: 'N',
    textHash: 'b'.repeat(64),
    text: { summary: 'S.' },
    claims: [],
    rejectedFacts: [],
    sources: [],
  });
  const webCheck = webCheckPrompt({
    id: 'r',
    displayName: 'N',
    kind: 'place',
    textHash: 'b'.repeat(64),
    summary: 'S.',
    citedUrls: [],
  });
  const flat = (text: string): string => text.replace(/\s+/gu, ' ');
  for (const prompt of [ENTITY_ENRICHMENT_SYSTEM_PROMPT, textReview, webCheck]) {
    assert.ok(flat(prompt).includes(CONTESTED_FACT_RULE));
  }
});

test('the publisher accepts only a pass on file for this exact text under the current rules', () => {
  const textHash = 'c'.repeat(64);
  const pass = { entityId: 'r', checkKey: webCheckKey(textHash), decision: 'approve' };
  assert.deepEqual(assessWebCheck('r', textHash, [pass]), { ok: true });
  assert.equal(assessWebCheck('r', textHash, []).ok, false);
  // A page-gap hold yields to a later pass; alone it holds, and a real hold always binds.
  const gap = { ...pass, decision: 'reject', pageGapOnly: true };
  assert.deepEqual(assessWebCheck('r', textHash, [gap, pass]), { ok: true });
  assert.equal(assessWebCheck('r', textHash, [gap]).ok, false);
  assert.equal(assessWebCheck('r', textHash, [{ ...pass, decision: 'reject' }, pass]).ok, false);
  assert.equal(assessWebCheck('other', textHash, [pass]).ok, false);
  assert.equal(assessWebCheck('r', 'd'.repeat(64), [pass]).ok, false);
  // A pass keyed on the bare text hash was made under an older rule set.
  assert.equal(assessWebCheck('r', textHash, [{ ...pass, checkKey: textHash }]).ok, false);
  // A hold on the same text stands even beside a pass: a second draw does not clear it.
  assert.equal(assessWebCheck('r', textHash, [pass, { ...pass, decision: 'reject' }]).ok, false);
});

test('rewording cannot outrun an earlier finding', () => {
  const prior = [
    'high: "Founded in 1882." The archive says 1881. Source: "1881" (https://a.example)',
  ];
  const verdict = { pagesOpened: 3, findings: [], couldNotCheck: [] };
  assert.equal(webCheckOutcome(verdict, prior).usable, false);
  const answered = (status: string) =>
    webCheckOutcome({ ...verdict, priorFindings: [{ number: 1, status }] }, prior);
  assert.match(answered('still_present').holds[0]!, /^still present: high: "Founded in 1882/u);
  assert.deepEqual(answered('stated_as_disagreement').holds, []);
  assert.deepEqual(answered('cut').holds, []);
  // Settled needs the higher-standing source quoted; a bare "settled" voids the review.
  assert.equal(answered('settled').usable, false);
  const settled = webCheckOutcome(
    {
      ...verdict,
      priorFindings: [
        { number: 1, status: 'settled', quote: 'founded 1882', url: 'https://b.example' },
      ],
    },
    prior,
  );
  assert.deepEqual(settled.holds, []);
  assert.match(
    settled.notes[0]!,
    /^settled by the source the text follows: high: "Founded in 1882/u,
  );
});

test('missing pages can be added, but a finding still binds the text', () => {
  const gap = {
    pagesOpened: 4,
    findings: [],
    couldNotCheck: ['It closed in 1966.'],
    priorFindings: [],
  };
  assert.equal(needsMorePages(gap, [], true), true);
  assert.equal(needsMorePages(gap, [], false), false);
  assert.equal(needsMorePages({ ...gap, findings: [finding] }, [], true), false);
  assert.equal(needsMorePages({ ...gap, couldNotCheck: [] }, [], true), false);
  assert.equal(pagesWereAdded(['a'], ['a', 'b']), true);
  assert.equal(pagesWereAdded(['a', 'b'], ['b', 'c', 'd']), false);
  assert.equal(pagesWereAdded(['a'], ['a']), false);
});

test('supplied pages replace the open web only for a checker that cannot search', () => {
  const record = {
    id: 'r',
    displayName: 'N',
    kind: 'place',
    textHash: 'b'.repeat(64),
    summary: 'S.',
    citedUrls: [],
  };
  const pages = [{ url: 'https://example.org/a', text: 'Page text.' }];
  const pagesOnly = webCheckPrompt(record, pages);
  const both = webCheckPrompt(record, pages, true);
  assert.ok(pagesOnly.includes('Every quote must be copied verbatim from one of those pages'));
  assert.ok(both.includes('Check it against the open web.'));
  assert.ok(!both.includes('Every quote must be copied verbatim from one of those pages'));
  assert.ok(both.split('\n').includes(`<<<PAGE 1 URL ${pages[0]!.url} BEGIN>>>`));
});

test('a later check holds a passed sentence only for a high finding, and a prior needs its sentence', () => {
  const text = 'It opened in 1923. Twenty-six people were killed.';
  const cleared = clearedSentences(text, { pagesOpened: 2, findings: [], couldNotCheck: [] });
  assert.deepEqual(cleared, ['It opened in 1923.', 'Twenty-six people were killed.']);
  const redraw = (severity: string, sentence = 'It opened in 1923.') =>
    webCheckOutcome(
      {
        pagesOpened: 2,
        findings: [{ ...finding, severity, sentence }],
        couldNotCheck: ['Twenty-six people were killed.'],
      },
      [],
      { text, cleared },
    );
  assert.deepEqual(redraw('medium').holds, []);
  assert.equal(redraw('medium').notes.length, 2);
  assert.equal(redraw('high').holds.length, 1);
  // A sentence that was not passed before is held as always.
  assert.equal(
    webCheckOutcome(
      { pagesOpened: 2, findings: [{ ...finding, severity: 'medium' }], couldNotCheck: [] },
      [],
      { text, cleared: ['Another sentence.'] },
    ).holds.length,
    1,
  );
  // A sentence a finding names in part is not cleared; one that matches no sentence clears nothing.
  const raised = (sentence: string) => ({
    findings: [{ ...finding, sentence }],
    couldNotCheck: [],
  });
  assert.deepEqual(clearedSentences(text, raised('opened in 1923')), [
    'Twenty-six people were killed.',
  ]);
  assert.deepEqual(clearedSentences(text, raised('It opened in 1922.')), []);
  // still_present must name a sentence of the text.
  const prior = ['high: "Opened in 1922." wrong year'];
  const answer = (sentence: string) =>
    webCheckOutcome(
      {
        pagesOpened: 2,
        findings: [],
        couldNotCheck: [],
        priorFindings: [{ number: 1, status: 'still_present', sentence, quote: '', url: '' }],
      },
      prior,
      { text },
    );
  assert.equal(answer('It opened in 1923.').holds.length, 1);
  assert.equal(answer('Opened in 1922.').usable, false);
  // A still_present name finding matches the record name even when absent from summary/context.
  const namePrior = ['low (name): "Old School Name" Current name is New School Name.'];
  const nameAnswer = (sentence: string) =>
    webCheckOutcome(
      {
        pagesOpened: 2,
        findings: [],
        couldNotCheck: [],
        priorFindings: [{ number: 1, status: 'still_present', sentence, quote: '', url: '' }],
      },
      namePrior,
      { text, name: 'Old School Name' },
    );
  assert.equal(nameAnswer('Old School Name').usable, true);
  assert.equal(nameAnswer('Old School Name').holds.length, 1);
  assert.equal(nameAnswer('Other Name').usable, false);
});
