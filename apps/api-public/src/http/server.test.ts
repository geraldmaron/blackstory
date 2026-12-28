/**
 * Real `node:http` server tests — drive the actual socket adapter end-to-end (container
 * startup/health, ETag revalidation over the wire, and the untrusted-input caps: URL length, body
 * size, JSON depth). Uses an ephemeral port + global `fetch`.
 */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import type { ClientAttestationHeaders } from '@repo/security';
import { createPublicRateLimitGuard } from '../rate-limits.js';
import { createPublicSearchGuard } from '../search-guardrails.js';
import { createInMemoryPublicDataAccess } from './data-access.js';
import type { HandlerDeps } from './handlers.js';
import { createPublicApiServer, parseJsonWithDepthLimit } from './server.js';
import { makeEntity, SAMPLE_POINTER } from './entity-fixture.js';

function makeDeps(): HandlerDeps {
  return {
    dataAccess: createInMemoryPublicDataAccess({
      pointer: SAMPLE_POINTER,
      entities: [makeEntity()],
    }),
    clientAttestationGuard: async ({ headers }: { headers: ClientAttestationHeaders }) => ({
      allowed: true,
      verified: Boolean((headers as Record<string, string | undefined>)['x-blackstory-client']),
      mode: 'monitor',
    }),
    rateLimitGuard: createPublicRateLimitGuard({ now: () => 1_800_000_000_000 }),
    searchGuard: createPublicSearchGuard(),
  };
}

async function withServer(
  run: (base: string) => Promise<void>,
  options?: {
    limits?: { maxUrlLength?: number; maxBodyBytes?: number };
    trustCloudflareIpHeader?: boolean;
  },
): Promise<void> {
  const server = createPublicApiServer(makeDeps(), {
    ...(options?.limits ? { limits: options.limits } : {}),
    ...(options?.trustCloudflareIpHeader !== undefined
      ? { trustCloudflareIpHeader: options.trustCloudflareIpHeader }
      : {}),
  });
  server.listen(0);
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    server.close();
    server.closeAllConnections?.();
    await once(server, 'close');
  }
}

test('server serves /v1/health (container startup/health check)', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/v1/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { status: string; service: string };
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'api-public');
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.ok(res.headers.get('x-request-id'));
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(res.headers.get('cross-origin-resource-policy'), 'same-site');
  });
});

test('publicPoolSettings omits startup statement_timeout on Supavisor port 6543', async () => {
  const { publicPoolSettings } = await import('./postgres-client.js');
  const sessionSettings = publicPoolSettings('postgresql://user:pass@db.example.com:5432/postgres');
  assert.equal(sessionSettings.statement_timeout, 10_000);
  assert.equal(sessionSettings.query_timeout, 12_000);

  const txSettings = publicPoolSettings('postgresql://user:pass@pooler.supabase.com:6543/postgres');
  assert.equal('statement_timeout' in txSettings, false);
  assert.equal(txSettings.query_timeout, 12_000);
  assert.equal(txSettings.connectionTimeoutMillis, 5_000);
  assert.equal(txSettings.idleTimeoutMillis, 5_000);
  assert.equal(txSettings.max, 5);
  assert.equal(txSettings.allowExitOnIdle, true);
});

test('server ETag + If-None-Match yields 304 over the wire', async () => {
  await withServer(async (base) => {
    const first = await fetch(`${base}/v1/entity/ent_dunbar_school_001`);
    assert.equal(first.status, 200);
    const etag = first.headers.get('etag');
    assert.ok(etag);
    const second = await fetch(`${base}/v1/entity/ent_dunbar_school_001`, {
      headers: { 'If-None-Match': etag as string },
    });
    assert.equal(second.status, 304);
    assert.equal(await second.text(), '');
  });
});

test('ADVERSARIAL: oversized query string is rejected 414 before dispatch', async () => {
  await withServer(
    async (base) => {
      const bomb = 'x'.repeat(500);
      const res = await fetch(`${base}/v1/search?q=${bomb}`);
      assert.equal(res.status, 414);
    },
    { limits: { maxUrlLength: 100 } },
  );
});

test('ADVERSARIAL: oversized request body is rejected 413', async () => {
  await withServer(
    async (base) => {
      const res = await fetch(`${base}/v1/search`, {
        method: 'POST',
        body: 'y'.repeat(5000),
      });
      assert.equal(res.status, 413);
    },
    { limits: { maxBodyBytes: 1024 } },
  );
});

test('HEAD /v1/health returns headers with no body', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/v1/health`, { method: 'HEAD' });
    assert.equal(res.status, 200);
    assert.equal(await res.text(), '');
  });
});

test('ADVERSARIAL: parseJsonWithDepthLimit rejects a JSON depth bomb', () => {
  const deep = '['.repeat(50) + ']'.repeat(50);
  assert.throws(() => parseJsonWithDepthLimit(deep, 16), RangeError);
  // A shallow document still parses correctly, and brackets inside strings are ignored.
  assert.deepEqual(parseJsonWithDepthLimit('{"a":"[[[[[not-depth]]]]]","b":[1,2]}', 16), {
    a: '[[[[[not-depth]]]]]',
    b: [1, 2],
  });
});

test('ADVERSARIAL: rotating spoofed leftmost x-forwarded-for cannot bypass rate limiting over HTTP', async () => {
  await withServer(async (base) => {
    for (let i = 0; i < 40; i += 1) {
      const res = await fetch(`${base}/v1/bootstrap`, {
        headers: { 'x-forwarded-for': `10.0.0.${i + 1}, 198.51.100.42` },
      });
      assert.equal(res.status, 200, `request ${i + 1} should succeed`);
      await res.arrayBuffer();
    }
    const blocked = await fetch(`${base}/v1/bootstrap`, {
      headers: { 'x-forwarded-for': '10.0.99.99, 198.51.100.42' },
    });
    assert.equal(blocked.status, 429, 'rightmost proxy-appended IP must stay rate-limited');
    assert.ok(blocked.headers.get('retry-after'));
    await blocked.arrayBuffer();
  });
});

test('ADVERSARIAL: spoofed cf-connecting-ip cannot bypass x-vercel-forwarded-for rate limiting by default', async () => {
  await withServer(async (base) => {
    for (let i = 0; i < 40; i += 1) {
      const res = await fetch(`${base}/v1/bootstrap`, {
        headers: {
          'cf-connecting-ip': `203.0.113.${i + 1}`,
          'x-vercel-forwarded-for': '198.51.100.88',
          'x-forwarded-for': '198.51.100.88',
        },
      });
      assert.equal(res.status, 200);
      await res.arrayBuffer();
    }

    const blocked = await fetch(`${base}/v1/bootstrap`, {
      headers: {
        'cf-connecting-ip': '203.0.113.250',
        'x-vercel-forwarded-for': '198.51.100.88',
        'x-forwarded-for': '198.51.100.88',
      },
    });
    assert.equal(
      blocked.status,
      429,
      'forged cf-connecting-ip must be ignored when api-public is not behind an origin-locked Cloudflare proxy',
    );
    await blocked.arrayBuffer();
  });
});

test('cf-connecting-ip is honored when trustCloudflareIpHeader is explicitly enabled', async () => {
  await withServer(
    async (base) => {
      for (let i = 0; i < 40; i += 1) {
        const res = await fetch(`${base}/v1/bootstrap`, {
          headers: {
            'cf-connecting-ip': '203.0.113.7',
            'x-vercel-forwarded-for': '172.70.1.1',
            'x-forwarded-for': '172.70.1.1',
          },
        });
        assert.equal(res.status, 200);
        await res.arrayBuffer();
      }

      const sameReader = await fetch(`${base}/v1/bootstrap`, {
        headers: {
          'cf-connecting-ip': '203.0.113.7',
          'x-vercel-forwarded-for': '172.70.1.1',
          'x-forwarded-for': '172.70.1.1',
        },
      });
      assert.equal(sameReader.status, 429);
      await sameReader.arrayBuffer();

      const otherReader = await fetch(`${base}/v1/bootstrap`, {
        headers: {
          'cf-connecting-ip': '203.0.113.8',
          'x-vercel-forwarded-for': '172.70.1.1',
          'x-forwarded-for': '172.70.1.1',
        },
      });
      assert.equal(
        otherReader.status,
        200,
        'a distinct cf-connecting-ip behind an origin-locked Cloudflare proxy must keep its own quota',
      );
      await otherReader.arrayBuffer();
    },
    { trustCloudflareIpHeader: true },
  );
});
