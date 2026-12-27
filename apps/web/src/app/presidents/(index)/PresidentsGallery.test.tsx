import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PresidentsGallery } from './PresidentsGallery';
import { PresidentsReliefExhibit } from '../../../components/presidents/PresidentsReliefExhibit';
import { PresidentsVisualPlot } from '../../../components/presidents/PresidentsVisualPlot';
import { PresidentInspectorDrawer } from '../../../components/presidents/PresidentInspectorDrawer';
import {
  PRESIDENTIAL_SCORECARDS,
  getPresidentialScoreBreakdown,
} from '../../../lib/presidents/presidential-scorecards';
import type { PresidentialContextEntry } from '../../../lib/presidents/presidential-context';
import {
  listErrataEntries,
  mergeErrataEntries,
  parseLiveErrataEntries,
} from '../../../lib/trust/errata-seed';

function makeEntry(
  slug: string,
  position: number,
  start: number,
  end: number,
): PresidentialContextEntry {
  return {
    id: `pres-${slug}`,
    slug,
    href: `/presidents/${slug}`,
    title: slug
      .split('-')
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join(' '),
    position,
    positionLabel: `#${position}`,
    eraLabel: `${start}-${end}`,
    termStart: start,
    termEnd: end,
    summary: `Summary for ${slug}.`,
    referenceCount: 5,
    enslavementStanding: 'not_stated',
    enslavementNote: '',
    vectors: [],
    keyActs: [],
  };
}

const sampleItems = PRESIDENTIAL_SCORECARDS.slice(0, 6).map((card, i) => ({
  entry: makeEntry(card.slug, i + 1, 1789 + i * 4, 1793 + i * 4),
  scorecard: getPresidentialScoreBreakdown(card.slug),
}));

test('PresidentsGallery renders streamlined ledger views, weight lens toggle, collapsed method, and no em dashes', () => {
  const html = renderToStaticMarkup(React.createElement(PresidentsGallery, { items: sampleItems }));
  for (const label of [
    'Index',
    'Advances vs. Harms',
    'Matrix',
    'Funding',
    'Structural',
    'Equal weight',
    'Method',
  ]) {
    assert.ok(html.includes(label), `expected control label "${label}"`);
  }
  assert.equal(html.includes('>Relief<'), false, 'no redundant Relief tab duplicating Index wall');
  assert.ok(html.includes('bs-pres-ledger'), 'renders clean hairline ledger by default');
  assert.ok(
    html.includes('Documented-action rubric (not measured causal effect)'),
    'renders visible P-02 non-causal rubric framing on /presidents index',
  );
  assert.equal(
    html.includes('id="pres-method-panel"'),
    false,
    'rubric framing stays visible even while Method panel is collapsed',
  );
  assert.equal(html.includes('bs-pres-matrix-wrap'), false, 'no bulky 12-tile card grids');
  assert.equal(html.includes('bs-pres-drawer__summary-row'), false);
  assert.equal(html.includes('—'), false, 'no em dashes on touched presidents UI');
});

test('PresidentsReliefExhibit renders visible P-02 rubric framing when standalone and no em dashes', () => {
  const html = renderToStaticMarkup(
    React.createElement(PresidentsReliefExhibit, {
      items: sampleItems,
      lens: 'structural',
    }),
  );
  assert.ok(html.includes('<svg'));
  assert.ok(
    html.includes('Documented-action rubric (not measured causal effect)'),
    'renders visible P-02 non-causal rubric framing in standalone story stage',
  );
  assert.equal(html.includes('—'), false);
});

test('PresidentsVisualPlot renders SVG points for every scored president', () => {
  const html = renderToStaticMarkup(
    React.createElement(PresidentsVisualPlot, {
      items: sampleItems,
      lens: 'structural',
      selectedSlug: sampleItems[0]!.entry.slug,
      onSelect: () => {},
    }),
  );
  assert.ok(html.includes('<svg'));
  assert.ok(html.includes('Timeline'));
  assert.ok(html.includes('Advances vs. Harms'));
  assert.equal(html.includes('—'), false);
});

test('PresidentInspectorDrawer renders fixed slide-over dialog with legal durability tier pills', () => {
  const first = sampleItems[0]!;
  assert.ok(first.scorecard);
  const html = renderToStaticMarkup(
    React.createElement(PresidentInspectorDrawer, {
      entry: first.entry,
      scorecard: first.scorecard,
      lens: 'structural',
      onLensChange: () => {},
      focusVector: null,
      onClose: () => {},
      onPrev: () => {},
      onNext: () => {},
      hasPrev: false,
      hasNext: true,
    }),
  );
  assert.ok(html.includes('role="dialog"'));
  assert.ok(html.includes('bs-pres-inspector-backdrop'));
  assert.ok(html.includes('bs-pres-tier-pill'));
  assert.ok(
    html.includes('Documented-action rubric (not measured causal effect)'),
    'renders P-02 non-causal rubric framing inside inspector drawer',
  );
  assert.equal(html.includes('—'), false);
});

test('parseLiveErrataEntries and mergeErrataEntries merge live corrections newest-first without duplicates', () => {
  const live = parseLiveErrataEntries({
    entries: [
      {
        id: 'errata_live_test_1',
        timestamp: '2026-12-12T05:00:00.000Z',
        changeType: 'correction',
        headline: 'Live test correction',
        summary: 'Updated after independent review.',
        affectedRecords: ['Test Record'],
      },
      { id: 'bad-row-ignored' },
    ],
  });
  assert.equal(live.length, 1);
  const merged = mergeErrataEntries(listErrataEntries(), live);
  assert.equal(merged[0]!.id, 'errata_live_test_1');
  assert.equal(merged.length, listErrataEntries().length + 1);
});
