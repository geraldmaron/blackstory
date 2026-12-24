import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'node:test';
import { ExpandableExhibit, ExhibitFullscreenButton } from './ExpandableExhibit';

test('ExpandableExhibit renders an accessible fullscreen button and no em dashes', () => {
  const html = renderToStaticMarkup(
    createElement(
      ExpandableExhibit,
      { title: 'Three-position signal', label: 'Expand signal schematic fullscreen' },
      createElement('div', { className: 'plate' }, 'Plate'),
    ),
  );
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /aria-label="Expand signal schematic fullscreen"/);
  assert.match(html, /ds-expand-btn/);
  assert.doesNotMatch(html, /—/);
});

test('ExpandableExhibit omits all expansion chrome when disabled (P-04 quiet exhibits)', () => {
  const html = renderToStaticMarkup(
    createElement(
      ExpandableExhibit,
      { disabled: true, title: 'Quiet memorial frame' },
      createElement('figure', null, 'Quiet content'),
    ),
  );
  assert.equal(html, '<figure>Quiet content</figure>');
  assert.doesNotMatch(html, /ds-expand-btn/);
  assert.doesNotMatch(html, /ds-expandable/);
});

test('ExhibitFullscreenButton toggles label and aria-expanded state', () => {
  const closed = renderToStaticMarkup(
    createElement(ExhibitFullscreenButton, { expanded: false, onClick: () => {} }),
  );
  const open = renderToStaticMarkup(
    createElement(ExhibitFullscreenButton, { expanded: true, onClick: () => {} }),
  );
  assert.match(closed, /aria-expanded="false"/);
  assert.match(closed, />Fullscreen</);
  assert.match(open, /aria-expanded="true"/);
  assert.match(open, />Exit fullscreen</);
});
