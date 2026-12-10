import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gapPhrase, lawOpeningFacts } from './law-opening';

test('lawOpeningFacts reads oldest, latest, verbs and gaps from the entries', () => {
  const facts = lawOpeningFacts([
    {
      href: '/law/a',
      title: 'Thirteenth Amendment',
      kind: 'constitutional-amendment',
      effectiveYear: 1865,
    },
    {
      href: '/law/b',
      title: 'Civil Rights Act of 1964',
      kind: 'federal-statute',
      effectiveYear: 1964,
    },
    {
      href: '/law/c',
      title: 'Shelby County v. Holder',
      kind: 'landmark-case',
      effectiveYear: 2013,
    },
    { href: '/law/d', title: 'Undated', kind: 'federal-statute' },
  ]);
  assert.deepEqual(facts.oldest, {
    href: '/law/a',
    label: 'the Thirteenth Amendment',
    year: 1865,
    verb: 'ratified',
    italic: false,
  });
  assert.equal(facts.latest?.verb, 'decided');
  assert.equal(facts.latest?.label, 'Shelby County v. Holder');
  assert.equal(facts.latest?.italic, true);
  assert.deepEqual(facts.gaps, [
    [1866, 1963],
    [1965, 2012],
  ]);
});

test('lawOpeningFacts drops a repeated or missing lookup', () => {
  const one = lawOpeningFacts([
    { href: '/law/a', title: 'A', kind: 'federal-statute', effectiveYear: 1900 },
  ]);
  assert.equal(one.latest, null);
  assert.equal(lawOpeningFacts([]).oldest, null);
});

test('gapPhrase joins one, two and three gaps', () => {
  assert.equal(gapPhrase([[1, 2]]), 'for 1 to 2');
  assert.equal(
    gapPhrase([
      [1, 2],
      [3, 4],
    ]),
    'for 1 to 2 or for 3 to 4',
  );
  assert.equal(
    gapPhrase([
      [1, 2],
      [3, 4],
      [5, 6],
    ]),
    'for 1 to 2, 3 to 4, or for 5 to 6',
  );
});
