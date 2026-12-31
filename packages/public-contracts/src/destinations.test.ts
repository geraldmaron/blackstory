/**
 * The semantic destination catalog's invariants, as tests rather than as habits.
 *
 * Most of these exist because the property they assert has already been violated in shipped
 * code: primary navigation pointed at a redirect, two registries disagreed about the same
 * route, and a myth-correction address was routed to Methodology, which answers a different
 * question. A comment does not stop any of that from happening again.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  DESTINATION_FAMILIES,
  DESTINATION_ICON_IDS,
  LEGACY_ALIASES,
  PRODUCT_AXES,
  allSemanticDestinations,
  canonicalPathForLegacy,
  isLegacyPath,
  normalizeDestinationPath,
  primaryAxes,
  semanticDestinationById,
  semanticDestinationByPath,
  semanticDestinationsInFamily,
  storyPath,
} from './destinations.js';

const destinations = allSemanticDestinations();
const paths = new Set(destinations.map((destination) => destination.path));

test('every destination id and path is unique', () => {
  const ids = destinations.map((destination) => destination.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate destination id');
  assert.equal(paths.size, destinations.length, 'duplicate destination path');
});

test('every parent resolves to a destination in the table, and only the door has none', () => {
  const withoutParent = destinations.filter((destination) => destination.parent === null);
  assert.deepEqual(
    withoutParent.map((destination) => destination.path),
    ['/'],
    'exactly one root, and it is the door',
  );
  for (const destination of destinations) {
    if (destination.parent === null) continue;
    assert.ok(
      paths.has(destination.parent),
      `${destination.path} parents to ${destination.parent}, which is not a destination`,
    );
  }
});

test('the parent chain terminates at the door with no cycles', () => {
  for (const destination of destinations) {
    const seen = new Set<string>([destination.path]);
    let current = destination.parent;
    while (current !== null) {
      assert.ok(!seen.has(current), `cycle in the parent chain at ${current}`);
      seen.add(current);
      current = semanticDestinationByPath(current)?.parent ?? null;
    }
    assert.ok(seen.has('/'), `${destination.path} does not reach the door`);
  }
});

test('primary navigation is the four product pillars, in order, with shipped canonical paths', () => {
  assert.deepEqual(PRODUCT_AXES, ['door', 'explore', 'reference', 'data', 'stories']);
  assert.deepEqual(
    primaryAxes().map((destination) => destination.id),
    ['archive', 'law', 'data', 'stories'],
  );
  assert.deepEqual(
    primaryAxes().map((destination) => destination.label),
    ['Explore', 'Law', 'Data', 'Read'],
  );
  assert.deepEqual(
    primaryAxes().map((destination) => destination.path),
    ['/archive', '/law', '/data', '/stories'],
  );
});

test('the door is not a primary nav item: it is reached through the brand lockup', () => {
  assert.ok(!primaryAxes().some((destination) => destination.path === '/'));
});

test('all four pillars and Memorial parent to the door; no dead /reference route exists', () => {
  for (const path of ['/archive', '/law', '/books', '/data', '/stories', '/memorial']) {
    const destination = semanticDestinationByPath(path);
    assert.ok(destination, `${path} is missing from the catalog`);
    assert.equal(destination.parent, '/', `${path} must parent to the door`);
  }
  assert.equal(semanticDestinationByPath('/reference'), undefined);
});

test('Memorial stands alone in its own P-01 family, never merged into an axis or collections grid', () => {
  const memorial = semanticDestinationById('memorial');
  assert.ok(memorial);
  assert.equal(memorial.path, '/memorial');
  assert.equal(memorial.parent, '/');
  assert.equal(memorial.family, 'memorial');
  assert.equal(memorial.axis, undefined);
  assert.deepEqual(
    semanticDestinationsInFamily('memorial').map((destination) => destination.id),
    ['memorial'],
  );
});

test('no canonical path is also a legacy alias', () => {
  for (const destination of destinations) {
    assert.equal(
      isLegacyPath(destination.path),
      false,
      `${destination.path} is canonical and must not be aliased`,
    );
  }
});

test('every legacy alias resolves to a canonical destination in one hop', () => {
  for (const alias of LEGACY_ALIASES) {
    assert.ok(
      paths.has(alias.to),
      `${alias.from} redirects to ${alias.to}, which is not a destination`,
    );
    assert.equal(
      canonicalPathForLegacy(alias.to),
      null,
      `${alias.from} -> ${alias.to} is a redirect chain`,
    );
    assert.ok(alias.because.length > 0, `${alias.from} has no recorded reason`);
  }
});

test('legacy Archive, Door, Data, Story, and Law aliases resolve in one hop', () => {
  for (const path of [
    '/explore',
    '/records',
    '/search',
    '/history',
    '/facts',
    '/facts/sample',
    '/inventions',
    '/collections',
    '/library',
    '/rooms',
    '/locate',
  ]) {
    assert.equal(canonicalPathForLegacy(path), '/archive', `${path} should resolve to /archive`);
  }
  assert.equal(canonicalPathForLegacy('/map'), '/');
  assert.equal(canonicalPathForLegacy('/story'), '/');
  assert.equal(canonicalPathForLegacy('/exhibits'), '/data');
  // Static media under `/exhibits/*` and API routes under `/explore/api`, `/search/api`,
  // `/history/api`, `/locate/api` are not swallowed as subtree aliases.
  for (const preserved of [
    '/exhibits/atlas/frame.webp',
    '/explore/api',
    '/search/api',
    '/history/api',
    '/locate/api',
    '/library/anything',
  ]) {
    assert.equal(canonicalPathForLegacy(preserved), null, `${preserved} must not be aliased`);
  }
  for (const path of [
    '/topics',
    '/topics/civil-rights',
    '/themes',
    '/themes/redlining',
    '/chapters',
    '/chapters/tulsa-1921',
    '/articles',
    '/articles/buying-a-home',
    '/myths',
    '/myths/40-acres',
  ]) {
    assert.equal(canonicalPathForLegacy(path), '/stories', `${path} should resolve to /stories`);
  }
  assert.equal(canonicalPathForLegacy('/legal'), '/law');
  assert.equal(canonicalPathForLegacy('/legal/plessy'), '/law');
});

test('companion destinations and trust/participate pages carry honest parents', () => {
  for (const destination of semanticDestinationsInFamily('reference')) {
    assert.equal(destination.parent, '/', destination.id);
  }
  for (const destination of semanticDestinationsInFamily('data')) {
    assert.equal(destination.parent, '/data', destination.id);
  }
  for (const family of ['trust', 'participate'] as const) {
    for (const destination of semanticDestinationsInFamily(family)) {
      assert.equal(destination.parent, destination.id === 'about' ? '/' : '/about', destination.id);
    }
  }
});

test('myth corrections resolve to Stories, never to Methodology', () => {
  assert.equal(canonicalPathForLegacy('/myths'), '/stories');
  assert.equal(canonicalPathForLegacy('/myths/40-acres'), '/stories');
});

test('product policy is never routed into historical Law', () => {
  const privacy = semanticDestinationByPath('/privacy');
  assert.ok(privacy);
  assert.equal(privacy.family, 'policy');
  const terms = semanticDestinationByPath('/terms');
  assert.ok(terms);
  assert.equal(terms.family, 'policy');
  const law = semanticDestinationByPath('/law');
  assert.ok(law);
  assert.equal(law.family, 'axis');
  assert.equal(law.axis, 'reference');
  assert.equal(law.browsable, true);
  for (const alias of LEGACY_ALIASES) {
    if (alias.to !== '/law') continue;
    assert.ok(
      !['/privacy', '/terms'].includes(alias.from),
      `${alias.from} is product policy and must not resolve to historical Law`,
    );
  }
});

test('retired archive and narrative routes are aliases, not standalone destinations', () => {
  for (const path of [
    '/explore',
    '/records',
    '/collections',
    '/history',
    '/search',
    '/topics',
    '/themes',
    '/chapters',
    '/facts',
    '/articles',
    '/myths',
  ]) {
    assert.equal(semanticDestinationByPath(path), undefined, `${path} must not be a destination`);
    assert.ok(isLegacyPath(path), `${path} must resolve as a legacy alias`);
  }
});

test('every family and icon id used is in the declared vocabulary', () => {
  for (const destination of destinations) {
    assert.ok(
      (DESTINATION_FAMILIES as readonly string[]).includes(destination.family),
      `${destination.id} has family ${destination.family}`,
    );
    assert.ok(
      (DESTINATION_ICON_IDS as readonly string[]).includes(destination.icon),
      `${destination.id} has icon ${destination.icon}`,
    );
  }
  assert.ok((DESTINATION_ICON_IDS as readonly string[]).includes('handbook'));
});

test('an axis destination carries an axis, and a non-axis destination does not', () => {
  for (const destination of destinations) {
    if (destination.family === 'axis') {
      assert.ok(destination.axis, `${destination.id} is an axis with no axis id`);
    } else {
      assert.equal(destination.axis, undefined, `${destination.id} is not an axis`);
    }
  }
});

test('each family holds the destinations its group lists', () => {
  assert.deepEqual(
    semanticDestinationsInFamily('reference').map((destination) => destination.label),
    ['Banned books', 'HBCUs', 'Handbook'],
  );
  assert.deepEqual(
    semanticDestinationsInFamily('data').map((destination) => destination.label),
    ['Presidents', 'Lives'],
  );
  assert.deepEqual(
    semanticDestinationsInFamily('memorial').map((destination) => destination.label),
    ['Memorial'],
  );
  assert.deepEqual(
    semanticDestinationsInFamily('trust').map((destination) => destination.label),
    ['About', 'Questions', 'Methodology', 'Source library', 'Errata'],
  );
  assert.deepEqual(
    semanticDestinationsInFamily('participate').map((destination) => destination.label),
    ['Submit', 'Corrections', 'Support'],
  );
  assert.deepEqual(
    semanticDestinationsInFamily('utility')
      .filter((destination) => destination.id.endsWith('-browse'))
      .map((destination) => destination.path),
    [],
  );
});

test('Terms sits beside Privacy in the policy family, addressed at its own route', () => {
  const policy = semanticDestinationsInFamily('policy');
  assert.deepEqual(
    policy.map((destination) => destination.label),
    ['Privacy', 'Terms'],
  );
  assert.deepEqual(
    policy.map((destination) => destination.path),
    ['/privacy', '/terms'],
  );
  const terms = semanticDestinationByPath('/terms');
  assert.ok(terms);
  assert.equal(terms.parent, '/about');
  assert.equal(terms.icon, 'terms');
});

test('no non-axis family lists a primary axis as an ordinary page', () => {
  const nonAxisFamilies = ['reference', 'data', 'memorial', 'trust', 'participate'] as const;
  const nonAxisPaths = nonAxisFamilies.flatMap((family) =>
    semanticDestinationsInFamily(family).map((destination) => destination.path),
  );
  for (const axis of primaryAxes()) {
    assert.ok(!nonAxisPaths.includes(axis.path), `${axis.path} is an axis, not a companion row`);
  }
});

test('utility destinations are never browsable', () => {
  for (const destination of semanticDestinationsInFamily('utility')) {
    assert.equal(
      destination.browsable,
      false,
      `${destination.id} is utility and must not be offered for browsing`,
    );
  }
});

test('a non-public destination is never browsable', () => {
  for (const destination of destinations) {
    if (destination.isPublic) continue;
    assert.equal(destination.browsable, false, `${destination.id} is private but browsable`);
  }
});

test('path normalization ignores trailing slashes, queries and fragments', () => {
  assert.equal(normalizeDestinationPath('/stories/'), '/stories');
  assert.equal(normalizeDestinationPath('/stories?kind=chapter'), '/stories');
  assert.equal(normalizeDestinationPath('/stories#top'), '/stories');
  assert.equal(normalizeDestinationPath('/'), '/');
  assert.equal(normalizeDestinationPath(''), '/');
  assert.equal(semanticDestinationByPath('/archive/')?.id, 'archive');
  assert.equal(storyPath('abraham-lincoln', 'presidents'), '/presidents/abraham-lincoln');
  assert.equal(storyPath('redlining'), '/stories/redlining');
});

test('user-facing labels and descriptions contain no em dashes', () => {
  for (const destination of destinations) {
    assert.doesNotMatch(destination.label, /—/, `${destination.id} label contains em dash`);
    if (destination.description) {
      assert.doesNotMatch(
        destination.description,
        /—/,
        `${destination.id} description contains em dash`,
      );
    }
  }
});
