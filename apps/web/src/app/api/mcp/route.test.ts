import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MAX_MCP_BODY_BYTES,
  createMcpRateLimitGuard,
  handleMcpPost,
  methodNotAllowedMcpResponse,
  type McpRouteDeps,
} from './handler';

const VALID_JWT_SHAPE = 'Bearer aaa.bbb.ccc';

function buildDeps(overrides: Partial<McpRouteDeps> = {}): McpRouteDeps {
  return {
    environment: { BLACKSTORY_MCP_ALLOWED_CLIENT_IDS: 'client-123' },
    rateLimitGuard: createMcpRateLimitGuard({ now: () => 1_700_000_000_000 }),
    authorizeAdminRequest: async () => ({ admin: { clientId: 'client-123' } }),
    handleManagementMcp: async () => Response.json({ ok: true }, { status: 200 }),
    forwardWork: async () => Response.json({ ok: true }, { status: 200 }),
    ...overrides,
  };
}

function mcpPost(
  options: {
    ip?: string;
    authorization?: string;
    origin?: string;
    body?: string;
    headers?: Record<string, string>;
  } = {},
): Request {
  const headers = new Headers(options.headers);
  if (options.ip) headers.set('x-forwarded-for', options.ip);
  if (options.authorization !== undefined) headers.set('authorization', options.authorization);
  if (options.origin !== undefined) headers.set('origin', options.origin);
  return new Request('https://blackstory.app/api/mcp', {
    method: 'POST',
    headers,
    body: options.body ?? '{}',
  });
}

test('returns 404 without calling auth when hosted MCP client allowlist is empty', async () => {
  let authCalled = false;
  const response = await handleMcpPost(
    mcpPost({ ip: '198.51.100.1', authorization: VALID_JWT_SHAPE }),
    buildDeps({
      environment: { BLACKSTORY_MCP_ALLOWED_CLIENT_IDS: '' },
      authorizeAdminRequest: async () => {
        authCalled = true;
        return { admin: { clientId: 'client-123' } };
      },
    }),
  );
  assert.equal(response.status, 404);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.equal(authCalled, false);
});

test('returns 401 with private no-store without calling auth when bearer JWT shape is missing or malformed', async () => {
  let authCalls = 0;
  const deps = buildDeps({
    authorizeAdminRequest: async () => {
      authCalls += 1;
      return { admin: { clientId: 'client-123' } };
    },
  });

  for (const authorization of [undefined, 'Bearer not-a-jwt', 'Basic dXNlcjpwYXNz']) {
    const response = await handleMcpPost(
      mcpPost({
        ip: '198.51.100.2',
        ...(authorization !== undefined ? { authorization } : {}),
      }),
      deps,
    );
    assert.equal(response.status, 401);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.match(response.headers.get('www-authenticate') ?? '', /oauth-protected-resource/);
  }
  assert.equal(authCalls, 0);
});

test('returns 413 when request body exceeds MAX_MCP_BODY_BYTES', async () => {
  let authCalled = false;
  const oversized = 'x'.repeat(MAX_MCP_BODY_BYTES + 1);
  const response = await handleMcpPost(
    mcpPost({
      ip: '198.51.100.3',
      authorization: VALID_JWT_SHAPE,
      body: oversized,
    }),
    buildDeps({
      authorizeAdminRequest: async () => {
        authCalled = true;
        return { admin: { clientId: 'client-123' } };
      },
    }),
  );
  assert.equal(response.status, 413);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.equal(authCalled, false);
});

test('enforces per-IP rate limiting before calling auth and returns 429', async () => {
  let authCalls = 0;
  const deps = buildDeps({
    authorizeAdminRequest: async () => {
      authCalls += 1;
      return { admin: { clientId: 'client-123' } };
    },
  });

  for (let i = 0; i < 5; i += 1) {
    const ok = await handleMcpPost(
      mcpPost({ ip: '198.51.100.4', authorization: VALID_JWT_SHAPE }),
      deps,
    );
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get('cache-control'), 'private, no-store');
  }
  assert.equal(authCalls, 5);

  const limited = await handleMcpPost(
    mcpPost({ ip: '198.51.100.4', authorization: VALID_JWT_SHAPE }),
    deps,
  );
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('cache-control'), 'private, no-store');
  assert.ok(Number(limited.headers.get('retry-after')) >= 5);
  assert.equal(authCalls, 5);
});

test('methodNotAllowedMcpResponse returns 405 with Allow: POST and private no-store', () => {
  const response = methodNotAllowedMcpResponse();
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'POST');
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
});
