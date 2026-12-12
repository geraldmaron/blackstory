import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SectionBoundary } from './SectionBoundary';

void React;

test('SectionBoundary renders its children when nothing throws', () => {
  const html = renderToStaticMarkup(
    <SectionBoundary label="This chart">
      <p>fine</p>
    </SectionBoundary>,
  );
  assert.match(html, /fine/);
});

test('SectionBoundary swaps in a notice with the label once a child has thrown', () => {
  const state = SectionBoundary.getDerivedStateFromError();
  assert.equal(state.failed, true);
  const boundary = new SectionBoundary({ label: 'This chart', children: <p>fine</p> });
  boundary.state = state;
  const html = renderToStaticMarkup(<>{boundary.render()}</>);
  assert.match(html, /This chart did not load/);
  assert.doesNotMatch(html, /fine/);
});
