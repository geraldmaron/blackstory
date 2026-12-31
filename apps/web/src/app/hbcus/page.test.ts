import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import HbcusPage from './page';

test('HbcusPage renders accessible search input wired to q and links to /presidents?view=funding', async () => {
  const element = await HbcusPage({
    searchParams: Promise.resolve({ state: 'al', q: 'tuskegee' }),
  });
  const html = renderToStaticMarkup(element);

  assert.ok(html.includes('role="search"'), 'expected search form landmark');
  assert.ok(html.includes('name="q"'), 'expected q search input');
  assert.ok(html.includes('value="tuskegee"'), 'expected query value preserved in input');
  assert.ok(html.includes('name="state"'), 'expected hidden state input to preserve active state');
  assert.ok(html.includes('value="AL"'), 'expected normalized active state');
  assert.ok(
    html.includes('href="/presidents?view=funding"'),
    'expected funding ledger link to target /presidents?view=funding',
  );
  assert.ok(
    html.includes('class="bs-folio"'),
    'expected paper body wrapped in .bs-folio for dark-theme token isolation',
  );
  assert.ok(
    html.includes('class="ds-button"'),
    'expected opener links to use .ds-button for dark-obsidian contrast',
  );
  assert.ok(html.includes('Tuskegee University'), 'expected Tuskegee University match');
  assert.equal(html.includes('—'), false, 'expected no em dashes on /hbcus');
});

test('HbcusPage safely handles repeated string[] query parameters', async () => {
  const element = await HbcusPage({
    searchParams: Promise.resolve({ state: ['al', 'ga'], q: ['tuskegee', 'howard'] }),
  });
  const html = renderToStaticMarkup(element);
  assert.ok(html.includes('value="tuskegee"'));
  assert.ok(html.includes('value="AL"'));
  assert.ok(html.includes('Tuskegee University'));
});

test('HbcusPage preserves q across state filter links and shows an empty state when nothing matches', async () => {
  const element = await HbcusPage({
    searchParams: Promise.resolve({ q: 'nonexistent-school-xyz' }),
  });
  const html = renderToStaticMarkup(element);

  assert.ok(
    html.includes('q=nonexistent-school-xyz'),
    'expected state chips to preserve the active query',
  );
  assert.ok(html.includes('No HBCUs matched'), 'expected clear empty state message');
});
