/**
 * The law entry on the shared record anatomy, rendered from real seed data. The map hand-off runs
 * through the real `buildLensHandoff` guard, so a reason that drifts into implying cause throws
 * here rather than in production.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LawRecordView } from './LawRecordView';
import { buildLawDetailViewModel, type LawDetailViewModel } from '../law-view-model';
import { seedLegalCatalog } from '../../../lib/legal/public-source';

const source = seedLegalCatalog();

function okViewFor(slug: string): Extract<LawDetailViewModel, { kind: 'ok' }> {
  const view = buildLawDetailViewModel(slug, source);
  assert.equal(view.kind, 'ok', `expected seed row for slug "${slug}"`);
  if (view.kind !== 'ok') throw new Error('unreachable');
  return view;
}

/** The map action's href and label: the label must name exactly the filter the href applies. */
function mapAction(html: string): { readonly href: string; readonly label: string } | undefined {
  const match =
    /<a class="[^"]*" href="(\/archive[^"]*)"[^>]*>(?:<svg[^]*?<\/svg>)?<span>([^<]*on the map)<\/span><\/a>/.exec(
      html,
    );
  return match ? { href: match[1]!.replaceAll('&amp;', '&'), label: match[2]! } : undefined;
}

test('a state law opens its state and decade, and the label says exactly that', () => {
  const html = renderToStaticMarkup(<LawRecordView {...okViewFor('georgia-sb202-2021')} />);
  const action = mapAction(html);
  assert.ok(action);
  assert.match(action.href, /(^|[?&])state=GA(&|$)/);
  assert.match(action.href, /(^|[?&])era=2020s(&|$)/);
  assert.equal(action.label, 'Georgia records from the 2020s on the map');
  // The law itself is not on the map, and no caption claims a filter the link does not apply.
  assert.doesNotMatch(html, />Open on the map</);
  assert.doesNotMatch(html, /Same jurisdiction/);
});

test('a federal law opens its decade only, and never claims a jurisdiction filter', () => {
  const html = renderToStaticMarkup(<LawRecordView {...okViewFor('civil-rights-act-1964')} />);
  const action = mapAction(html);
  assert.ok(action);
  assert.doesNotMatch(action.href, /state=/);
  assert.match(action.href, /(^|[?&])era=1960s(&|$)/);
  assert.equal(action.label, 'Records from the 1960s on the map');
});

test('a federal law with no effectiveYear has nothing to narrow on, so no map action', () => {
  const view = okViewFor('civil-rights-act-1964');
  const { effectiveYear: _effectiveYear, ...undated } = view.snapshot;
  const html = renderToStaticMarkup(<LawRecordView {...view} snapshot={undated} />);
  assert.equal(mapAction(html), undefined);
});

test('record dates print in one long format, never as ISO days', () => {
  const html = renderToStaticMarkup(<LawRecordView {...okViewFor('civil-rights-act-1964')} />);
  assert.doesNotMatch(html, />\d{4}-\d{2}-\d{2}</);
  assert.match(html, /<time>[A-Z][a-z]+ \d{1,2}, \d{4}<\/time>/);
});

test('the rights rows are outside links, marked as such, the whole row the target', () => {
  const html = renderToStaticMarkup(<LawRecordView {...okViewFor('fair-housing-act-1968')} />);
  assert.match(
    html,
    /<a class="bs-ledger-link" href="https:[^"]+" rel="noopener noreferrer"><span class="bs-ledger-title">[^<]+<svg[^>]*aria-hidden="true"/,
  );
});

test('the hand-off refuses a reason string implying causation', async () => {
  const { buildLensHandoff, CausalReasonStringError } =
    await import('../../../lib/map-experience/lens-handoff');
  assert.throws(
    () => buildLensHandoff({ state: 'GA' }, 'Records here because this law passed'),
    CausalReasonStringError,
  );
});

test('a law takes the record anatomy: caption, facts, numbered sources, record file', () => {
  const html = renderToStaticMarkup(<LawRecordView {...okViewFor('civil-rights-act-1964')} />);
  assert.match(html, /<h1 id="record-title" class="bs-bento__title">/);
  assert.match(html, /class="bs-kicker bs-dossier-fact__label"[^>]*>[^]*?<span>Where<\/span>/);
  assert.match(html, /class="bs-kicker bs-dossier-fact__label"[^>]*>[^]*?<span>When<\/span>/);
  assert.match(html, /class="bs-kicker bs-dossier-fact__label"[^>]*>[^]*?<span>Evidence<\/span>/);
  assert.match(html, /<ol class="ds-evidence">/);
  assert.match(html, /Archival file/);
  // The disclaimer is a plain line in the rights beat, not a warning box.
  assert.doesNotMatch(html, /ds-notice--warning/);
  // A license tag reads as words, never as the raw token.
  assert.doesNotMatch(html, /public-domain/);
});

test('prev/next walk the catalog order', () => {
  const view = okViewFor('civil-rights-act-1964');
  const html = renderToStaticMarkup(<LawRecordView {...view} />);
  assert.ok(view.previous || view.next, 'the seed law sits inside the catalog order');
  if (view.previous)
    assert.match(
      html,
      new RegExp(
        `href="/law/${view.previous.slug}"[^>]*rel="prev"|rel="prev"[^>]*href="/law/${view.previous.slug}"`,
      ),
    );
  if (view.next)
    assert.match(
      html,
      new RegExp(
        `href="/law/${view.next.slug}"[^>]*rel="next"|rel="next"[^>]*href="/law/${view.next.slug}"`,
      ),
    );
});

test('no map plate and no camera move: a law has a jurisdiction, not a location', () => {
  const html = renderToStaticMarkup(<LawRecordView {...okViewFor('civil-rights-act-1964')} />);
  assert.doesNotMatch(html, /ds-record-map|mapmoment|data-moment-open/i);
});

test('the standing beat shows with a standing sentence or today paragraphs, the disclaimer once', () => {
  const view = okViewFor('fair-housing-act-1968');
  // The seed page now carries its own standing and today text; start from a page without them.
  const { standing: _standing, today: _today, ...base } = view.explainer!;
  const count = (html: string) => html.split('not legal advice').length - 1;
  const render = (explainer: NonNullable<typeof view.explainer>, snapshot = view.snapshot) =>
    renderToStaticMarkup(<LawRecordView {...view} snapshot={snapshot} explainer={explainer} />);

  const plain = render(base);
  assert.doesNotMatch(plain, /id="today"/);
  assert.equal(count(plain), 1);

  const standingOnly = render({ ...base, standing: 'Section 3 was amended in 1988.' });
  assert.match(standingOnly, /id="today"/);
  assert.match(standingOnly, /Where it stands today/);
  assert.match(standingOnly, /Section 3 was amended in 1988\./);
  assert.ok(standingOnly.indexOf('id="today"') > standingOnly.indexOf('id="why"'));
  assert.ok(standingOnly.indexOf('id="today"') < standingOnly.indexOf('id="rights"'));
  assert.equal(count(standingOnly), 1);

  const both = render({ ...base, standing: 'Amended in 1988.', today: ['Still enforced today.'] });
  assert.ok(both.indexOf('Amended in 1988.') < both.indexOf('Still enforced today.'));
  assert.equal(count(both), 1);

  const noRights = render({ ...base, today: ['Still enforced today.'], rightsToday: [] });
  assert.doesNotMatch(noRights, /id="rights"/);
  assert.equal(count(noRights), 1);

  const rightsOnly = render(base);
  assert.match(rightsOnly, /id="rights"/);
  assert.equal(count(rightsOnly), 1);

  const neither = render({ ...base, rightsToday: [] });
  assert.doesNotMatch(neither, /id="rights"/);
  assert.doesNotMatch(neither, /id="today"/);
  assert.equal(count(neither), 1);
  assert.ok(neither.indexOf('not legal advice') > neither.indexOf('id="why"'));
});

test('a historical proceeding says how it ended, with no status and no effect date', () => {
  const view = okViewFor('fair-housing-act-1968');
  const snapshot = {
    ...view.snapshot,
    kind: 'historical-proceeding' as const,
    lawStatus: 'historical' as const,
  };
  const html = renderToStaticMarkup(
    <LawRecordView
      {...view}
      snapshot={snapshot}
      explainer={{ ...view.explainer!, standing: 'He was returned in 1851.', rightsToday: [] }}
    />,
  );
  assert.match(html, /Historical proceeding/);
  assert.match(html, /How it ended/);
  assert.doesNotMatch(html, /Where it stands today/);
  assert.doesNotMatch(html, /Historical<\/|>Historical</);
  assert.doesNotMatch(html, /Took effect|Decided|Applies (nationwide|statewide)/);
  assert.equal(html.split('not legal advice').length - 1, 1);
});

test('a case reads as decided in a federal or state court', () => {
  const view = okViewFor('fair-housing-act-1968');
  const html = renderToStaticMarkup(
    <LawRecordView {...view} snapshot={{ ...view.snapshot, kind: 'landmark-case' }} />,
  );
  assert.match(html, /Federal court/);
  assert.match(html, /Decided/);
  assert.doesNotMatch(html, /Took effect/);
});
