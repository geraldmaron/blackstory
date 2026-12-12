import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { GET, POST } from './route';

const NAMES = [
  'NOTION_PUBLISH_TOKEN',
  'NOTION_PUBLISH_ACTOR_ID',
  'NOTION_PUBLISH_SECRET',
  'CRON_SECRET',
];
const before = Object.fromEntries(NAMES.map((name) => [name, process.env[name]]));
afterEach(() => {
  for (const name of NAMES) {
    if (before[name] === undefined) delete process.env[name];
    else process.env[name] = before[name];
  }
});
const configure = () => {
  process.env.NOTION_PUBLISH_TOKEN = 'token';
  process.env.NOTION_PUBLISH_ACTOR_ID = 'actor';
  process.env.NOTION_PUBLISH_SECRET = 'webhook-secret-value';
  process.env.CRON_SECRET = 'cron-secret-value-1';
};
const call = (authorization?: string) =>
  new Request('https://blackstory.test/api/notion/publish', {
    headers: authorization ? { authorization } : {},
  });

test('a wrong, missing or swapped secret looks like no route', async () => {
  configure();
  for (const response of [
    await POST(call()),
    await POST(call('Bearer wrong')),
    await POST(call('Bearer cron-secret-value-1')),
    await GET(call('Bearer webhook-secret-value')),
  ])
    assert.equal(response.status, 404);
});

test('it stays off until every setting is present and the secret is long enough', async () => {
  for (const name of NAMES.slice(0, 3)) {
    configure();
    delete process.env[name];
    assert.equal((await POST(call('Bearer webhook-secret-value'))).status, 404, name);
    assert.equal((await POST(call('Bearer undefined'))).status, 404, name);
  }
  configure();
  process.env.NOTION_PUBLISH_SECRET = 'short';
  assert.equal((await POST(call('Bearer short'))).status, 404);
});
