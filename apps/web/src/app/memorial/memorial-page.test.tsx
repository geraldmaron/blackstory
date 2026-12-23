/**
 * Contract tests for the ground-up Sacred Memorial (`/memorial`, P-01 Amendment).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  memorialNameInitial,
  memorialNamesAlphabetical,
  memorialNamesByInitial,
  MEMORIAL_NAMES,
} from '../../components/patterns/memorial-wall/memorial-names';

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemorialSections } from './MemorialSections';

const here = dirname(fileURLToPath(import.meta.url));

test('the memorial renders on the quiet sacred surface with the handwritten wall and zero counters', () => {
  const pageSource = readFileSync(join(here, 'page.tsx'), 'utf8');
  assert.match(pageSource, /className="bs-memorial"/);
  assert.match(pageSource, /data-quiet=""/);
  assert.match(pageSource, /<MemorialWallSection /);
  assert.match(pageSource, /<h1[^>]*>Memorial<\/h1>/);
  assert.doesNotMatch(
    pageSource,
    /reading-page\.css|PageFrame|WalkOffRamp|NightHold|memorial\.css/,
  );
  // P-01 binding: zero visible counters or score-like statistics
  assert.doesNotMatch(pageSource, /MEMORIAL_NAMES\.length|names held in remembrance/);
});

test('memorial name list is unique and alphabetical helper sorts', () => {
  assert.equal(new Set(MEMORIAL_NAMES).size, MEMORIAL_NAMES.length);
  const sorted = memorialNamesAlphabetical();
  assert.equal(sorted.length, MEMORIAL_NAMES.length);
  assert.ok(sorted.includes('Trayvon Martin'));
  for (let i = 1; i < sorted.length; i += 1) {
    assert.ok(sorted[i - 1]!.localeCompare(sorted[i]!, 'en', { sensitivity: 'base' }) <= 0);
  }
});

test('memorial name grouping keeps every name exactly once, in order', () => {
  const groups = memorialNamesByInitial();
  const flattened = groups.flatMap((group) => group.names);
  assert.equal(flattened.length, MEMORIAL_NAMES.length);
  assert.deepEqual(
    [...flattened].sort((a, b) => a.localeCompare(b, 'en')),
    [...MEMORIAL_NAMES].sort((a, b) => a.localeCompare(b, 'en')),
  );
});

test('memorial name initial ignores leading punctuation and diacritics', () => {
  assert.equal(memorialNameInitial('"General" Lee'), 'G');
  assert.equal(memorialNameInitial('Ahmaud Arbery'), 'A');
  assert.equal(memorialNameInitial('Élan Doe'), 'E');
});

test('memorial sections render full list anchor and no em dashes in copy', () => {
  const sections = readFileSync(join(here, 'MemorialSections.tsx'), 'utf8');
  const copy = readFileSync(join(here, 'memorial-copy.ts'), 'utf8');
  assert.match(sections, /id="memorial-names"/);
  assert.match(sections, /memorialNamesByInitial/);
  assert.doesNotMatch(copy, /\u2014/);
  assert.doesNotMatch(sections, /\u2014/);
  assert.doesNotMatch(copy, /me@geralddagher\.com/);
});

test('a name with a record is a link, a name without one is not, and the difference is stated', () => {
  const names = memorialNamesAlphabetical();
  const linked = names[0];
  assert.ok(linked, 'fixture needs at least one name');

  const withLink = renderToStaticMarkup(
    <MemorialSections entityLinksByName={{ [linked]: 'ent_example_001' }} />,
  );
  assert.match(withLink, /<a[^>]+href="\/entity\/ent_example_001"[^>]*>/);
  assert.match(withLink, /their name is a link to it/);
  assert.match(withLink, /the name is written plainly/);
  assert.equal((withLink.match(/href="\/entity\//g) ?? []).length, 1);

  const withoutLinks = renderToStaticMarkup(<MemorialSections />);
  assert.doesNotMatch(withoutLinks, /href="\/entity\//);
  assert.doesNotMatch(withoutLinks, /their name is a link to it/);
});

test('every name is server-rendered as a list entry under its letter, with a find field and empty state', () => {
  const html = renderToStaticMarkup(<MemorialSections />);
  assert.equal((html.match(/bs-memorial-entry/g) ?? []).length, MEMORIAL_NAMES.length);
  assert.equal((html.match(/<h3 /g) ?? []).length, memorialNamesByInitial().length);
  assert.match(html, /<label[^>]*for="memorial-find"[^>]*>Find a name<\/label>/);
  assert.match(html, /role="status" aria-live="polite"/);
  assert.match(html, /<nav[^>]*aria-label="Jump to a letter"/);
  assert.match(html, /id="memorial-names-empty" hidden=""/);
  assert.match(html, /Emmett Till<\/span><span class="bs-memorial-meta">1955/);
  assert.doesNotMatch(html, /\d,\d{3} names/);
});
