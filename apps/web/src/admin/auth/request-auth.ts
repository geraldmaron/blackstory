/**
 * Server request authorization through verified Supabase Auth JWTs.
 *
 * Two steps, and a route needs both: `authorizeAdminRequest` establishes who the caller is,
 * and `authorizeAdminRoute` then checks that the caller's staff role holds the authority the
 * route declares in `route-permissions.ts`. Authentication alone lets any staff account call
 * any route, so routes call `authorizeAdminRoute`.
 */
import { createHash } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { StaffRole } from './staff-permissions';
import { AdminRouteUndeclaredError, STAFF_READ, findAdminRouteAccess } from './route-permissions';
import { ServerAdminAuthorizationError, type AdminRequestHeaders } from './server-authorization';
import {
  StaffPermissionDeniedError,
  assertStaffPermission,
  isReadMethod,
  isReadOnlyStaffRole,
} from './staff-permissions';
import {
  SupabaseSessionAuthorizationError,
  createSupabaseSessionAuthorizer,
  readSupabaseServerConfig,
  type SupabaseAuthUserRecord,
  type SupabaseUserVerifier,
  type VerifiedSupabaseAdminIdentity,
} from './supabase-session-authorizer';

export type ResolvedAdminCaller = {
  readonly mode: 'supabase';
  readonly email: string;
  readonly uid: string;
  readonly role: StaffRole;
  readonly admin: VerifiedSupabaseAdminIdentity;
};

const VERIFY_CACHE_TTL_MS = 20_000;
const VERIFY_CACHE_MAX_ENTRIES = 64;
const EXPIRY_SAFETY_BUFFER_MS = 1_000;

type SupabaseVerificationResult = Awaited<ReturnType<SupabaseUserVerifier['getUser']>>;

export type SupabaseAuthClaims = {
  readonly iss?: unknown;
  readonly aud?: unknown;
  readonly client_id?: unknown;
  readonly exp?: unknown;
};

export type SupabaseAuthOperations = {
  getUser(accessToken: string): Promise<{
    readonly data: { readonly user: SupabaseAuthUserRecord | null };
    readonly error: { readonly message: string } | null;
  }>;
  getClaims(accessToken: string): Promise<{
    readonly data: { readonly claims: SupabaseAuthClaims } | null;
    readonly error: { readonly message: string } | null;
  }>;
};

type CachedVerificationEntry = {
  readonly result: SupabaseVerificationResult;
  readonly expiresAt: number;
  readonly scopeKey: string;
};

const supabaseClients = new Map<string, SupabaseClient>();
const defaultVerifiedTokenCache = new Map<string, CachedVerificationEntry>();
const defaultInFlightVerifications = new Map<string, Promise<SupabaseVerificationResult>>();

/** Reuse one client per (url, anonKey) so Supabase keeps its internal JWKS cache warm. */
function getSupabaseClient(url: string, anonKey: string): SupabaseClient {
  const key = createHash('sha256').update(`${url}\0${anonKey}`).digest('hex');
  const existing = supabaseClients.get(key);
  if (existing) return existing;
  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  supabaseClients.set(key, client);
  return client;
}

function tokenCacheKey(accessToken: string): string {
  return createHash('sha256').update(accessToken).digest('hex');
}

function readCachedVerification(
  cache: Map<string, CachedVerificationEntry>,
  cacheKey: string,
  scopeKey: string,
  nowMs: number,
): SupabaseVerificationResult | null {
  const entry = cache.get(cacheKey);
  if (!entry) return null;
  if (entry.expiresAt <= nowMs) {
    cache.delete(cacheKey);
    return null;
  }
  if (entry.scopeKey !== scopeKey) return null;
  // Refresh insertion order for LRU eviction.
  cache.delete(cacheKey);
  cache.set(cacheKey, entry);
  return entry.result;
}

function writeCachedVerification(
  cache: Map<string, CachedVerificationEntry>,
  cacheKey: string,
  entry: CachedVerificationEntry,
  maxEntries: number,
): void {
  cache.delete(cacheKey);
  while (cache.size >= maxEntries) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey === undefined) break;
    cache.delete(oldestKey);
  }
  cache.set(cacheKey, entry);
}

/**
 * Verifies a Supabase access token with short-lived, bounded in-memory caching and in-flight
 * deduplication. Only verified tokens with a valid JWT `exp` claim are cached, keyed by SHA-256
 * digest (never the raw token), and clamped before token expiry. Errors are never cached.
 */
export function createCachedSupabaseVerifier(options: {
  readonly auth: SupabaseAuthOperations;
  readonly issuerUrl: string;
  readonly allowedClients: string;
  readonly cache?: Map<string, CachedVerificationEntry>;
  readonly inFlight?: Map<string, Promise<SupabaseVerificationResult>>;
  readonly now?: () => number;
  readonly ttlMs?: number;
  readonly maxEntries?: number;
}): SupabaseUserVerifier {
  const cache = options.cache ?? new Map<string, CachedVerificationEntry>();
  const inFlight = options.inFlight ?? new Map<string, Promise<SupabaseVerificationResult>>();
  const now = options.now ?? Date.now;
  const ttlMs = options.ttlMs ?? VERIFY_CACHE_TTL_MS;
  const maxEntries = options.maxEntries ?? VERIFY_CACHE_MAX_ENTRIES;
  const scopeKey = `${options.issuerUrl}\0${options.allowedClients}`;

  return {
    async getUser(accessToken: string): Promise<SupabaseVerificationResult> {
      const cacheKey = tokenCacheKey(accessToken);
      const cached = readCachedVerification(cache, cacheKey, scopeKey, now());
      if (cached) return cached;

      const flightKey = `${scopeKey}\0${cacheKey}`;
      const pending = inFlight.get(flightKey);
      if (pending) return pending;

      const verification = (async (): Promise<SupabaseVerificationResult> => {
        const result = await options.auth.getUser(accessToken);
        if (result.error || !result.data.user) return result;
        const claims = await options.auth.getClaims(accessToken);
        if (claims.error || !claims.data)
          return { data: { user: null }, error: { message: 'Token claims could not be verified' } };
        const payload = claims.data.claims;
        if (!managementTokenClaimsAllowed(payload, options.issuerUrl, options.allowedClients))
          return {
            data: { user: null },
            error: { message: 'Token issuer, resource or client is invalid' },
          };
        const clientId = payload.client_id;
        const verified: SupabaseVerificationResult = {
          ...result,
          ...(typeof clientId === 'string' ? { clientId } : {}),
        };
        const exp = payload.exp;
        if (typeof exp === 'number' && Number.isFinite(exp)) {
          const currentMs = now();
          const expMs = exp * 1000;
          const expiresAt = Math.min(currentMs + ttlMs, expMs - EXPIRY_SAFETY_BUFFER_MS);
          if (expiresAt > currentMs) {
            writeCachedVerification(
              cache,
              cacheKey,
              { result: verified, expiresAt, scopeKey },
              maxEntries,
            );
          }
        }
        return verified;
      })().finally(() => {
        if (inFlight.get(flightKey) === verification) {
          inFlight.delete(flightKey);
        }
      });

      inFlight.set(flightKey, verification);
      return verification;
    },
  };
}

function supabaseVerifierFromEnv(
  environment: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): SupabaseUserVerifier {
  const { url, anonKey } = readSupabaseServerConfig(environment);
  const client = getSupabaseClient(url, anonKey);
  return createCachedSupabaseVerifier({
    auth: client.auth,
    issuerUrl: url,
    allowedClients: environment.BLACKSTORY_MCP_ALLOWED_CLIENT_IDS ?? '',
    cache: defaultVerifiedTokenCache,
    inFlight: defaultInFlightVerifications,
  });
}

/** OAuth tokens must name this resource; a valid token for another API is not authority here. */
export function managementTokenClaimsAllowed(
  payload: { iss?: unknown; aud?: unknown; client_id?: unknown },
  issuerUrl: string,
  allowedClients: string,
): boolean {
  if (payload.iss !== `${issuerUrl.replace(/\/$/u, '')}/auth/v1`) return false;
  if (
    typeof payload.aud !== 'string' &&
    !(Array.isArray(payload.aud) && payload.aud.every((audience) => typeof audience === 'string'))
  )
    return false;
  const audiences: string[] = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (payload.client_id === undefined) return audiences.includes('authenticated');
  return (
    typeof payload.client_id === 'string' &&
    payload.client_id.length > 0 &&
    allowedClients
      .split(',')
      .map((id) => id.trim())
      .includes(payload.client_id) &&
    audiences.some((audience) => audience === 'https://blackstory.app/api/mcp')
  );
}

/** One line, bounded length: log records must not be forgeable by their own subject. */
function sanitizeForLog(value: unknown): string {
  const text = value instanceof Error ? `${value.name}: ${value.message}` : String(value);
  return text.replace(/[\r\n\u2028\u2029]+/g, ' ').slice(0, 500);
}

/**
 * Authenticate, then enforce the route's declared authority.
 *
 * Takes the whole request rather than its headers: the method and path are what select the rule,
 * and a caller that cannot supply them cannot be authorized. A path the table does not cover is
 * denied, so a route added without a rule is closed rather than open.
 */
export function createAdminRouteAuthorizer(verifier: SupabaseUserVerifier) {
  const sessions = createSupabaseSessionAuthorizer(verifier);
  return {
    async authorize(request: Request): Promise<ResolvedAdminCaller> {
      const caller = callerFrom(await sessions.assertAuthenticated(request.headers));
      const { pathname } = new URL(request.url);
      if (
        caller.admin.clientId &&
        !pathname.startsWith('/admin/api/work') &&
        pathname !== '/admin/api/sources/library'
      )
        throw new SupabaseSessionAuthorizationError(
          'ADMIN_SESSION_INVALID',
          'Agent access is restricted to management work',
        );
      if (isReadOnlyStaffRole(caller.role) && !isReadMethod(request.method)) {
        throw new StaffPermissionDeniedError(caller.role, 'research:write');
      }
      const access = findAdminRouteAccess(request.method, pathname);
      if (!access) {
        throw new AdminRouteUndeclaredError(request.method, pathname);
      }
      if (access !== STAFF_READ) {
        assertStaffPermission(caller.role, access);
      }
      return caller;
    },
  };
}

function callerFrom(identity: {
  readonly email: string;
  readonly role: StaffRole;
  readonly admin: VerifiedSupabaseAdminIdentity;
}): ResolvedAdminCaller {
  return {
    mode: 'supabase',
    email: identity.email,
    uid: identity.admin.uid,
    role: identity.role,
    admin: identity.admin,
  };
}

/** Authentication only. Use `authorizeAdminRoute` from a route: this grants no authority check. */
export async function authorizeAdminRequest(
  headers: AdminRequestHeaders,
): Promise<ResolvedAdminCaller> {
  return callerFrom(
    await createSupabaseSessionAuthorizer(supabaseVerifierFromEnv()).assertAuthenticated(headers),
  );
}

export async function authorizeAdminRoute(request: Request): Promise<ResolvedAdminCaller> {
  return createAdminRouteAuthorizer(supabaseVerifierFromEnv()).authorize(request);
}

/**
 * Whether an error came from the auth gate rather than from the route's own work. Routes that
 * map their domain errors to 400 or 404 ask this first, so a 403 is not relabeled on the way out.
 */
export function isAdminAuthorizationError(error: unknown): boolean {
  return (
    error instanceof SupabaseSessionAuthorizationError ||
    error instanceof ServerAdminAuthorizationError ||
    error instanceof StaffPermissionDeniedError ||
    error instanceof AdminRouteUndeclaredError
  );
}

export function authErrorResponse(error: unknown): Response {
  if (error instanceof StaffPermissionDeniedError) {
    return Response.json(
      {
        error: `Your role (${error.role}) cannot perform this action. It requires ${error.permission}.`,
        code: 'ADMIN_PERMISSION_DENIED',
      },
      { status: 403 },
    );
  }
  if (error instanceof AdminRouteUndeclaredError) {
    // The path is logged, not returned: what the table does or does not cover is not something a
    // caller needs told back.
    console.error(
      'admin route has no declared permission',
      sanitizeForLog(`${error.method} ${error.pathname}`),
    );
    return Response.json(
      {
        error: 'This admin route declares no permission and is closed.',
        code: 'ADMIN_ROUTE_UNDECLARED',
      },
      { status: 403 },
    );
  }
  if (error instanceof SupabaseSessionAuthorizationError) {
    return Response.json(
      { error: error.message, code: error.code },
      { status: error.code === 'ADMIN_SESSION_INVALID' ? 401 : 403 },
    );
  }
  if (error instanceof ServerAdminAuthorizationError) {
    return Response.json({ error: error.message, code: error.code }, { status: 401 });
  }
  // Newlines stripped, length capped. An auth failure can carry a value the caller supplied
  // (a header, a token fragment), and logging it verbatim lets that value forge extra log lines
  // that read as though the server wrote them (CodeQL js/log-injection).
  console.error('admin auth failure', sanitizeForLog(error));
  return Response.json({ error: 'Unauthorized' }, { status: 401 });
}
