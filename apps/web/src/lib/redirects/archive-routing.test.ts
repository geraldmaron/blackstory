/**
 * Every row of the Archive redirect table (docs/ui/archive-url-contract.md, 10.4), with its
 * query state: the answer is the `/archive` address, already canonical (so no second hop
 * follows), and never one of the retired addresses. The status (308) and cache headers are
 * asserted in `proxy.test.ts`.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { needsQueryNormalizationRedirect } from '../runtime-hardening/query-normalization';
import { archiveLensRedirect, legacyArchiveRedirect } from './archive-routing';
import { redirectsForNextConfig } from './next-config-redirects.mjs';

const at = (path: string) => new URL(path, 'https://blackstory.app');

const ROWS: readonly (readonly [from: string, to: string])[] = [
  ['/records', '/archive'],
  ['/records/', '/archive'],
  ['/records?page=2', '/archive?page=2'],
  ['/records?kind=people&state=ga', '/archive?kind=people&state=GA'],
  ['/records?q=tulsa+race&sort=name', '/archive?q=tulsa+race&sort=name'],
  ['/records?layout=chronology&era=1950s', '/archive?view=timeline&era=1950s'],
  ['/records?view=timeline', '/archive?view=timeline'],
  ['/records?layout=timeline&page=3', '/archive?view=timeline&page=3'],
  // On the list `view` only ever spelled the timeline: it cannot open the map from here.
  ['/records?view=map&kind=people', '/archive?kind=people'],
  ['/records?periodStart=1920&periodEnd=1880', '/archive?periodStart=1880&periodEnd=1920'],
  ['/records?collection=story:the-count', '/archive?collection=story%3Athe-count'],
  ['/records?selected=rec_1&place=state-ga', '/archive?selected=rec_1&place=state-ga'],
  ['/records?seed=c&page=2', '/archive?seed=c&page=2'],
  ['/records?zz=1&utm_source=mail&kind=people', '/archive?kind=people'],
  // The map is the Archive's own stage: the list's narrowing, with the map open full screen.
  ['/explore', '/archive#map'],
  ['/explore?state=GA', '/archive?state=GA#map'],
  [
    '/explore?theme=education&floor=b&sort=name',
    '/archive?topic=education&evidence=B&sort=name#map',
  ],
  ['/explore?selected=rec_1&lat=33.7&lng=-84.4&zoom=9', '/archive?selected=rec_1#map'],
  // Map-only keys (`sat`, `decade`, `lines`) are retired, not translated.
  ['/explore?place=county-13121&sat=1', '/archive?place=county-13121#map'],
  ['/explore?find=place', '/archive#map-find'],
  [
    '/explore?q=church&kind=schools&periodStart=1880',
    '/archive?q=church&kind=schools&periodStart=1880#map',
  ],
  ['/explore?utm_source=x&junk=1', '/archive#map'],
  ['/locate', '/archive#map-find'],
  ['/search', '/archive'],
  ['/search?q=tulsa', '/archive?q=tulsa'],
  ['/search?q=tulsa&kind=all&era=1920s&offset=40', '/archive?q=tulsa&era=1920s'],
  ['/history', '/archive'],
  ['/history?decade=1930', '/archive?era=1930s'],
  ['/collections', '/archive'],
  ['/collections?x=1', '/archive'],
];

test('every retired Archive address answers its /archive address with its query state', () => {
  for (const [from, to] of ROWS) {
    assert.equal(legacyArchiveRedirect(at(from)), to, from);
  }
});

test('no answer needs a second hop: it is canonical for /archive and is not itself retired', () => {
  for (const [from] of ROWS) {
    const target = at(legacyArchiveRedirect(at(from))!);
    assert.equal(needsQueryNormalizationRedirect(target), false, `${from} lands needing a 308`);
    assert.equal(legacyArchiveRedirect(target), null, `${from} chains`);
    assert.equal(archiveLensRedirect(target), null, `${from} chains into a lens`);
  }
  // The config rules that land on the Archive, Lives, Data, or Stories land on canonical addresses too.
  for (const rule of redirectsForNextConfig()) {
    if (rule.destination.includes(':')) continue;
    assert.equal(needsQueryNormalizationRedirect(at(rule.destination)), false, rule.source);
    assert.equal(legacyArchiveRedirect(at(rule.destination)), null, rule.source);
  }
});

test('the platform handshake keys ride along and nothing else unknown does', () => {
  assert.equal(
    legacyArchiveRedirect(at('/records?kind=people&_vercel_share=tok')),
    '/archive?kind=people&_vercel_share=tok',
  );
});

test('endpoints, records and the lens addresses are never redirected', () => {
  for (const path of [
    '/explore/api',
    '/explore/api?state=GA',
    '/search/api?q=x',
    '/locate/api',
    '/atlas/catalog',
    '/law',
    '/law?q=vote',
    '/books',
    '/presidents',
    '/place/some-place',
    '/entity/e1',
    '/archive',
    '/archive?view=map',
    '/',
  ]) {
    assert.equal(legacyArchiveRedirect(at(path)), null, path);
  }
});

test('view=map on /archive is the same list with its map full screen, in one hop', () => {
  assert.equal(archiveLensRedirect(at('/archive?view=map')), '/archive#map');
  assert.equal(
    archiveLensRedirect(at('/archive?view=map&state=AL&decade=1960s')),
    '/archive?state=AL#map',
  );
  assert.equal(archiveLensRedirect(at('/archive?view=MAP&find=place')), '/archive#map-find');
  assert.equal(archiveLensRedirect(at('/archive?view=timeline')), null);
  const target = at(archiveLensRedirect(at('/archive?view=map&theme=education'))!);
  assert.equal(needsQueryNormalizationRedirect(target), false);
  assert.equal(archiveLensRedirect(target), null);
});

test('a lens spelled on /archive answers its own address with its own keys', () => {
  assert.equal(archiveLensRedirect(at('/archive?lens=law')), '/law');
  assert.equal(
    archiveLensRedirect(at('/archive?lens=law&q=vote&zz=1&page=2')),
    '/law?page=2&q=vote',
  );
  assert.equal(
    archiveLensRedirect(at('/archive?lens=books&state=GA&view=states')),
    '/books?state=GA',
  );
  assert.equal(archiveLensRedirect(at('/archive?lens=presidents&kind=people')), '/presidents');
  // The inventions lens is a filter on the shared model: one permanent hop onto `kind`.
  assert.equal(archiveLensRedirect(at('/archive?lens=inventions')), '/archive?kind=inventions');
  assert.equal(
    archiveLensRedirect(at('/archive?lens=inventions&q=lamp')),
    '/archive?q=lamp&kind=inventions',
  );
  // `/story`, the retelling's trial address, is the front page.
  assert.equal(legacyArchiveRedirect(at('/story')), '/');
  assert.equal(archiveLensRedirect(at('/archive?lens=nope')), null);
  assert.equal(archiveLensRedirect(at('/law?lens=law')), null);
});
