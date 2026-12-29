/**
 * AI-training crawlers must not pull the Explore catalog or other origin-expensive routes.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NextRequest } from 'next/server';
import { denyExpensiveAiCrawler, isExpensiveOriginPath, shouldDenyAiCrawler } from './edge-deny';

test('the deny response is never shared-cacheable (the CDN keys on URL, not user agent)', () => {
  const response = denyExpensiveAiCrawler(
    new NextRequest('https://blackstory.app/records', {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; SemrushBot/7~bl)' },
    }),
  );
  assert.equal(response?.status, 403);
  assert.equal(response?.headers.get('cache-control'), 'private, no-store');
});

test('expensive origin paths are the catalog, Explore, and paid APIs', () => {
  assert.equal(isExpensiveOriginPath('/atlas/catalog'), true);
  assert.equal(isExpensiveOriginPath('/atlas/photos'), true);
  assert.equal(isExpensiveOriginPath('/door/photos'), true);
  assert.equal(isExpensiveOriginPath('/sitemap.xml'), true);
  assert.equal(isExpensiveOriginPath('/explore'), true);
  assert.equal(isExpensiveOriginPath('/explore/api'), true);
  assert.equal(isExpensiveOriginPath('/search/api'), true);
  assert.equal(isExpensiveOriginPath('/locate/api'), true);
  assert.equal(isExpensiveOriginPath('/records'), true);
  assert.equal(isExpensiveOriginPath('/law'), true);
  assert.equal(isExpensiveOriginPath('/stories'), true);
  assert.equal(isExpensiveOriginPath('/presidents'), true);
  assert.equal(isExpensiveOriginPath('/presidents/joe-biden'), true);
  assert.equal(
    isExpensiveOriginPath('/exhibits/presidents-relief-f260541a18e8/light-01.webp'),
    true,
  );
  assert.equal(isExpensiveOriginPath('/lives/explorer'), true);
  assert.equal(isExpensiveOriginPath('/books'), true);
  assert.equal(isExpensiveOriginPath('/data'), true);
  assert.equal(isExpensiveOriginPath('/lives'), true);
  assert.equal(isExpensiveOriginPath('/near'), true);
  assert.equal(isExpensiveOriginPath('/api/request-integrity'), true);
  assert.equal(isExpensiveOriginPath('/support/api'), true);
  assert.equal(isExpensiveOriginPath('/submit/api'), true);
  assert.equal(isExpensiveOriginPath('/authors/james-baldwin'), true);
  assert.equal(isExpensiveOriginPath('/place/dunbar-high-school'), true);
  assert.equal(isExpensiveOriginPath('/entity/civil-rights-leaders-calvin-shirley'), true);
  assert.equal(isExpensiveOriginPath('/invention/traffic-signal'), true);
  assert.equal(isExpensiveOriginPath('/'), false);
  assert.equal(isExpensiveOriginPath('/about'), false);
  assert.equal(isExpensiveOriginPath('/privacy'), false);
});

test('SEO-tool crawlers are denied on every expensive path', () => {
  const semrush = 'Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)';
  assert.equal(shouldDenyAiCrawler('/records', semrush), true);
  assert.equal(shouldDenyAiCrawler('/sitemap.xml', semrush), true);
  assert.equal(shouldDenyAiCrawler('/place/dunbar-high-school', semrush), true);
  assert.equal(shouldDenyAiCrawler('/about', semrush), false);
  assert.equal(shouldDenyAiCrawler('/explore', 'Mozilla/5.0 (compatible; AhrefsBot/7.0)'), true);
});

test('AI answer-engine crawlers are denied like training crawlers, sitemap and entity pages included', () => {
  const claude =
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +searchbot@anthropic.com)';
  const amazon =
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Amzn-SearchBot/0.1) Chrome/119.0.6045.214 Safari/537.36';
  for (const ua of [claude, amazon]) {
    assert.equal(shouldDenyAiCrawler('/records', ua), true);
    assert.equal(shouldDenyAiCrawler('/explore', ua), true);
    assert.equal(shouldDenyAiCrawler('/search/api', ua), true);
    assert.equal(shouldDenyAiCrawler('/sitemap.xml', ua), true);
    assert.equal(shouldDenyAiCrawler('/entity/civil-rights-leaders-calvin-shirley', ua), true);
    assert.equal(shouldDenyAiCrawler('/about', ua), false);
  }
});

test('ordinary browsers are never denied', () => {
  const safari =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
  for (const path of ['/records', '/explore', '/sitemap.xml', '/search/api']) {
    assert.equal(shouldDenyAiCrawler(path, safari), false);
  }
});

test('named AI-training crawlers are denied on those paths only', () => {
  assert.equal(shouldDenyAiCrawler('/atlas/catalog', 'GPTBot/1.0'), true);
  assert.equal(shouldDenyAiCrawler('/sitemap.xml', 'ClaudeBot/1.0'), true);
  assert.equal(shouldDenyAiCrawler('/explore', 'Mozilla/5.0 ClaudeBot/1.0'), true);
  assert.equal(shouldDenyAiCrawler('/search/api', 'Bytespider'), true);
  assert.equal(shouldDenyAiCrawler('/', 'GPTBot/1.0'), false);
  assert.equal(
    shouldDenyAiCrawler(
      '/atlas/catalog',
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    ),
    false,
  );
  assert.equal(shouldDenyAiCrawler('/atlas/catalog', 'curl/8.7.1'), false);
  assert.equal(shouldDenyAiCrawler('/atlas/catalog', ''), false);
});

test('crawlers that went unlisted until 2026-10-26 are denied, Meta disguised as Chrome included', () => {
  // The exact string behind ~20k uncached renders in three hours on 2026-10-26.
  const metaWebIndexer =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36 (compatible; meta-webindexer/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler))';
  assert.equal(shouldDenyAiCrawler('/records', metaWebIndexer), true);
  assert.equal(shouldDenyAiCrawler('/explore', metaWebIndexer), true);
  assert.equal(
    shouldDenyAiCrawler('/records', 'Mozilla/5.0 (compatible; SERankingBacklinksBot/1.0)'),
    true,
  );
});
