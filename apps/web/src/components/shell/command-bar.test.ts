import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { NAV_SECTIONS, navSectionFor } from '../../lib/nav/destination-registry';

const here = dirname(fileURLToPath(import.meta.url));
const read = (file: string) => readFileSync(join(here, file), 'utf8');

test('the shared menu sections are the four pillars plus quiet standalone Memorial, in order, with no About in header', () => {
  assert.deepEqual(
    NAV_SECTIONS.map((tab) => tab.label),
    ['Explore', 'Reference', 'Data', 'Read', 'Memorial'],
  );
  assert.deepEqual(
    NAV_SECTIONS.map((tab) => tab.href),
    ['/archive', '/law', '/data', '/stories', '/memorial'],
  );
  assert.equal(
    NAV_SECTIONS.some((tab) => tab.href === '/about'),
    false,
    'About belongs in Footer and PhoneMenuSheet, not top desktop header',
  );
});

test('routes resolve to Explore, Reference, Data, Read, or Memorial; trust and policy leave top pillars unhighlighted', () => {
  const currentTabFor = (path: string) => navSectionFor(path)?.href ?? null;
  assert.equal(currentTabFor('/'), null);
  assert.equal(currentTabFor('/near'), '/archive');
  assert.equal(currentTabFor('/archive'), '/archive');
  assert.equal(currentTabFor('/entity/abc'), '/archive');
  assert.equal(currentTabFor('/place/abc'), '/archive');
  assert.equal(currentTabFor('/invention/abc'), '/archive');
  assert.equal(currentTabFor('/law'), '/law');
  assert.equal(currentTabFor('/law/fair-housing-act-1968'), '/law');
  assert.equal(currentTabFor('/books'), '/law');
  assert.equal(currentTabFor('/books/beloved'), '/law');
  assert.equal(currentTabFor('/data'), '/data');
  assert.equal(currentTabFor('/data/D-09'), '/data');
  assert.equal(currentTabFor('/presidents'), '/data');
  assert.equal(currentTabFor('/presidents/abraham-lincoln'), '/data');
  assert.equal(currentTabFor('/lives'), '/data');
  assert.equal(currentTabFor('/lives/explorer'), '/data');
  assert.equal(currentTabFor('/stories'), '/stories');
  assert.equal(currentTabFor('/stories/the-count'), '/stories');
  assert.equal(currentTabFor('/authors/neo'), '/stories');
  assert.equal(currentTabFor('/memorial'), '/memorial');
  assert.equal(currentTabFor('/about'), null);
  assert.equal(currentTabFor('/faq'), null);
  assert.equal(currentTabFor('/methodology'), null);
  assert.equal(currentTabFor('/support'), null);
  assert.equal(currentTabFor('/privacy'), null);
});

test('the menu and the sheet read the registry, not literal hrefs, and CommandBar omits duplicate Contact', () => {
  assert.match(read('PrimaryMenu.tsx'), /NAV_SECTIONS/);
  assert.match(read('PhoneMenuSheet.tsx'), /NAV_SECTIONS/);
  assert.match(read('PhoneMenuSheet.tsx'), /phoneSupportingColumns/);
  assert.match(read('PhoneMenuSheet.tsx'), /policyLinks/);
  assert.doesNotMatch(
    read('CommandBar.tsx'),
    /ds-bar__contact|href="\/support"/,
    'Support/Contact lives in Footer and PhoneMenuSheet, not duplicated in CommandBar tools',
  );
  for (const file of ['CommandBar.tsx', 'PrimaryMenu.tsx', 'PhoneMenuSheet.tsx']) {
    // A literal destination href is a second registry waiting to drift from the first.
    assert.doesNotMatch(
      read(file),
      /href="\/(?:archive|explore|records|stories|data|law|books|presidents|lives|memorial|about|support|corrections|submit|privacy|terms)"/,
    );
  }
});

test('a panel is a disclosure: a real button, a plain list of links, no role=menu', () => {
  const source = read('PrimaryMenu.tsx');
  assert.match(source, /<button[\s\S]*aria-expanded=\{open\}[\s\S]*aria-controls=\{panelId\}/);
  assert.match(source, /<ul id=\{panelId\}/);
  assert.doesNotMatch(source, /role="menu"|role="menuitem"/);
  assert.match(source, /'Escape'/);
  assert.match(read('PhoneMenuSheet.tsx'), /showModal\(\)/);
  const css = read('command-bar.css');
  assert.match(css, /\.ds-menu__panel a \{[^}]*min-height:\s*2\.75rem/s);
  assert.match(
    css,
    /prefers-reduced-motion: reduce\) \{\s*\.ds-menu__panel \{\s*transition:\s*none/,
  );
});

test('the header has one search field and no floating island, pill track or Rooms menu', () => {
  const source = read('CommandBar.tsx');
  const css = read('command-bar.css');
  assert.equal(source.match(/<CommandBarSearch\b/g)?.length, 1);
  assert.doesNotMatch(source, /onOpenPalette \?/, 'the palette never replaces the search field');
  assert.doesNotMatch(source, /RoomsMenu|RoomsList|ds-bar__modes/);
  assert.match(source, /<PrimaryMenu\b/);
  // Home is the lockup, never a tab.
  assert.match(source, /ds-bar__brand[\s\S]*href="\/"/);
  // Flush and full bleed: fixed to the top edge on the ink ground, no inset or radius; the search
  // stays on the fixed ink ground so the typeahead dropdown harmonizes with the Obsidian header.
  assert.match(css, /\.ds-bar \{[^}]*top:\s*0;[^}]*left:\s*0;/s);
  assert.match(source, /className=\{cx\('ds-bar', className\)\}\s*data-ground="ink"/);
  assert.match(read('CommandBarSearch.tsx'), /data-ground="ink"/);
  assert.doesNotMatch(css, /\.ds-bar \{[^}]*border-radius/s);
});

test('below 48rem one sticky header keeps the menu and search within reach', () => {
  const css = read('command-bar.css');
  const phone = css.slice(css.indexOf('@media (max-width: 47.9375rem)'));
  assert.match(phone, /\.ds-bar \{\s*position:\s*sticky/);
  assert.match(phone, /\.ds-bar__tabs \{\s*display:\s*none/);
  assert.match(
    phone,
    /\.ds-bar\[data-search-open\] \.ds-bar__search-region \{[^}]*position:\s*fixed/s,
  );
  assert.match(read('CommandBar.tsx'), /<PhoneMenuSheet\b/);
  assert.doesNotMatch(read('CommandBar.tsx'), /PhoneTabBar|ds-tabbar/);
  assert.match(css, /\.ds-menu-sheet__link,\s*\.ds-menu-sheet__solo \{[^}]*min-height:\s*44px/s);
});

test('the phone and desktop menus share link typography and mark the current page', () => {
  const css = read('command-bar.css');
  assert.match(
    css,
    /\.ds-menu__panel a,\s*\.ds-menu-sheet__link,\s*\.ds-menu-sheet__solo \{[^}]*font-size: var\(--ds-text-body-sm\)/s,
  );
  for (const file of ['PhoneMenuSheet.tsx', 'PrimaryMenu.tsx']) {
    assert.match(read(file), /aria-current=/);
  }
});
