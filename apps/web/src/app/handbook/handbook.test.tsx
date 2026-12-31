import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  BASELINE_FACTS,
  DISCUSSION_BRIEFS,
  PLACE_CHECKS,
  RECORD_CHECKS,
} from '@repo/domain/handbook-facts';
import { webHrefForHandbookRoute } from './HandbookClient';
import HandbookPage, { metadata } from './page';

void React;

test('HandbookPage renders all four canonical sections without em dashes, /memorial links, or /data?topic= links', () => {
  const html = renderToStaticMarkup(<HandbookPage />);

  assert.ok(html.includes('id="ask-and-check"'));
  assert.ok(html.includes('id="discussion-briefs"'));
  assert.ok(html.includes('id="curated-facts"'));
  assert.ok(html.includes('id="place-checks"'));
  assert.ok(html.includes(`Showing ${RECORD_CHECKS.length} of ${RECORD_CHECKS.length} checks`));
  assert.ok(
    html.includes(`Showing ${DISCUSSION_BRIEFS.length} of ${DISCUSSION_BRIEFS.length} briefs`),
  );
  assert.ok(html.includes(`Showing ${BASELINE_FACTS.length} of ${BASELINE_FACTS.length} facts`));
  assert.ok(html.includes(`${PLACE_CHECKS.length} self-paced prompts`));
  assert.ok(html.includes('What this does not prove:'));
  assert.ok(html.includes('/receipt-card?type=handbook&amp;id='));
  assert.equal(html.includes('href="/memorial'), false, 'must not link to /memorial');
  assert.equal(html.includes('href="/data?topic='), false, 'must normalize /data?topic= links');
  assert.equal(html.includes('—'), false, 'must not contain em dashes');
});

test('Handbook metadata carries absolute canonical and /receipt-card Open Graph image', () => {
  assert.equal(typeof metadata.alternates?.canonical, 'string');
  assert.ok(String(metadata.alternates?.canonical).endsWith('/handbook'));
  const ogImages = metadata.openGraph?.images as { url: string }[] | undefined;
  assert.ok(ogImages && ogImages.length === 1);
  assert.ok(ogImages[0]!.url.includes('/receipt-card?type=handbook'));
});

test('webHrefForHandbookRoute normalizes /data?topic= and blocks /memorial', () => {
  assert.equal(webHrefForHandbookRoute('/data?topic=Wealth'), '/data');
  assert.equal(
    webHrefForHandbookRoute('/law/voting-rights-act-1965'),
    '/law/voting-rights-act-1965',
  );
  assert.equal(webHrefForHandbookRoute('/memorial'), undefined);
  assert.equal(webHrefForHandbookRoute('/memorial/emmett-till'), undefined);
  assert.equal(webHrefForHandbookRoute('https://evil.example'), undefined);
});
