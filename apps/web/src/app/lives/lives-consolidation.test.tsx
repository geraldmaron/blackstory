/**
 * Consolidation contract for `/lives`: one route hosts the milestone reader and the regional
 * evidence appendix inside the Archive Paper `bs-folio` shell, with no legacy sub-routes.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LIVES_AREAS } from '@repo/domain/statistics/lives';
import { emptyLivesAreaBundle } from '../../lib/lives/lives-source';
import { LivesFolioTabs } from './LivesFolioTabs';

void React;

const here = dirname(fileURLToPath(import.meta.url));

test('retired /lives/explorer and /lives/[region] route directories are deleted', () => {
  assert.equal(existsSync(join(here, 'explorer/page.tsx')), false);
  assert.equal(existsSync(join(here, '[region]/page.tsx')), false);
});

test('LivesFolioTabs renders Guided reader and Appendix tabs inside the bs-folio shell without em dashes', () => {
  const html = renderToStaticMarkup(
    <LivesFolioTabs
      readerSlot={<p>Guided reader body</p>}
      areas={LIVES_AREAS.map((area) => ({
        slug: area.slug,
        bundle: emptyLivesAreaBundle(area),
        source: 'unpublished' as const,
      }))}
      frame={{ origin: 'https://blackstory.app', accessed: '2026-12-27T00:00:00.000Z' }}
    />,
  );
  assert.match(html, /role="tablist"/);
  assert.match(html, /Guided reader/);
  assert.match(html, /Appendix/);
  assert.match(html, /id="appendix"/);
  assert.match(html, /Evidence appendix/);
  assert.match(html, /Deep South/);
  assert.match(html, /Midwest/);
  assert.doesNotMatch(html, /—/);
});

test('/lives page and folio tabs avoid legacy PageFrame and TrustSheet wrappers', () => {
  const page = readFileSync(join(here, 'page.tsx'), 'utf8');
  const tabs = readFileSync(join(here, 'LivesFolioTabs.tsx'), 'utf8');
  assert.match(page, /className="bs-folio"/);
  assert.doesNotMatch(page, /PageFrame|TrustSheet|\/lives\/explorer/);
  assert.doesNotMatch(tabs, /PageFrame|TrustSheet|\/lives\/explorer|—/);
});
