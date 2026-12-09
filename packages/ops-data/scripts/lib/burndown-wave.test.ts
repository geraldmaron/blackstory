/**
 * Unit tests for the pure parts of burndown-wave.ts: input validation, name matching,
 * evidence bucketing, review payloads and the summary-on-page comparison.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bucketEvidence,
  findNameMatches,
  pageCarriesSummary,
  parseAnswers,
  parseDecisions,
  parseNames,
  parseReviews,
  parseWaveRows,
  personReviewPayload,
  quoteInText,
  unescapeHtml,
} from '../burndown-wave.ts';

test('parseWaveRows reads json arrays and jsonl, and rejects rows without an id', () => {
  assert.equal(parseWaveRows('[{"id":"a","displayName":"A B","kind":"person"}]').length, 1);
  assert.equal(parseWaveRows('{"id":"a"}\n{"id":"b"}\n').length, 2);
  assert.throws(() => parseWaveRows('{"displayName":"x"}'), /needs a string id/);
});

test('parseDecisions, parseNames and parseReviews validate their shapes', () => {
  assert.equal(
    parseDecisions('{"r1":{"status":"merged","liveEntityId":"e"}}')[0]![1].status,
    'merged',
  );
  assert.throws(() => parseDecisions('{"r1":{}}'), /status/);
  assert.throws(() => parseDecisions('[]'), /JSON object/);
  assert.deepEqual(parseNames('{"r1":["New","place"]}')[0], ['r1', ['New', 'place']]);
  assert.throws(() => parseNames('{"r1":["New"]}'), /displayName, kind/);
  assert.throws(() => parseReviews('{"r1":{"ev":"x","quote":"q","status":"living"}}'), /needs why/);
  assert.throws(() => parseReviews('{"r1":{"ev":"x","quote":"q"}}'), /needs death/);
  assert.throws(
    () => parseReviews('{"r1":{"ev":"x","quote":"q","status":"zombie"}}'),
    /bad status/,
  );
});

test('findNameMatches: person needs the surname plus another token, others 60% overlap', () => {
  const live = [
    { i: 'e1', n: 'Mary McLeod Bethune', k: 'person', a: ['Mary Bethune'] },
    { i: 'e2', n: 'Bethune-Cookman University', k: 'institution', a: null },
    { i: 'e3', n: 'Ida Wells', k: 'person', a: [{ name: 'Ida B. Wells-Barnett' }] },
  ];
  const person = { id: 'w', displayName: 'Mary Bethune', kind: 'person' };
  assert.deepEqual(
    findNameMatches(person, live).map((x) => x.i),
    ['e1'],
  );
  const aliasHit = { id: 'w', displayName: 'Ida Wells Barnett', kind: 'person' };
  assert.deepEqual(
    findNameMatches(aliasHit, live).map((x) => x.i),
    ['e3'],
  );
  assert.deepEqual(
    findNameMatches({ id: 'w', displayName: 'The Black Church', kind: 'x' }, live),
    [],
  );
});

test('bucketEvidence splits quarantined, standing and other hosts, and drops quarantined text', () => {
  const rows = [
    { id: '1', entity_id: 'a', u: 'https://ok.test/x', status: 'captured', n: 3, t: 'abc' },
    { id: '2', entity_id: 'a', u: 'https://no.test/x', status: 'captured', n: 3, t: 'abc' },
    { id: '3', entity_id: 'a', u: 'https://ok.test/y', status: 'quarantined', n: 3, t: 'abc' },
  ];
  const b = bucketEvidence(['a', 'b'], rows, (u) => u.includes('ok.test'));
  assert.equal(b.a!.ok.length, 1);
  assert.equal(b.a!.no.length, 1);
  assert.equal('t' in (b.a!.q[0] as object), false);
  assert.equal(b.b!.ok.length, 0);
});

test('quoteInText ignores whitespace runs and curly apostrophes', () => {
  assert.equal(quoteInText('He  didn’t\nleave', "didn't leave"), true);
  assert.equal(quoteInText('abc', 'abd'), false);
});

test('personReviewPayload words the basis by status', () => {
  const now = new Date('2026-01-02T03:04:05Z');
  const e = { source_url: 'https://s.test/p' };
  const dead = personReviewPayload({ ev: 'x', quote: 'q', death: '1901' }, e, 'me', now);
  assert.equal(dead.livingStatus, 'deceased');
  assert.match(String(dead.basis), /death \(1901\) stated by https:\/\/s.test\/p/);
  const alive = personReviewPayload(
    { ev: 'x', quote: 'q', status: 'living', why: 'mayor' },
    e,
    'me',
    now,
  );
  assert.match(String(alive.basis), /^living public figure \(mayor\)/);
  assert.equal(alive.approvedAt, '2026-01-02T03:04:05.000Z');
});

test('pageCarriesSummary compares the whole summary after unescaping html', () => {
  const summary = `She said it's "fine" & left. ${'x'.repeat(80)}`;
  const page = `<p>She said it&#x27;s &quot;fine&quot; &amp; left. ${'x'.repeat(80)}</p>`;
  assert.equal(pageCarriesSummary(page, summary), true);
  assert.equal(pageCarriesSummary('<p>old text</p>', summary), false);
  // A corrected ending on an unchanged opening is not the old page.
  assert.equal(pageCarriesSummary(page, `${summary} Corrected.`), false);
  assert.equal(unescapeHtml('&#65;&lt;&bogus;'), 'A<&bogus;');
});

test('parseAnswers pulls the summary out of rawContent', () => {
  const m = parseAnswers(
    `${JSON.stringify({ entityId: 'e', rawContent: JSON.stringify({ summary: 'S' }) })}\n`,
  );
  assert.equal(m.get('e'), 'S');
  assert.throws(() => parseAnswers('{"entityId":"e","rawContent":"{}"}'), /no summary/);
});
