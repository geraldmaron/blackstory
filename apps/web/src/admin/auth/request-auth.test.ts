/**
 * Unit tests for admin API request authorization: who the caller is, what the route requires,
 * and what a denial looks like on the wire.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import {
  authErrorResponse,
  createAdminRouteAuthorizer,
  createCachedSupabaseVerifier,
  managementTokenClaimsAllowed,
  type SupabaseAuthOperations,
} from './request-auth';
import { AdminRouteUndeclaredError } from './route-permissions';
import { StaffPermissionDeniedError } from './staff-permissions';
import type { StaffRole } from './staff-permissions';
import type { SupabaseUserVerifier } from './supabase-session-authorizer';

/** A token that verifies, for a staff account holding exactly the given role. */
function verifierForRole(role: StaffRole): SupabaseUserVerifier {
  return {
    async getUser() {
      return {
        data: {
          user: {
            id: `uid-${role}`,
            email: `${role}@blackstory.test`,
            app_metadata: { app_role: role },
          },
        },
        error: null,
      };
    },
  };
}

function adminRequest(method: string, path: string): Request {
  return new Request(`https://blackstory.test${path}`, {
    method,
    headers: { authorization: 'Bearer verified-token' },
  });
}

async function authorize(role: StaffRole, method: string, path: string) {
  return createAdminRouteAuthorizer(verifierForRole(role)).authorize(adminRequest(method, path));
}

test('a write route denies an authenticated caller whose role lacks the permission', async () => {
  await assert.rejects(
    () => authorize('publication', 'POST', '/admin/api/research-cases/case-1/transition'),
    (error: unknown) => {
      assert.ok(error instanceof StaffPermissionDeniedError);
      assert.equal(error.role, 'publication');
      assert.equal(error.permission, 'research:write');
      return true;
    },
  );

  const response = authErrorResponse(
    new StaffPermissionDeniedError('publication', 'research:write'),
  );
  assert.equal(response.status, 403);
  const body = (await response.json()) as { error: string; code: string };
  assert.equal(body.code, 'ADMIN_PERMISSION_DENIED');
  assert.match(body.error, /research:write/);
});

test('a write route admits an authenticated caller whose role holds the permission', async () => {
  const caller = await authorize('research', 'POST', '/admin/api/research-cases/case-1/transition');
  assert.equal(caller.role, 'research');
  assert.equal(caller.email, 'research@blackstory.test');
  assert.equal(caller.uid, 'uid-research');
});

test('bulk catalog decisions are closed to every role but admin', async () => {
  for (const role of ['research', 'publication', 'security'] as const) {
    await assert.rejects(
      () => authorize(role, 'POST', '/admin/api/catalog/bulk-decision'),
      StaffPermissionDeniedError,
    );
  }
  const caller = await authorize('admin', 'POST', '/admin/api/catalog/bulk-decision');
  assert.equal(caller.role, 'admin');
});

test('promotion and release staging are closed to research and security', async () => {
  for (const path of [
    '/admin/api/research-cases/case-1/promote',
    '/admin/api/releases/stage',
  ] as const) {
    await assert.rejects(() => authorize('research', 'POST', path), StaffPermissionDeniedError);
    await assert.rejects(() => authorize('security', 'POST', path), StaffPermissionDeniedError);
    assert.equal((await authorize('publication', 'POST', path)).role, 'publication');
    assert.equal((await authorize('admin', 'POST', path)).role, 'admin');
  }
});

test('read routes admit every staff role', async () => {
  for (const role of ['admin', 'research', 'publication', 'security', 'observer'] as const) {
    assert.equal((await authorize(role, 'GET', '/admin/api/audit')).role, role);
    assert.equal((await authorize(role, 'GET', '/admin/api/auth/me')).role, role);
  }
});

test('observer is refused every non-GET, including routes any staff role may call', async () => {
  // These three only require STAFF_READ in the table; the fence must hold regardless.
  for (const [method, path] of [
    ['DELETE', '/admin/api/stories/s1'],
    ['POST', '/admin/api/work/w1/decisions'],
    ['POST', '/admin/api/work/w1/retry'],
    ['POST', '/admin/api/stories'],
  ] as const) {
    await assert.rejects(() => authorize('observer', method, path), StaffPermissionDeniedError);
  }
});

test('a route with no declared permission is denied even to an admin', async () => {
  await assert.rejects(
    () => authorize('admin', 'POST', '/admin/api/switches'),
    AdminRouteUndeclaredError,
  );
  await assert.rejects(
    () => authorize('admin', 'POST', '/admin/api/catalog/apply'),
    AdminRouteUndeclaredError,
  );

  const response = authErrorResponse(
    new AdminRouteUndeclaredError('POST', '/admin/api/catalog/apply'),
  );
  assert.equal(response.status, 403);
  const body = (await response.json()) as { error: string; code: string };
  assert.equal(body.code, 'ADMIN_ROUTE_UNDECLARED');
  // The path the caller probed is not echoed back to them.
  assert.ok(!body.error.includes('/admin/api/catalog/apply'));
});

test('an unverified token is refused before the route is consulted', async () => {
  const failing: SupabaseUserVerifier = {
    async getUser() {
      return { data: { user: null }, error: { message: 'token expired' } };
    },
  };
  await assert.rejects(() =>
    createAdminRouteAuthorizer(failing).authorize(adminRequest('GET', '/admin/api/audit')),
  );
});

test('a request without a role claim is refused', async () => {
  const roleless: SupabaseUserVerifier = {
    async getUser() {
      return {
        data: { user: { id: 'uid-0', email: 'nobody@blackstory.test', app_metadata: {} } },
        error: null,
      };
    },
  };
  await assert.rejects(() =>
    createAdminRouteAuthorizer(roleless).authorize(adminRequest('GET', '/admin/api/audit')),
  );
});

test('authErrorResponse keeps typed authorization messages', async () => {
  const { ServerAdminAuthorizationError } = await import('./server-authorization');
  const response = authErrorResponse(
    new ServerAdminAuthorizationError(
      'ADMIN_BEARER_TOKEN_REQUIRED',
      'An administrator bearer token is required',
    ),
  );
  assert.equal(response.status, 401);
  const body = (await response.json()) as { error: string; code: string };
  assert.equal(body.code, 'ADMIN_BEARER_TOKEN_REQUIRED');
  assert.match(body.error, /bearer token/i);
});

test('authErrorResponse does not expose unexpected provider errors', async () => {
  const response = authErrorResponse(new Error('provider internal detail'));
  assert.equal(response.status, 401);
  const body = (await response.json()) as { error: string };
  assert.equal(body.error, 'Unauthorized');
});

test('verified agent clients are restricted to management routes even with an admin owner', async () => {
  const owner = verifierForRole('admin');
  const authorizer = createAdminRouteAuthorizer({
    async getUser(token) {
      return { ...(await owner.getUser(token)), clientId: 'allowed-client' };
    },
  });
  const caller = await authorizer.authorize(adminRequest('GET', '/admin/api/work'));
  assert.equal(caller.admin.clientId, 'allowed-client');
  const library = await authorizer.authorize(adminRequest('GET', '/admin/api/sources/library'));
  assert.equal(library.admin.clientId, 'allowed-client');
  await assert.rejects(
    authorizer.authorize(adminRequest('POST', '/admin/api/sources/library')),
    /no declared permission/,
  );
  await assert.rejects(
    authorizer.authorize(adminRequest('GET', '/admin/api/auth/me')),
    /restricted to management/,
  );
  await assert.rejects(
    authorizer.authorize(adminRequest('POST', '/admin/api/catalog/bulk-decision')),
    /restricted to management/,
  );
});

test('OAuth resource binding rejects other audiences and unapproved clients', () => {
  const url = 'https://project.supabase.co';
  const base = { iss: `${url}/auth/v1`, aud: 'authenticated' };
  assert.equal(managementTokenClaimsAllowed(base, url, 'client-one'), true);
  assert.equal(
    managementTokenClaimsAllowed({ ...base, client_id: 'client-one' }, url, 'client-one'),
    false,
  );
  const oauth = { ...base, aud: 'https://blackstory.app/api/mcp', client_id: 'client-one' };
  assert.equal(managementTokenClaimsAllowed(oauth, url, 'client-one'), true);
  assert.equal(
    managementTokenClaimsAllowed({ ...oauth, aud: [oauth.aud] }, url, 'client-one'),
    true,
  );
  for (const aud of [
    `https://attacker.example/?resource=${oauth.aud}`,
    `${oauth.aud}.attacker.example`,
    [oauth.aud, null],
    { includes: () => true },
    null,
    42,
  ]) {
    assert.equal(managementTokenClaimsAllowed({ ...oauth, aud }, url, 'client-one'), false);
  }
  assert.equal(
    managementTokenClaimsAllowed({ ...oauth, client_id: 'client-two' }, url, 'client-one'),
    false,
  );
  assert.equal(
    managementTokenClaimsAllowed(
      { ...oauth, iss: 'https://other.supabase.co/auth/v1' },
      url,
      'client-one',
    ),
    false,
  );
  assert.equal(
    managementTokenClaimsAllowed({ ...oauth, aud: 'https://other.example/api' }, url, 'client-one'),
    false,
  );
});

test('cached verifier reuses verified tokens by SHA-256 digest within TTL', async () => {
  const issuerUrl = 'https://project.supabase.co';
  let nowMs = 1_700_000_000_000;
  let getUserCalls = 0;
  let getClaimsCalls = 0;
  const cache = new Map();
  const rawToken = 'secret-jwt-token-value';

  const auth: SupabaseAuthOperations = {
    async getUser() {
      getUserCalls += 1;
      return {
        data: {
          user: {
            id: 'uid-admin',
            email: 'admin@blackstory.test',
            app_metadata: { app_role: 'admin' },
          },
        },
        error: null,
      };
    },
    async getClaims() {
      getClaimsCalls += 1;
      return {
        data: {
          claims: {
            iss: `${issuerUrl}/auth/v1`,
            aud: 'authenticated',
            exp: Math.floor((nowMs + 120_000) / 1000),
          },
        },
        error: null,
      };
    },
  };

  const verifier = createCachedSupabaseVerifier({
    auth,
    issuerUrl,
    allowedClients: '',
    cache,
    now: () => nowMs,
  });

  const first = await verifier.getUser(rawToken);
  const second = await verifier.getUser(rawToken);
  assert.equal(first.data.user?.id, 'uid-admin');
  assert.equal(second.data.user?.id, 'uid-admin');
  assert.equal(getUserCalls, 1);
  assert.equal(getClaimsCalls, 1);

  const expectedKey = createHash('sha256').update(rawToken).digest('hex');
  assert.equal(cache.has(expectedKey), true);
  assert.equal(cache.has(rawToken), false);

  // After 20s TTL expires, verifier re-validates upstream.
  nowMs += 20_001;
  await verifier.getUser(rawToken);
  assert.equal(getUserCalls, 2);
  assert.equal(getClaimsCalls, 2);
});

test('cached verifier deduplicates concurrent in-flight calls for the same token', async () => {
  const issuerUrl = 'https://project.supabase.co';
  const nowMs = 1_700_000_000_000;
  let getUserCalls = 0;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });

  const auth: SupabaseAuthOperations = {
    async getUser() {
      getUserCalls += 1;
      await gate;
      return {
        data: {
          user: {
            id: 'uid-1',
            email: 'staff@blackstory.test',
            app_metadata: { app_role: 'research' },
          },
        },
        error: null,
      };
    },
    async getClaims() {
      return {
        data: {
          claims: {
            iss: `${issuerUrl}/auth/v1`,
            aud: 'authenticated',
            exp: Math.floor((nowMs + 60_000) / 1000),
          },
        },
        error: null,
      };
    },
  };

  const verifier = createCachedSupabaseVerifier({
    auth,
    issuerUrl,
    allowedClients: '',
    now: () => nowMs,
  });

  const p1 = verifier.getUser('concurrent-token');
  const p2 = verifier.getUser('concurrent-token');
  release();
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1.data.user?.id, 'uid-1');
  assert.equal(r2.data.user?.id, 'uid-1');
  assert.equal(getUserCalls, 1);
});

test('cached verifier clamps expiry to exp - 1s and skips nearly-expired tokens', async () => {
  const issuerUrl = 'https://project.supabase.co';
  let nowMs = 1_700_000_000_000;
  let expSeconds = Math.floor((nowMs + 5_000) / 1000);
  let calls = 0;

  const auth: SupabaseAuthOperations = {
    async getUser() {
      calls += 1;
      return {
        data: {
          user: {
            id: 'uid-1',
            email: 'staff@blackstory.test',
            app_metadata: { app_role: 'admin' },
          },
        },
        error: null,
      };
    },
    async getClaims() {
      return {
        data: {
          claims: { iss: `${issuerUrl}/auth/v1`, aud: 'authenticated', exp: expSeconds },
        },
        error: null,
      };
    },
  };

  const verifier = createCachedSupabaseVerifier({
    auth,
    issuerUrl,
    allowedClients: '',
    now: () => nowMs,
  });

  await verifier.getUser('short-lived');
  assert.equal(calls, 1);

  // 3.5s later (< 4s clamped expiry): still cached.
  nowMs += 3_500;
  await verifier.getUser('short-lived');
  assert.equal(calls, 1);

  // At 4.1s (> exp - 1s): must re-verify even though < 20s TTL.
  nowMs += 600;
  expSeconds = Math.floor((nowMs + 500) / 1000);
  await verifier.getUser('short-lived');
  assert.equal(calls, 2);

  // Token with <= 1s remaining is never cached.
  await verifier.getUser('short-lived');
  assert.equal(calls, 3);
});

test('cached verifier never caches errors, invalid claims, or thrown failures', async () => {
  const issuerUrl = 'https://project.supabase.co';
  const nowMs = 1_700_000_000_000;
  const cache = new Map();
  let mode: 'user_error' | 'claims_error' | 'bad_aud' | 'throw' = 'user_error';
  let calls = 0;

  const auth: SupabaseAuthOperations = {
    async getUser() {
      calls += 1;
      if (mode === 'throw') throw new Error('network down');
      if (mode === 'user_error') {
        return { data: { user: null }, error: { message: 'revoked' } };
      }
      return {
        data: {
          user: {
            id: 'uid-1',
            email: 'staff@blackstory.test',
            app_metadata: { app_role: 'admin' },
          },
        },
        error: null,
      };
    },
    async getClaims() {
      if (mode === 'claims_error') {
        return { data: null, error: { message: 'bad signature' } };
      }
      return {
        data: {
          claims: {
            iss: `${issuerUrl}/auth/v1`,
            aud: mode === 'bad_aud' ? 'other-api' : 'authenticated',
            exp: Math.floor((nowMs + 60_000) / 1000),
          },
        },
        error: null,
      };
    },
  };

  const verifier = createCachedSupabaseVerifier({
    auth,
    issuerUrl,
    allowedClients: '',
    cache,
    now: () => nowMs,
  });

  assert.ok((await verifier.getUser('tok')).error);
  assert.equal(cache.size, 0);

  mode = 'claims_error';
  assert.ok((await verifier.getUser('tok')).error);
  assert.equal(cache.size, 0);

  mode = 'bad_aud';
  assert.ok((await verifier.getUser('tok')).error);
  assert.equal(cache.size, 0);

  mode = 'throw';
  await assert.rejects(() => verifier.getUser('tok'), /network down/);
  assert.equal(cache.size, 0);
  assert.equal(calls, 4);
});

test('cached verifier evicts oldest entries beyond maxEntries', async () => {
  const issuerUrl = 'https://project.supabase.co';
  const nowMs = 1_700_000_000_000;
  const cache = new Map();
  let calls = 0;

  const auth: SupabaseAuthOperations = {
    async getUser() {
      calls += 1;
      return {
        data: {
          user: {
            id: 'uid-1',
            email: 'staff@blackstory.test',
            app_metadata: { app_role: 'admin' },
          },
        },
        error: null,
      };
    },
    async getClaims() {
      return {
        data: {
          claims: {
            iss: `${issuerUrl}/auth/v1`,
            aud: 'authenticated',
            exp: Math.floor((nowMs + 60_000) / 1000),
          },
        },
        error: null,
      };
    },
  };

  const verifier = createCachedSupabaseVerifier({
    auth,
    issuerUrl,
    allowedClients: '',
    cache,
    now: () => nowMs,
    maxEntries: 64,
  });

  for (let i = 0; i < 70; i += 1) {
    await verifier.getUser(`token-${i}`);
  }
  assert.equal(cache.size, 64);
  assert.equal(calls, 70);

  // Oldest entry (token-0) was evicted, newest (token-69) is still cached.
  await verifier.getUser('token-69');
  assert.equal(calls, 70);
  await verifier.getUser('token-0');
  assert.equal(calls, 71);
});
