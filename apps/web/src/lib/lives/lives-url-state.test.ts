import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_LIVES_VIEW,
  buildLivesDataEntryHref,
  buildLivesHref,
  buildLivesSearchParams,
  parseLivesAppendixHash,
  parseLivesAreaSlug,
  parseLivesSearchParams,
} from './lives-url-state';

test('empty params open the default view in the consolidated #appendix tab', () => {
  assert.deepEqual(parseLivesSearchParams({}), DEFAULT_LIVES_VIEW);
  assert.equal(buildLivesHref('deep-south', DEFAULT_LIVES_VIEW), '/lives#appendix?area=deep-south');
  assert.equal(buildLivesHref('united-states', DEFAULT_LIVES_VIEW), '/lives#appendix');
  assert.equal(buildLivesDataEntryHref('united-states', DEFAULT_LIVES_VIEW), '/data#lives');
});

test('valid params round-trip through the query string and appendix hash', () => {
  const state = parseLivesSearchParams({
    race: 'hispanic',
    tier: 'middle',
    decade: '1950',
    unit: 'child',
  });
  assert.deepEqual(state, { race: 'hispanic', decade: 1950 });
  assert.equal(buildLivesSearchParams(state), 'race=hispanic&decade=1950');
  assert.deepEqual(
    parseLivesSearchParams(Object.fromEntries(new URLSearchParams(buildLivesSearchParams(state)))),
    state,
  );

  const href = buildLivesHref('deep-south', state);
  const hash = href.slice(href.indexOf('#'));
  assert.deepEqual(parseLivesAppendixHash(hash), {
    open: true,
    areaSlug: 'deep-south',
    view: state,
  });
});

test('parseLivesAppendixHash handles bare, shorthand region, figure, and unrelated hashes', () => {
  assert.deepEqual(parseLivesAppendixHash(''), {
    open: false,
    areaSlug: 'united-states',
    view: DEFAULT_LIVES_VIEW,
  });
  assert.deepEqual(parseLivesAppendixHash('#era-1870-1890'), {
    open: false,
    areaSlug: 'united-states',
    view: DEFAULT_LIVES_VIEW,
  });
  assert.deepEqual(parseLivesAppendixHash('#appendix'), {
    open: true,
    areaSlug: 'united-states',
    view: DEFAULT_LIVES_VIEW,
  });
  assert.deepEqual(parseLivesAppendixHash('#appendix-midwest'), {
    open: true,
    areaSlug: 'midwest',
    view: DEFAULT_LIVES_VIEW,
  });
  assert.deepEqual(parseLivesAppendixHash('#L-01'), {
    open: true,
    areaSlug: 'united-states',
    view: DEFAULT_LIVES_VIEW,
  });
});

test('a decade label with a trailing s is accepted', () => {
  assert.equal(parseLivesSearchParams({ decade: '1960s' }).decade, 1960);
});

test('old slice ids and off-grid decades fall back to defaults', () => {
  assert.deepEqual(
    parseLivesSearchParams({ race: 'black_nh', tier: 'rich', decade: '1955', unit: 'player' }),
    DEFAULT_LIVES_VIEW,
  );
  assert.equal(parseLivesSearchParams({ decade: '2030' }).decade, DEFAULT_LIVES_VIEW.decade);
});

test('retired unit and tier params are ignored and removed from generated links', () => {
  const state = parseLivesSearchParams({ tier: 'middle', unit: 'child', decade: '1950' });
  assert.deepEqual(state, { race: 'black', decade: 1950 });
  assert.equal(buildLivesHref('united-states', state), '/lives#appendix?decade=1950');
});

test('the first value of a repeated param wins', () => {
  assert.equal(parseLivesSearchParams({ race: ['white', 'hispanic'] }).race, 'white');
});

test('area query falls back to the national baseline', () => {
  assert.equal(parseLivesAreaSlug({}), 'united-states');
  assert.equal(parseLivesAreaSlug({ area: 'midwest' }), 'midwest');
  assert.equal(parseLivesAreaSlug({ area: 'not-a-region' }), 'united-states');
});
