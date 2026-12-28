import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  FISCAL_REGIMES,
  formatUsdCompact,
  getPresidentialFiscalLedger,
  listModernComparableAdministrations,
} from '@repo/domain/presidents';
import type { PresidentialContextEntry } from '../../lib/presidents/presidential-context';
import { PresidentialProfileVectors } from './PresidentialProfileVectors';
import { PresidentsFundingLedger } from './PresidentsFundingLedger';

function makeEntry(
  slug: string,
  title: string,
  position: number,
  start: number,
  end: number,
): PresidentialContextEntry {
  return {
    id: `pres-${slug}`,
    slug,
    href: `/presidents/${slug}`,
    title,
    position,
    positionLabel: `#${position}`,
    eraLabel: `${start}-${end}`,
    termStart: start,
    termEnd: end,
    summary: `Summary for ${title}.`,
    referenceCount: 12,
    enslavementStanding: 'not_stated',
    enslavementNote: '',
    vectors: [],
    keyActs: [],
  };
}

test('PresidentialProfileVectors renders visible P-02 rubric framing and @repo/domain/presidents fiscal ledger', () => {
  const bidenEntry = makeEntry('joe-biden', 'Joe Biden', 46, 2021, 2025);
  const bidenFiscal = getPresidentialFiscalLedger('joe-biden');
  assert.ok(bidenFiscal);
  assert.ok(bidenFiscal.annualizedNcsesRealUsd);
  assert.ok(bidenFiscal.annualizedEdBaselineRealUsd);

  const html = renderToStaticMarkup(
    React.createElement(PresidentialProfileVectors, { entry: bidenEntry }),
  );
  assert.ok(
    html.includes('Documented official actions (not measured economic outcomes)'),
    'renders visible P-02 non-causal rubric label on president profile scorecard',
  );
  assert.ok(html.includes(bidenFiscal.regimeMeta.badgeLabel.replace(/&/g, '&amp;')));
  assert.ok(html.includes(formatUsdCompact(bidenFiscal.annualizedNcsesRealUsd)));
  assert.ok(html.includes(formatUsdCompact(bidenFiscal.annualizedEdBaselineRealUsd)));
  assert.ok(html.includes(formatUsdCompact(bidenFiscal.isolatedEmergencyRealUsd)));
  assert.ok(html.includes(formatUsdCompact(bidenFiscal.isolatedDebtDischargeRealUsd)));
  assert.equal(html.includes('—'), false, 'no em dashes on president profile scorecard');
});

test('PresidentialProfileVectors renders period-honest non-dollar regime for pre-emancipation presidents', () => {
  const washingtonEntry = makeEntry('george-washington', 'George Washington', 1, 1789, 1797);
  const washingtonFiscal = getPresidentialFiscalLedger('george-washington');
  assert.ok(washingtonFiscal);
  assert.equal(washingtonFiscal.regimeMeta.allowsDollarComparison, false);

  const html = renderToStaticMarkup(
    React.createElement(PresidentialProfileVectors, { entry: washingtonEntry }),
  );
  assert.ok(html.includes('Documented official actions (not measured economic outcomes)'));
  assert.ok(html.includes(washingtonFiscal.regimeMeta.badgeLabel));
  assert.equal(html.includes('Multi-agency S&amp;E obligations'), false);
  assert.equal(html.includes('—'), false);
});

test('PresidentsFundingLedger consumes @repo/domain/presidents exports cleanly with zero em dashes', () => {
  const comparable = listModernComparableAdministrations();
  assert.ok(comparable.length >= 4);

  const html = renderToStaticMarkup(React.createElement(PresidentsFundingLedger));
  assert.ok(html.includes('bs-pres-funding__table-wrap'), 'keeps desktop funding table intact');
  assert.ok(html.includes('bs-pres-funding__cards'), 'renders stacked mobile funding cards');
  assert.ok(html.includes('bs-pres-funding__card-grid'), 'renders 2-column mobile metric grid');
  assert.ok(html.includes('bs-pres-funding__card-note'), 'renders full-width attribution note');
  for (const row of comparable) {
    assert.ok(html.includes(row.label), `expected administration "${row.label}"`);
    assert.ok(html.includes(formatUsdCompact(row.annualizedNcsesRealUsd)));
  }
  for (const regime of Object.values(FISCAL_REGIMES)) {
    assert.ok(html.includes(regime.span), `expected fiscal regime span "${regime.span}"`);
  }
  assert.equal(html.includes('—'), false, 'no em dashes in funding ledger');
});
