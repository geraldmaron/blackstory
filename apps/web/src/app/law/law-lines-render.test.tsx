/** The lines section: a labeled region with a heading and plain links; the active line replaces it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { seedLegalCatalog } from '../../lib/legal/public-source';
import { LawBrowseSections } from './LawBrowseSections';
import { buildLawBrowseViewModel } from './law-view-model';

void React;

const source = seedLegalCatalog();
// Three snapshot rows are enough to offer the vote line.
const lineSource = {
  ...source,
  snapshots: source.snapshots.filter((s) =>
    ['fifteenth-amendment', 'voting-rights-act-1965', 'shelby-county-v-holder'].includes(s.slug),
  ),
};

test('the whole list offers each line as a link with its count, under a labeled heading', () => {
  const view = buildLawBrowseViewModel({}, lineSource);
  const html = renderToStaticMarkup(
    <LawBrowseSections view={view} catalog={lineSource.snapshots} />,
  );
  assert.match(html, /<section class="ds-law-lines" aria-labelledby="law-lines-heading">/);
  assert.match(html, /<h2 [^>]*id="law-lines-heading">Lines through the law</);
  assert.match(html, /href="\/law\?line=vote">The vote</);
  assert.match(html, /3 entries/);
});

test('an active line shows its title, lede and the way back instead of the list of lines', () => {
  const view = buildLawBrowseViewModel({ line: 'vote' }, lineSource);
  const html = renderToStaticMarkup(
    <LawBrowseSections view={view} catalog={lineSource.snapshots} />,
  );
  assert.match(html, /id="law-lines-heading">The vote</);
  assert.match(html, /Who could vote/);
  assert.match(html, /href="\/law"[^>]*>All laws</);
  assert.doesNotMatch(html, /Lines through the law/);
});
