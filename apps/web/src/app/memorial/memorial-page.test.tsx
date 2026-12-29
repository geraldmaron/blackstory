/**
 * Contract tests for the still, zero-gimmick Memorial ledger (`/memorial`).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  MEMORIAL_ENTRIES,
  memorialEntriesAlphabetical,
  memorialEntriesByInitial,
  memorialNameInitial,
} from '../../components/patterns/memorial-wall/memorial-names';
import { MEMORIAL_ENTITY_LINKS } from '../../components/patterns/memorial-wall/memorial-entity-links';

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MEMORIAL_LIST_NOTE } from './memorial-copy';
import { MemorialSections } from './MemorialSections';
import MemorialPage from './page';

const here = dirname(fileURLToPath(import.meta.url));

test('the memorial renders as a still matte ledger with zero counters or spotlight gimmicks', () => {
  const pageSource = readFileSync(join(here, 'page.tsx'), 'utf8');
  const sectionsSource = readFileSync(join(here, 'MemorialSections.tsx'), 'utf8');
  assert.match(pageSource, /className="bs-memorial"/);
  assert.match(pageSource, /data-quiet=""/);
  assert.match(pageSource, /<MemorialSections/);
  assert.match(sectionsSource, /<h1[^>]*>[\s\S]*?Memorial[\s\S]*?<\/h1>/);
  assert.doesNotMatch(
    pageSource,
    /CandlelightStoneWall|MemorialWallSection|reading-page\.css|PageFrame|WalkOffRamp|NightHold|memorial\.css/,
  );
  assert.doesNotMatch(sectionsSource, /Hold a light|Shine a light|bs-stone-wall__lamp/);
  assert.doesNotMatch(pageSource, /MEMORIAL_NAMES\.length|names held in remembrance/);
});

test('memorial entry list preserves composite person identity and sorts alphabetically', () => {
  const sorted = memorialEntriesAlphabetical();
  assert.equal(sorted.length, MEMORIAL_ENTRIES.length);
  assert.ok(sorted.some((e) => e.name === 'Trayvon Martin'));
  // Both Calvin McDowell victims (1891 SC + 1892 Memphis) are present.
  assert.equal(sorted.filter((e) => e.name === 'Calvin McDowell').length, 2);
  // Single-token enslaved-era victims are preserved.
  assert.ok(sorted.some((e) => e.name === 'Anthony' && e.year === 1854));
  // No misdated 2013 Ta'Kiya Young duplicate.
  assert.equal(sorted.filter((e) => /ta.kiya young/i.test(e.name)).length, 1);
  for (let i = 1; i < sorted.length; i += 1) {
    assert.ok(
      sorted[i - 1]!.name.localeCompare(sorted[i]!.name, 'en', { sensitivity: 'base' }) <= 0,
    );
  }
});

test('memorial entry grouping keeps every person entry exactly once, in order', () => {
  const groups = memorialEntriesByInitial();
  const flattened = groups.flatMap((group) => group.entries);
  assert.equal(flattened.length, MEMORIAL_ENTRIES.length);
  assert.equal(new Set(flattened.map((e) => e.id)).size, MEMORIAL_ENTRIES.length);
});

test('memorial name initial ignores leading punctuation and diacritics', () => {
  assert.equal(memorialNameInitial('"General" Lee'), 'G');
  assert.equal(memorialNameInitial('Ahmaud Arbery'), 'A');
  assert.equal(memorialNameInitial('Élan Doe'), 'E');
});

test('memorial sections render full list anchor, unified support contact, and no em dashes in copy', () => {
  const sections = readFileSync(join(here, 'MemorialSections.tsx'), 'utf8');
  const copy = readFileSync(join(here, 'memorial-copy.ts'), 'utf8');
  const mobileCopy = readFileSync(
    join(here, '../../../../mobile/src/features/memorial/memorial-copy.ts'),
    'utf8',
  );
  assert.match(sections, /id="memorial-names"/);
  assert.match(sections, /memorialEntriesByInitial/);
  assert.doesNotMatch(copy, /\u2014/);
  assert.doesNotMatch(sections, /\u2014/);
  assert.doesNotMatch(mobileCopy, /\u2014/);
  assert.doesNotMatch(copy, /me@geralddagher\.com|CORRECTIONS_CONTACT/);
  assert.match(copy, /SUPPORT_CONTACT/);
  assert.match(MEMORIAL_LIST_NOTE, /gerald@blackstory\.app/);
  assert.match(mobileCopy, /gerald@blackstory\.app/);
});

test('a name with a record is a link, a name without one is not, and the difference is stated', () => {
  const entries = memorialEntriesAlphabetical();
  const linked = entries[0]!;

  const withLink = renderToStaticMarkup(
    <MemorialSections entityLinksById={{ [linked.id]: 'ent_example_001' }} />,
  );
  assert.match(withLink, /<a[^>]+href="\/entity\/ent_example_001"[^>]*>/);
  assert.match(withLink, /their name is a link to it/);
  assert.match(withLink, /the name is written plainly/);
  assert.equal((withLink.match(/href="\/entity\//g) ?? []).length, 1);

  const withoutLinks = renderToStaticMarkup(<MemorialSections />);
  assert.doesNotMatch(withoutLinks, /href="\/entity\//);
  assert.doesNotMatch(withoutLinks, /their name is a link to it/);
});

test('MemorialPage wires all 54 unique composite-keyed entity links identically to mobile', () => {
  const html = renderToStaticMarkup(<MemorialPage />);
  const linkIds = Object.keys(MEMORIAL_ENTITY_LINKS);
  const entityIds = Object.values(MEMORIAL_ENTITY_LINKS);
  assert.equal((html.match(/href="\/entity\//g) ?? []).length, linkIds.length);
  assert.equal(linkIds.length, 54);
  assert.equal(new Set(entityIds).size, 54);
  assert.match(html, /their name is a link to it/);
  assert.match(html, /href="\/entity\/ent_trayvon_martin_001"/);
  assert.match(html, /href="\/entity\/ent_charles_brown_1957_001"/);
  assert.match(html, /href="\/entity\/ent_robert_johnson_1934_001"/);
  assert.match(html, /href="\/entity\/gap_addie_mae_collins"/);
  assert.doesNotMatch(html, /ent_james_west_001/);
  assert.doesNotMatch(html, /george-carter-usct-mount-vernon/);
  assert.doesNotMatch(html, /gus_roberson_clarkesville_georgia/);
});

test('every documented person is server-rendered under their letter with a find field and empty state', () => {
  const html = renderToStaticMarkup(<MemorialSections />);
  assert.equal((html.match(/bs-memorial-entry/g) ?? []).length, MEMORIAL_ENTRIES.length);
  assert.equal((html.match(/<h3 /g) ?? []).length, memorialEntriesByInitial().length);
  assert.match(html, /<label[^>]*for="memorial-find"[^>]*>Find a name<\/label>/);
  assert.match(html, /role="status" aria-live="polite"/);
  assert.match(html, /<nav[^>]*aria-label="Jump to a letter"/);
  assert.match(html, /id="memorial-names-empty" hidden=""/);
  assert.match(html, /Emmett Till<\/span><span class="bs-memorial-meta">1955/);
  assert.doesNotMatch(html, /\d,\d{3} names/);
});
