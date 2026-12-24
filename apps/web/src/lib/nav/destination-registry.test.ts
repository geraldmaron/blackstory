/**
 * Destination registry coverage and room-parent tests.
 *
 * The coverage suite is the acceptance criterion "a registry test fails when a public route is
 * absent" and "a registry test fails when a public reading room, record class or utility route
 * has no card here". It reads the classified-route list from `surface-classes.ts` rather than
 * restating it, so adding a route to the site and forgetting the footer fails here.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CLASSIFIED_PATHS, ENDPOINT_ROUTES } from './surface-classes';
import {
  DESTINATION_GROUPS,
  BROWSE_GROUPS,
  allDestinations,
  browsableDestinations,
  cardTitleFor,
  destinationById,
  destinationFor,
  destinationsInGroup,
  footerColumns,
  NAV_SECTIONS,
  navSectionFor,
  parentPathFor,
} from './destination-registry';

describe('destination registry · coverage', () => {
  it('every classified public route has a registry entry', () => {
    const missing = CLASSIFIED_PATHS.filter((path) => destinationFor(path) === undefined);
    assert.deepEqual(
      missing,
      [],
      `these routes render chrome but are in no reader-facing list: ${missing.join(', ')}`,
    );
  });

  it('no registry entry points at an endpoint — those are redirects, not destinations', () => {
    const endpoints = new Set(ENDPOINT_ROUTES);
    for (const destination of allDestinations()) {
      assert.equal(
        endpoints.has(destination.path),
        false,
        `${destination.path} is an endpoint; linking it sends every reader through a redirect`,
      );
    }
  });

  it('every parent is itself a destination, so no breadcrumb step 404s', () => {
    for (const destination of allDestinations()) {
      if (destination.parent === null) continue;
      assert.notEqual(
        destinationFor(destination.parent),
        undefined,
        `${destination.path} claims parent ${destination.parent}, which is not a destination`,
      );
    }
  });

  it('the parent chain terminates at Explore from every destination', () => {
    for (const destination of allDestinations()) {
      let cursor: string | null = destination.path;
      let hops = 0;
      while (cursor !== null && cursor !== '/' && hops < 16) {
        cursor = parentPathFor(cursor);
        hops += 1;
      }
      assert.equal(cursor, '/', `${destination.path} does not resolve up to Explore`);
    }
  });

  it('the primary destinations parent to the front page, not to each other', () => {
    for (const path of ['/archive', '/stories', '/data', '/memorial']) {
      assert.equal(destinationFor(path)?.parent, '/', `${path} parents to the front page`);
    }
    // The map is a view of the Archive, not a destination beside it.
    assert.equal(destinationFor('/archive#map')?.parent, '/archive');
  });

  it('the lenses hang off the Archive, and the old addresses are not destinations', () => {
    for (const path of ['/explore', '/records', '/collections', '/rooms']) {
      assert.equal(destinationFor(path), undefined, `${path} redirects; it is not a destination`);
    }
    for (const path of ['/presidents', '/books', '/law']) {
      assert.equal(destinationFor(path)?.parent, '/archive', `${path} is an Archive lens`);
    }
    assert.equal(destinationFor('/lives')?.parent, '/data');
    for (const path of [
      '/faq',
      '/methodology',
      '/sources',
      '/errata',
      '/submit',
      '/corrections',
      '/support',
      '/privacy',
    ]) {
      assert.equal(destinationFor(path)?.parent, '/about', `${path} should hang off About`);
    }
    assert.equal(destinationFor('/about')?.parent, '/');
  });

  it('a record goes up to the catalog that lists it', () => {
    // An entity and a place both parent to the Archive. A breadcrumb states where a page SITS;
    // the way back to a map selection is return state, not hierarchy.
    assert.equal(parentPathFor('/entity/tulsa-greenwood'), '/archive');
    assert.equal(parentPathFor('/place/paul-laurence-dunbar-high-school'), '/archive');
    assert.equal(parentPathFor('/books/beloved'), '/books');
    assert.equal(parentPathFor('/law/plessy'), '/law');
    assert.equal(parentPathFor('/stories/redlining'), '/stories');
    assert.equal(parentPathFor('/presidents/abraham-lincoln'), '/presidents');
    assert.equal(parentPathFor('/corrections/status/ABC123'), '/corrections');
  });
});

describe('destination registry · card content', () => {
  it('every carded destination carries the kind tag and description a card needs', () => {
    for (const group of BROWSE_GROUPS) {
      const destinations = destinationsInGroup(group);
      assert.ok(destinations.length > 0, `group "${group}" would render an empty card grid`);
      for (const destination of destinations) {
        assert.ok(destination.kind, `${destination.path} has no kind`);
        assert.ok(destination.description, `${destination.path} has no card description`);
      }
    }
  });

  it('a card title may be a verb where the breadcrumb label cannot be', () => {
    assert.equal(cardTitleFor(destinationFor('/submit')!), 'Submit a lead');
    assert.equal(destinationFor('/submit')?.label, 'Submit', 'the crumb stays short');
    assert.equal(cardTitleFor(destinationFor('/stories')!), 'Reading');
  });

  it('every group in the type is a group the registry actually populates', () => {
    for (const group of DESTINATION_GROUPS) {
      assert.ok(destinationsInGroup(group).length > 0, `group "${group}" has no destinations`);
    }
  });
});

describe('destination registry · the footer is derived, not authored', () => {
  it('never links a redirect, which is the bug that made this derivation necessary', () => {
    const endpoints = new Set(ENDPOINT_ROUTES);
    for (const column of footerColumns()) {
      for (const item of column.items) {
        assert.equal(
          endpoints.has(item.href),
          false,
          `the footer links ${item.href}, which is a redirect — every page on the site would carry it`,
        );
      }
    }
  });

  it('the groups render in family order', () => {
    // Stories is not here: it is a product axis, and listing an axis as an ordinary row is
    // what made Records read as a supporting page.
    assert.deepEqual(
      destinationsInGroup('read').map((destination) => destination.path),
      ['/presidents', '/law', '/data', '/lives', '/books', '/memorial'],
    );
    assert.deepEqual(
      destinationsInGroup('check').map((destination) => destination.path),
      ['/about', '/faq', '/methodology', '/sources', '/errata'],
    );
    assert.deepEqual(
      destinationsInGroup('take-part').map((destination) => destination.path),
      ['/submit', '/corrections', '/support'],
    );
  });

  it('has four headed groups, and every browsable page is reachable from the footer', () => {
    const columns = footerColumns();
    assert.deepEqual(
      columns.map((column) => column.title),
      ['Archive', 'Reading and Data', 'About', 'Take part'],
    );
    assert.deepEqual(
      columns.map((column) => column.items.map((item) => item.href)),
      [
        ['/archive', '/law', '/books', '/presidents'],
        ['/stories', '/data', '/lives', '/memorial'],
        ['/about', '/faq', '/methodology', '/sources', '/errata'],
        ['/submit', '/corrections', '/support'],
      ],
    );
    const hrefs = columns.flatMap((column) => column.items.map((item) => item.href));
    for (const gone of ['/explore', '/records', '/collections', '/history', '/banned-books']) {
      assert.ok(!hrefs.includes(gone), `${gone} must not be linked`);
    }
    // The reachability rule: every browsable destination is in the footer (the menu repeats the
    // first and third groups, the palette is this same set).
    for (const { path } of browsableDestinations()) {
      assert.ok(hrefs.includes(path), `${path} missing from footer`);
    }
  });

  it('does not invent a second home lede', () => {
    const home = destinationFor('/');
    assert.ok(home);
    assert.equal(home.description, undefined);
    const map = destinationFor('/archive#map');
    assert.equal(map?.label, 'Atlas');
    assert.equal(map?.description, 'The map.');
    assert.equal(destinationFor('/archive')?.label, 'Archive');
  });

  it('ships banned books as a browsable room without listing /banned-books', () => {
    assert.equal(destinationFor('/books')?.browsable, true);
    assert.equal(destinationFor('/books')?.path, '/books');
    const hrefs = footerColumns().flatMap((column) => column.items.map((item) => item.href));
    assert.ok(hrefs.includes('/books'));
    assert.ok(!hrefs.includes('/banned-books'));
    assert.equal(destinationFor('/banned-books'), undefined);
  });

  it('lists every carded destination exactly once', () => {
    const hrefs = footerColumns().flatMap((column) => column.items.map((item) => item.href));
    assert.equal(new Set(hrefs).size, hrefs.length, 'a destination is listed twice in the footer');
    for (const group of BROWSE_GROUPS) {
      for (const destination of destinationsInGroup(group)) {
        assert.ok(
          hrefs.includes(destination.path),
          `${destination.path} is carded but not in the footer`,
        );
      }
    }
  });

  it('links only catalog destinations', () => {
    for (const column of footerColumns()) {
      for (const item of column.items) {
        const destination = destinationFor(item.href);
        assert.ok(destination, `${item.href} must be a catalog destination`);
        assert.ok(item.label.length > 0);
      }
    }
  });
});

describe('destination registry · id lookup', () => {
  it('resolves trust and read rooms by catalog id', () => {
    assert.equal(destinationById('how-it-works'), undefined);
    assert.equal(destinationById('about')?.path, '/about');
    assert.equal(destinationById('methodology')?.icon, 'methodology');
    assert.equal(destinationById('books')?.label, 'Banned books');
    assert.equal(destinationById('data')?.browsable, true);
    assert.equal(destinationById('lives')?.path, '/lives');
    assert.equal(destinationById('lives')?.family, 'read');
    assert.equal(destinationById('sources')?.path, '/sources');
    assert.equal(destinationById('sources')?.family, 'trust');
    assert.equal(destinationById('nope'), undefined);
  });
});

describe('destination registry · the main menu', () => {
  it('has four streamlined sections; panels hold the approved links, in order', () => {
    assert.deepEqual(
      NAV_SECTIONS.map((section) => [section.label, section.href, section.items.length]),
      [
        ['Archive', '/archive', 5],
        ['Reading', '/stories', 2],
        ['Memorial', '/memorial', 0],
        ['About', '/about', 6],
      ],
    );
    const panel = (id: string) =>
      NAV_SECTIONS.find((section) => section.id === id)!.items.map((item) => item.label);
    assert.deepEqual(panel('archive'), ['All records', 'Law', 'Banned books', 'Data', 'Lives']);
    assert.deepEqual(panel('stories'), ['Essays & chapters', 'Presidents']);
    assert.deepEqual(panel('about'), [
      'About BlackStory',
      'Methodology',
      'Questions',
      'Source library',
      'Errata',
      'Contact',
    ]);
  });

  it('every panel link is a destination', () => {
    for (const section of NAV_SECTIONS) {
      for (const item of section.items) {
        assert.ok(destinationFor(item.href), `${item.href} is not a destination`);
      }
    }
  });

  it('the current section is the page, a panel page or a child of either', () => {
    const at = (path: string) => navSectionFor(path)?.id ?? null;
    assert.equal(at('/'), null);
    assert.equal(at('/near'), 'archive');
    assert.equal(at('/archive'), 'archive');
    assert.equal(at('/law/plessy'), 'archive');
    assert.equal(at('/books/beloved'), 'archive');
    assert.equal(at('/data'), 'archive');
    assert.equal(at('/lives'), 'archive');
    assert.equal(at('/lives/explorer'), 'archive');
    assert.equal(at('/entity/abc'), 'archive');
    assert.equal(at('/place/abc'), 'archive');
    assert.equal(at('/stories/x'), 'stories');
    assert.equal(at('/presidents'), 'stories');
    assert.equal(at('/presidents/abraham-lincoln'), 'stories');
    assert.equal(at('/methodology'), 'about');
    assert.equal(at('/about'), 'about');
    assert.equal(at('/faq'), 'about');
    assert.equal(at('/errata'), 'about');
    assert.equal(at('/support'), 'about');
    assert.equal(at('/memorial'), 'memorial');
    assert.equal(at('/privacy'), null);
  });
});
