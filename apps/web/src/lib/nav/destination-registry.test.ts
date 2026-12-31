/**
 * Destination registry coverage, hierarchy, navigation, and footer tests.
 *
 * The coverage suite enforces that every classified public route in `surface-classes.ts` has a
 * registry entry, that the web registry reads directly from `@repo/public-contracts/destinations`
 * with zero path drift, and that Header, Phone Menu, and Footer share one four-pillar + quiet
 * Memorial + About + Take part hierarchy.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CLASSIFIED_PATHS, ENDPOINT_ROUTES } from './surface-classes';
import {
  BROWSE_GROUPS,
  DESTINATION_GROUPS,
  NAV_SECTIONS,
  allDestinations,
  browsableDestinations,
  cardTitleFor,
  destinationById,
  destinationFor,
  destinationsInGroup,
  footerColumns,
  navSectionFor,
  parentPathFor,
  phoneSupportingColumns,
  policyLinks,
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

  it('no registry entry points at an endpoint: those are redirects, not destinations', () => {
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

  it('the parent chain terminates at the door from every destination', () => {
    for (const destination of allDestinations()) {
      let cursor: string | null = destination.path;
      let hops = 0;
      while (cursor !== null && cursor !== '/' && hops < 16) {
        cursor = parentPathFor(cursor);
        hops += 1;
      }
      assert.equal(cursor, '/', `${destination.path} does not resolve up to the door`);
    }
  });

  it('the four pillars, Banned books, and Memorial parent to the front page without a dead /reference route', () => {
    for (const path of ['/archive', '/law', '/books', '/data', '/stories', '/memorial']) {
      assert.equal(destinationFor(path)?.parent, '/', `${path} parents to the front page`);
    }
    assert.equal(destinationFor('/reference'), undefined);
    // Explore sub-views hang off `/archive`.
    assert.equal(destinationFor('/archive#map')?.parent, '/archive');
    assert.equal(destinationFor('/near')?.parent, '/archive');
  });

  it('companion Data pages hang off /data, trust and forms hang off /about, and retired routes are absent', () => {
    for (const path of ['/explore', '/records', '/collections', '/rooms']) {
      assert.equal(destinationFor(path), undefined, `${path} redirects; it is not a destination`);
    }
    assert.equal(destinationFor('/presidents')?.parent, '/data');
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
      '/terms',
    ]) {
      assert.equal(destinationFor(path)?.parent, '/about', `${path} should hang off About`);
    }
    assert.equal(destinationFor('/about')?.parent, '/');
  });

  it('a record goes up to the catalog that lists it', () => {
    assert.equal(parentPathFor('/entity/tulsa-greenwood'), '/archive');
    assert.equal(parentPathFor('/place/paul-laurence-dunbar-high-school'), '/archive');
    assert.equal(parentPathFor('/invention/carbon-process'), '/archive');
    assert.equal(parentPathFor('/books/beloved'), '/books');
    assert.equal(parentPathFor('/law/plessy'), '/law');
    assert.equal(parentPathFor('/stories/redlining'), '/stories');
    assert.equal(parentPathFor('/presidents/abraham-lincoln'), '/presidents');
    assert.equal(parentPathFor('/data/D-09'), '/data');
    assert.equal(parentPathFor('/lives/explorer'), '/lives');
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
    assert.equal(cardTitleFor(destinationFor('/stories')!), 'Read');
  });

  it('every group in the type is a group the registry actually populates', () => {
    for (const group of DESTINATION_GROUPS) {
      assert.ok(destinationsInGroup(group).length > 0, `group "${group}" has no destinations`);
    }
  });

  it('user-facing labels, descriptions, and card titles carry no em dashes', () => {
    for (const destination of allDestinations()) {
      assert.doesNotMatch(destination.label, /—/, destination.id);
      if (destination.description)
        assert.doesNotMatch(destination.description, /—/, destination.id);
      if (destination.cardTitle) assert.doesNotMatch(destination.cardTitle, /—/, destination.id);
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
          `the footer links ${item.href}, which is a redirect`,
        );
      }
    }
  });

  it('the groups render in family order with Memorial standalone', () => {
    assert.deepEqual(
      destinationsInGroup('find').map((destination) => destination.path),
      ['/archive', '/law', '/data', '/stories'],
    );
    assert.deepEqual(
      destinationsInGroup('reference').map((destination) => destination.path),
      ['/books', '/hbcus', '/handbook'],
    );
    assert.deepEqual(
      destinationsInGroup('data').map((destination) => destination.path),
      ['/presidents', '/lives'],
    );
    assert.deepEqual(
      destinationsInGroup('memorial').map((destination) => destination.path),
      ['/memorial'],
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

  it('has four headed groups aligned with the four pillars, and every browsable page is reachable', () => {
    const columns = footerColumns();
    assert.deepEqual(
      columns.map((column) => column.title),
      ['Explore & Reference', 'Data & Read', 'About', 'Take part'],
    );
    assert.deepEqual(
      columns.map((column) => column.items.map((item) => item.href)),
      [
        ['/archive', '/archive#map', '/near', '/law', '/books', '/hbcus', '/handbook'],
        ['/data', '/presidents', '/lives', '/stories', '/memorial'],
        ['/about', '/faq', '/methodology', '/sources', '/errata'],
        ['/submit', '/corrections', '/support'],
      ],
    );
    const hrefs = columns.flatMap((column) => column.items.map((item) => item.href));
    for (const gone of ['/explore', '/records', '/collections', '/history', '/banned-books']) {
      assert.ok(!hrefs.includes(gone), `${gone} must not be linked`);
    }
    for (const { path } of browsableDestinations()) {
      assert.ok(hrefs.includes(path), `${path} missing from footer`);
    }
  });

  it('phone supporting columns match the footer About and Take part columns verbatim', () => {
    const supporting = phoneSupportingColumns();
    const footer = footerColumns();
    assert.deepEqual(supporting, footer.slice(2));
    assert.deepEqual(
      policyLinks().map((link) => link.href),
      ['/privacy', '/terms'],
    );
  });

  it('does not invent a second home lede', () => {
    const home = destinationFor('/');
    assert.ok(home);
    assert.equal(home.description, undefined);
    const map = destinationFor('/archive#map');
    assert.equal(map?.label, 'Atlas map');
    assert.equal(map?.description, 'The map.');
    assert.equal(destinationFor('/archive')?.label, 'Explore');
  });

  it('ships banned books as a browsable room without listing /banned-books', () => {
    assert.equal(destinationFor('/books')?.browsable, true);
    assert.equal(destinationFor('/books')?.path, '/books');
    const hrefs = footerColumns().flatMap((column) => column.items.map((item) => item.href));
    assert.ok(hrefs.includes('/books'));
    assert.ok(!hrefs.includes('/banned-books'));
    assert.equal(destinationFor('/banned-books'), undefined);
  });

  it('lists every destination in the footer at most once', () => {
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
  it('resolves pillars, companions, Memorial, and trust rooms by catalog id', () => {
    assert.equal(destinationById('how-it-works'), undefined);
    assert.equal(destinationById('archive')?.path, '/archive');
    assert.equal(destinationById('archive')?.label, 'Explore');
    assert.equal(destinationById('about')?.path, '/about');
    assert.equal(destinationById('methodology')?.icon, 'methodology');
    assert.equal(destinationById('books')?.label, 'Banned books');
    assert.equal(destinationById('books')?.family, 'reference');
    assert.equal(destinationById('data')?.browsable, true);
    assert.equal(destinationById('presidents')?.family, 'data');
    assert.equal(destinationById('lives')?.path, '/lives');
    assert.equal(destinationById('lives')?.family, 'data');
    assert.equal(destinationById('memorial')?.family, 'memorial');
    assert.equal(destinationById('sources')?.path, '/sources');
    assert.equal(destinationById('sources')?.family, 'trust');
    assert.equal(destinationById('nope'), undefined);
  });
});

describe('destination registry · the main menu', () => {
  it('has the four product pillars plus quiet standalone Memorial, and drops About from top nav', () => {
    assert.deepEqual(
      NAV_SECTIONS.map((section) => [section.label, section.href, section.items.length]),
      [
        ['Explore', '/archive', 3],
        ['Reference', '/law', 4],
        ['Data', '/data', 3],
        ['Read', '/stories', 0],
        ['Memorial', '/memorial', 0],
      ],
    );
    assert.equal(
      NAV_SECTIONS.some((section) => section.id === 'about' || section.href === '/about'),
      false,
      'About belongs in Footer and PhoneMenuSheet, not desktop header NAV_SECTIONS',
    );
    const panel = (id: string) =>
      NAV_SECTIONS.find((section) => section.id === id)!.items.map((item) => [
        item.label,
        item.href,
      ]);
    assert.deepEqual(panel('explore'), [
      ['All records', '/archive'],
      ['Atlas map', '/archive#map'],
      ['Near me', '/near'],
    ]);
    assert.deepEqual(panel('reference'), [
      ['Law', '/law'],
      ['Banned books', '/books'],
      ['HBCUs', '/hbcus'],
      ['Handbook', '/handbook'],
    ]);
    assert.deepEqual(panel('data'), [
      ['Data & indicators', '/data'],
      ['Presidents', '/presidents'],
      ['Lives', '/lives'],
    ]);
  });

  it('every panel link is a destination', () => {
    for (const section of NAV_SECTIONS) {
      for (const item of section.items) {
        assert.ok(destinationFor(item.href), `${item.href} is not a destination`);
      }
    }
  });

  it('the current section matches the four pillars and Memorial; About and policy stay unhighlighted', () => {
    const at = (path: string) => navSectionFor(path)?.id ?? null;
    assert.equal(at('/'), null);
    assert.equal(at('/near'), 'explore');
    assert.equal(at('/archive'), 'explore');
    assert.equal(at('/entity/abc'), 'explore');
    assert.equal(at('/place/abc'), 'explore');
    assert.equal(at('/invention/abc'), 'explore');
    assert.equal(at('/law'), 'reference');
    assert.equal(at('/law/plessy'), 'reference');
    assert.equal(at('/books'), 'reference');
    assert.equal(at('/books/beloved'), 'reference');
    assert.equal(at('/hbcus'), 'reference');
    assert.equal(at('/handbook'), 'reference');
    assert.equal(at('/data'), 'data');
    assert.equal(at('/data/D-09'), 'data');
    assert.equal(at('/presidents'), 'data');
    assert.equal(at('/presidents/abraham-lincoln'), 'data');
    assert.equal(at('/lives'), 'data');
    assert.equal(at('/lives/explorer'), 'data');
    assert.equal(at('/stories'), 'stories');
    assert.equal(at('/stories/x'), 'stories');
    assert.equal(at('/authors/neo'), 'stories');
    assert.equal(at('/memorial'), 'memorial');
    assert.equal(at('/about'), null);
    assert.equal(at('/faq'), null);
    assert.equal(at('/methodology'), null);
    assert.equal(at('/sources'), null);
    assert.equal(at('/errata'), null);
    assert.equal(at('/support'), null);
    assert.equal(at('/privacy'), null);
    assert.equal(at('/terms'), null);
  });
});
