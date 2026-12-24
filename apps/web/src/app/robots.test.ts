import assert from 'node:assert/strict';
import { test } from 'node:test';
import robots, { CRAWL_DISALLOWED_PRIVATE_PREFIXES, CRAWL_DISALLOWED_QUERY_SHAPES } from './robots';

test('robots.txt disallows query-string crawl traps and private prefixes for every agent, and nothing else', () => {
  const rules = robots().rules;
  const all = (Array.isArray(rules) ? rules : [rules]).find((rule) => rule.userAgent === '*');
  assert.ok(all !== undefined);
  assert.equal(all.allow, '/');
  assert.deepEqual(all.disallow, [
    ...CRAWL_DISALLOWED_QUERY_SHAPES,
    ...CRAWL_DISALLOWED_PRIVATE_PREFIXES,
  ]);
  // The bare surfaces and single-facet narrowings must stay crawlable.
  for (const pattern of CRAWL_DISALLOWED_QUERY_SHAPES) {
    assert.notEqual(pattern, '/records');
    assert.notEqual(pattern, '/explore');
    assert.notEqual(pattern, '/records?');
    assert.notEqual(pattern, '/law');
    assert.notEqual(pattern, '/stories');
    assert.notEqual(pattern, '/books');
    assert.notEqual(pattern, '/data');
  }
});
