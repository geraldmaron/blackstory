import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { NightCloth, clothMotif } from './NightCloth';
import { BUCKET_STARTS } from './night-math';

void React;

const dyed = (html: string): number => (html.match(/<g>/g) ?? []).length;
const undyed = (html: string): number => (html.match(/<g opacity="0.3">/g) ?? []).length;

test('the motif is the kind of record, from a fixed set', () => {
  assert.equal(clothMotif('place'), 'eye');
  assert.equal(clothMotif('person'), 'vee');
  assert.equal(clothMotif('organization'), clothMotif('school'));
  assert.equal(clothMotif('law'), clothMotif('case'));
  assert.equal(clothMotif('other'), 'plain');
  assert.equal(clothMotif('a kind nobody has named'), 'plain');
  const a = renderToStaticMarkup(<NightCloth kind="organization" years={[1900, 1930]} />);
  assert.equal(a, renderToStaticMarkup(<NightCloth kind="institution" years={[1900, 1930]} />));
  assert.notEqual(a, renderToStaticMarkup(<NightCloth kind="person" years={[1900, 1930]} />));
});

test('one block for each step of the timeline, dyed only for the record’s own decades', () => {
  const html = renderToStaticMarkup(<NightCloth kind="organization" years={[1900, 1930]} />);
  assert.equal(dyed(html) + undyed(html), BUCKET_STARTS.length);
  assert.equal(dyed(html), 4);
  assert.equal(dyed(renderToStaticMarkup(<NightCloth kind="law" years={[1865, 1865]} />)), 1);
  // Half-centuries before 1800: 1619 to 1700 is two steps.
  assert.equal(dyed(renderToStaticMarkup(<NightCloth kind="event" years={[1619, 1700]} />)), 3);
});

test('a record with no date on it has no dyed block', () => {
  for (const years of [undefined, [0, 0]] as const) {
    const html = renderToStaticMarkup(<NightCloth kind="place" years={years} />);
    assert.equal(dyed(html), 0);
    assert.equal(undyed(html), BUCKET_STARTS.length);
  }
});

test('the cloth is hidden from assistive technology and draws finite paths', () => {
  const html = renderToStaticMarkup(<NightCloth kind="event" years={[1950, 1960]} size={12} />);
  assert.match(html, /^<svg class="ds-night-cloth" aria-hidden="true" focusable="false"/);
  assert.doesNotMatch(html, /NaN|Infinity|d=""|<title|role=/);
});
