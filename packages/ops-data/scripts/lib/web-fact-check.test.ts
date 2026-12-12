import assert from 'node:assert/strict';
import test from 'node:test';
import { webCheckProblems, webCheckPrompt, webCheckTextHash } from './web-fact-check.ts';

const finding = {
  sentence: 'She was born in Macon in 1901.',
  problem: 'Her birth record gives Savannah.',
  severity: 'high',
  quote: 'born in Savannah, Georgia',
  url: 'https://archive.example.org/record/1',
};

test('a missing or malformed verdict holds the record', () => {
  for (const verdict of [undefined, null, 'approve', {}, { pagesOpened: 2 }, { findings: [] }]) {
    assert.match(webCheckProblems(verdict)[0]!, /no usable verdict/u);
  }
});

test('a review that opened no page is a failed review, not a pass', () => {
  assert.match(webCheckProblems({ pagesOpened: 0, findings: [] })[0]!, /opened no page/u);
});

test('low findings and findings without a quote or a web address never hold', () => {
  const findings = [
    { ...finding, severity: 'low' },
    { ...finding, severity: 'medium', quote: '  ' },
    { ...finding, url: 'the county archive' },
  ];
  assert.deepEqual(webCheckProblems({ pagesOpened: 4, findings }), []);
  assert.deepEqual(webCheckProblems({ pagesOpened: 1, findings: [] }), []);
});

test('a high or medium finding with a quote and its page holds, and says what to fix', () => {
  const problems = webCheckProblems({
    pagesOpened: 3,
    findings: [finding, { ...finding, severity: 'medium' }, { ...finding, severity: 'low' }],
  });
  assert.equal(problems.length, 2);
  for (const part of [finding.sentence, finding.problem, finding.quote, finding.url]) {
    assert.ok(problems[0]!.includes(part), part);
  }
  assert.match(problems[0]!, /^high: /u);
  assert.match(problems[1]!, /^medium: /u);
});

test('the text hash is stable and changes only with the checked text', () => {
  const text = { summary: 'A summary.', historicalContext: 'Some context.' };
  assert.equal(webCheckTextHash(text), webCheckTextHash({ ...text }));
  assert.equal(
    webCheckTextHash({ summary: 'A' }),
    webCheckTextHash({ summary: 'A', historicalContext: '' }),
  );
  assert.notEqual(webCheckTextHash(text), webCheckTextHash({ ...text, summary: 'A summary!' }));
  assert.notEqual(webCheckTextHash(text), webCheckTextHash({ summary: 'A summary.Some context.' }));
  // The name, kind and citations are not checked text, so changing them re-checks nothing.
  const record = {
    id: 'r',
    displayName: 'N',
    kind: 'person',
    citedUrls: ['https://a.example/'],
    ...text,
  };
  assert.equal(webCheckTextHash(record), webCheckTextHash(text));
});

test('the brief carries the record, its text and the cited pages to stay off', () => {
  const prompt = webCheckPrompt({
    id: 'r',
    displayName: 'Ada Example',
    kind: 'person',
    summary: 'A summary.',
    historicalContext: 'Some context.',
    citedUrls: ['https://cited.example/page'],
  });
  for (const part of [
    'Ada Example (person)',
    'A summary.\n\nSome context.',
    'https://cited.example/page',
  ]) {
    assert.ok(prompt.includes(part), part);
  }
});

test('a statement no outside page confirmed holds the record, by name', () => {
  const problems = webCheckProblems({
    pagesOpened: 5,
    findings: [],
    couldNotCheck: ['She founded the first Black-owned bank in the county.', '  '],
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0]!, /^unconfirmed: "She founded the first Black-owned bank/u);
  assert.deepEqual(webCheckProblems({ pagesOpened: 5, findings: [], couldNotCheck: [] }), []);
});
