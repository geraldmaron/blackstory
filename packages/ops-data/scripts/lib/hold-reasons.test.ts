import assert from 'node:assert/strict';
import test from 'node:test';
import { assertHoldReason } from './hold-reasons.ts';
import { buildEnrichmentSelectorQuery } from './entity-enrichment-selector.ts';
import { usableOutsidePages } from './web-fact-check.ts';

test('a hold names who acts next, and the human list is closed', () => {
  for (const ok of ['kept_live: draft no better', 'retry: capture failed', 'human:privacy: living'])
    assert.doesNotThrow(() => assertHoldReason(ok));
  for (const bad of [null, '', 'contested date', 'human: unsure', 'human:hard: tricky', 'retry:'])
    assert.throws(() => assertHoldReason(bad), /a hold needs a reason/u);
});

test('spent holds come back by age or new evidence, but a human hold never does', () => {
  const { sql, params } = buildEnrichmentSelectorQuery({
    skipVerifiedGood: true,
    reopenEntityIds: ['x'],
  });
  assert.match(sql, /evs\.hold_reason LIKE 'human:%'\s+OR/u);
  assert.match(sql, /evs\.updated_at > now\(\) - make_interval/u);
  assert.ok(params.includes(180));
  const held = buildEnrichmentSelectorQuery({ onlyHeldForSecondaryReview: true }).sql;
  assert.match(held, /COALESCE\(evs\.hold_reason, ''\) NOT LIKE 'human:%'/u);
});

test("a record's own sites and Wikipedia are not outside pages", () => {
  const page = (url: string) => ({ url, text: 't' });
  const kept = usableOutsidePages(
    ['https://www.nps.gov/a'],
    [
      page('https://nps.gov/b'),
      page('https://npgallery.nps.gov/c'),
      page('https://en.wikipedia.org/wiki/A'),
      page('https://lva.virginia.gov/d'),
    ],
  );
  assert.deepEqual(
    kept.map((p) => p.url),
    ['https://lva.virginia.gov/d'],
  );
});
