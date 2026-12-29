import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GET } from './route';

test('well-known mcp.json advertises the read-only public MCP endpoint and CC BY 4.0 terms', async () => {
  const response = GET();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type') ?? '', /application\/json/);
  assert.match(response.headers.get('cache-control') ?? '', /s-maxage=3600/);

  const body = (await response.json()) as {
    name: string;
    endpoint: string;
    readOnly: boolean;
    authentication: string;
    tools: string[];
    license: { prose: string; aiTrainingGranted: boolean; excludes: string[] };
  };

  assert.equal(body.name, 'blackstory-public');
  assert.equal(body.endpoint, 'https://mcp.blackstory.app/mcp');
  assert.equal(body.readOnly, true);
  assert.equal(body.authentication, 'none');
  assert.ok(body.tools.includes('search_records'));
  assert.ok(body.tools.includes('get_record'));
  assert.ok(body.tools.includes('list_site_surfaces'));
  assert.equal(body.license.prose, 'CC BY 4.0');
  assert.equal(body.license.aiTrainingGranted, false);
  assert.ok(body.license.excludes.some((item) => item.includes('excludeFromTraining')));
});
