/**
 * /ai.txt must read as an honest courtesy signal aligned with Cloudflare `ai_training: block`
 * and /robots.txt, scoping CC BY 4.0 strictly to BlackStory's own written prose while excluding
 * third-party media and private community submissions.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GET } from './route';

async function bodyText(): Promise<string> {
  const response = GET();
  return response.text();
}

test('ai.txt names CC BY 4.0 and links the deed', async () => {
  const text = await bodyText();
  assert.match(text, /CC BY 4\.0/);
  assert.ok(text.includes('https://creativecommons.org/licenses/by/4.0/'));
});

test("ai.txt scopes CC BY 4.0 to BlackStory's own writing and excludes third-party media and submissions", async () => {
  const text = await bodyText();
  assert.match(text, /BlackStory's own written prose/);
  assert.match(text, /Excluded from that license/i);
  assert.match(text, /Wikimedia Commons/);
  assert.match(text, /Open Library/);
  assert.match(text, /Internet Archive/);
  assert.match(text, /USGS/);
  assert.match(text, /OpenStreetMap/);
  assert.match(text, /excludeFromTraining/);
  assert.match(text, /no reuse or/i);
});

test('ai.txt states the attribution CC BY requires', async () => {
  const text = await bodyText();
  assert.match(text, /Attribution required/i);
});

test('ai.txt blocks AI training crawls and routes archival inquiries to info@blackstory.app without security.txt misuse', async () => {
  const text = await bodyText();
  assert.match(text, /Disallow: \//);
  assert.match(text, /blocked at the edge/i);
  assert.match(text, /info@blackstory\.app/);
  assert.match(text, /no standing grant for/i);
  assert.doesNotMatch(text, /expected to be yes/i);
  assert.doesNotMatch(text, /\/\.well-known\/security\.txt/);
});

test('ai.txt points interactive assistants to the read-only public MCP endpoint without granting training rights', async () => {
  const text = await bodyText();
  const lines = text.split('\n');
  assert.ok(
    lines.includes(
      '#   Endpoint: https://mcp.blackstory.app/mcp (Streamable HTTP, read-only, no auth)',
    ),
  );
  assert.ok(lines.includes('#   Manifest: https://blackstory.app/.well-known/mcp.json'));
  assert.match(text, /grant no AI model training rights/i);
});

test('ai.txt is served as plain text', async () => {
  const response = GET();
  assert.equal(response.headers.get('Content-Type'), 'text/plain; charset=utf-8');
});
