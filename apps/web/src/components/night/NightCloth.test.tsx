import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { NightCloth, clothTile } from './NightCloth';

void React;

test('a record always wears the same cloth, and two records do not wear alike', () => {
  const bank = renderToStaticMarkup(<NightCloth seed="Mechanics and Farmers Bank" />);
  assert.equal(bank, renderToStaticMarkup(<NightCloth seed="Mechanics and Farmers Bank" />));
  assert.notEqual(bank, renderToStaticMarkup(<NightCloth seed="Hayti" />));
});

test('the cloth is decoration: hidden from assistive technology and out of the tab order', () => {
  const html = renderToStaticMarkup(<NightCloth seed="Hayti" size={12} length={96} />);
  assert.match(html, /^<svg class="ds-night-cloth" aria-hidden="true" focusable="false"/);
  assert.doesNotMatch(html, /<title|role=/);
});

test('one repeat covers the length asked for and every block draws a finite path', () => {
  for (const seed of ['', 'a', 'Thirteenth Amendment', 'x'.repeat(200)]) {
    const { width, shapes } = clothTile(seed, 300);
    assert.ok(width >= 300 && width < 300 + 60, `${seed}: ${width}`);
    assert.ok(shapes.length > 4);
    assert.doesNotMatch(renderToStaticMarkup(<svg>{shapes}</svg>), /NaN|Infinity|d=""/);
  }
});
