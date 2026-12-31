/**
 * `/v1` public read handlers.
 *
 * Each handler is a pure async function over an already-parsed `ApiRequest` + injected `HandlerDeps`
 * — no `node:http` types leak in here, so handlers are unit-testable without a socket. The
 * `node:http` adapter lives in `./server.ts`.
 *
 * Every 200 body is validated against the corresponding `@repo/public-contracts` zod schema before
 * it is returned (belt-and-suspenders with the port-level validation in `data-access.ts`): a body
 * that fails its contract is a server bug and becomes an `INTERNAL` error, never a malformed
 * payload on the wire.
 *
 * Client attestation posture (Threat model T1/T2; docs/decisions-carryover.md,
 * "Security and abuse assumptions" and "entity source-of-truth precedence"):
 *   - `X-BlackStory-Client` is an abuse-trust signal for direct API callers (mobile), not
 *     authorization. A missing header NEVER hard-denies a read — it feeds rate limits as the
 *     lowest-trust anonymous subject (fail-open for static reads; expensive reads need the header
 *     or they hit `client_header_required` via quota policy).
 *   - Web mutation routes use same-origin request
 *     integrity on Next.js routes instead.
 */
import type { ClientAttestationDecision, ClientAttestationHeaders } from '@repo/security';
import {
  encodeSearchCursor,
  type QueryGuardrailDecisionAllowed,
  type RateLimitSubject,
} from '@repo/security';
import { bootstrapResponseV1Schema } from '@repo/public-contracts/v1/bootstrap';
import { entityV1Schema } from '@repo/public-contracts/v1/entity';
import { mapSourceV1Schema } from '@repo/public-contracts/v1/map';
import {
  storiesResponseV1Schema,
  storyListItemV1Schema,
  storyV1Schema,
} from '@repo/public-contracts/v1/story';
import { searchResponseV1Schema, type SearchResponseV1 } from '@repo/public-contracts/v1/search';
import { evaluateCompatibility } from '@repo/public-contracts/v1/compatibility';
import {
  API_VERSION,
  DEPRECATION_WINDOW_DAYS,
  MIN_SUPPORTED_API_VERSION,
} from '@repo/public-contracts/version';
import { health } from '../index.js';
import type { createPublicRateLimitGuard } from '../rate-limits.js';
import type { createPublicSearchGuard } from '../search-guardrails.js';
import { type PublicSearchHttpQuery } from '../search-guardrails.js';
import { buildMapSourceV1 } from './build-map-source-v1.js';
import type { PublicDataAccess } from './data-access.js';
import {
  API_SECURITY_HEADERS,
  CACHE_CONTROL,
  errorResponse,
  jsonRead,
  permanentRedirectResponse,
  type ApiResponse,
} from './responses.js';
import type { FindNearestEndpoint } from '../vector-search-endpoint.js';
import type { VectorSearchHttpQuery } from '../vector-search-guardrails.js';

/** Parsed request the handlers operate on. The `server.ts` adapter builds this from `node:http`. */
export type ApiRequest = {
  readonly method: string;
  /** Path only, without the query string. */
  readonly path: string;
  readonly query: URLSearchParams;
  /** Header names lowercased; single value per name. */
  readonly headers: Readonly<Record<string, string | undefined>>;
  readonly requestId: string;
  readonly clientIp?: string;
};

export type HandlerDeps = {
  readonly dataAccess: PublicDataAccess;
  readonly clientAttestationGuard: (request: {
    readonly headers: ClientAttestationHeaders;
  }) => Promise<ClientAttestationDecision>;
  readonly rateLimitGuard: ReturnType<typeof createPublicRateLimitGuard>;
  readonly searchGuard: ReturnType<typeof createPublicSearchGuard>;
  /** `find_nearest` semantic search (`/v1/search/nearest`) — undefined disables the route (404),
   * used when vector search isn't configured (e.g. missing embedding API key in an environment). */
  readonly vectorSearch?: FindNearestEndpoint;
};

const ENTITY_ID_PATTERN = /^[A-Za-z0-9_-]{1,200}$/;

// Client-version compatibility floor.

/**
 * Parses the client header into an API major version. Missing or malformed headers return
 * undefined and do not trigger the floor: version guidance is a client UX affordance, never an
 * authorization boundary.
 */
export function parseClientApiVersion(headerValue: string | undefined): string | undefined {
  if (!headerValue) return undefined;
  const apiMatch = /(?:^|;|\s)api=(\d{1,5})\b/i.exec(headerValue);
  if (apiMatch?.[1]) return `v${apiMatch[1]}`;
  return undefined;
}

/** Returns a `426 CLIENT_VERSION_UNSUPPORTED` response when the caller declares an api major below
 * the enforced floor, else `null` (serve normally). */
function enforceClientFloor(request: ApiRequest): ApiResponse | null {
  const clientApiVersion = parseClientApiVersion(request.headers['x-blackstory-client']);
  if (clientApiVersion === undefined) return null;
  const compat = evaluateCompatibility({ clientApiVersion });
  if (compat.supported) return null;
  return errorResponse(
    'CLIENT_VERSION_UNSUPPORTED',
    'This app version is no longer supported. Please update to continue.',
    {
      requestId: request.requestId,
      details: {
        minSupportedApiVersion: MIN_SUPPORTED_API_VERSION,
        currentApiVersion: API_VERSION,
      },
    },
  );
}

// ---------------------------------------------------------------------------
// GET /v1/health
// ---------------------------------------------------------------------------

export function handleHealth(request: ApiRequest): ApiResponse {
  // Exposes the existing `health()` surface posture. No client-header check, no cache (operator sees live).
  return {
    status: 200,
    headers: {
      ...API_SECURITY_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': CACHE_CONTROL.operational,
      'X-Request-Id': request.requestId,
    },
    body: health(),
  };
}

// ---------------------------------------------------------------------------
// GET /v1/compatibility
// ---------------------------------------------------------------------------

export async function handleCompatibility(
  request: ApiRequest,
  deps: HandlerDeps,
): Promise<ApiResponse> {
  const attestation = await deps.clientAttestationGuard({ headers: request.headers });
  const rateLimited = await runRateLimit(request, '/v1/compatibility', deps, attestation);
  if (rateLimited.limitResponse) return rateLimited.limitResponse;

  try {
    const clientApiVersion =
      parseClientApiVersion(request.headers['x-blackstory-client']) ?? API_VERSION;
    const compat = evaluateCompatibility({ clientApiVersion });

    if (!compat.supported) {
      return errorResponse(
        'CLIENT_VERSION_UNSUPPORTED',
        'This app version is no longer supported. Please update to continue.',
        {
          requestId: request.requestId,
          details: {
            minSupportedApiVersion: compat.minSupportedApiVersion,
            currentApiVersion: compat.currentApiVersion,
          },
        },
      );
    }

    // A supported older client receives a Deprecation signal from the compatibility endpoint. The
    // signal is inactive when the current and minimum-supported versions are equal.
    const extraHeaders = compat.softDeprecated ? { Deprecation: 'true' } : undefined;
    return {
      status: 200,
      headers: {
        ...API_SECURITY_HEADERS,
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': CACHE_CONTROL.operational,
        'X-Request-Id': request.requestId,
        ...extraHeaders,
      },
      body: compat,
    };
  } finally {
    rateLimited.release();
  }
}

// ---------------------------------------------------------------------------
// GET /v1/bootstrap
// ---------------------------------------------------------------------------

export async function handleBootstrap(
  request: ApiRequest,
  deps: HandlerDeps,
): Promise<ApiResponse> {
  const floor = enforceClientFloor(request);
  if (floor) return floor;

  // client-header check as a signal only — never denies (fail-open, T2).
  const attestation = await deps.clientAttestationGuard({ headers: request.headers });
  const rateLimited = await runRateLimit(request, '/v1/bootstrap', deps, attestation);
  if (rateLimited.limitResponse) return rateLimited.limitResponse;

  try {
    const pointer = await deps.dataAccess.getReleasePointer();
    if (!pointer) {
      return errorResponse('UPSTREAM_UNAVAILABLE', 'No active release is available yet.', {
        requestId: request.requestId,
      });
    }

    const body = {
      apiVersion: API_VERSION,
      minSupportedApiVersion: MIN_SUPPORTED_API_VERSION,
      deprecationWindowDays: DEPRECATION_WINDOW_DAYS,
      activeRelease: pointer.activeRelease,
      ...(pointer.searchIndexVersion ? { searchIndexVersion: pointer.searchIndexVersion } : {}),
      ...(pointer.contentVersion ? { contentVersion: pointer.contentVersion } : {}),
    };

    const parsed = bootstrapResponseV1Schema.safeParse(body);
    if (!parsed.success) {
      return internalContractError(request);
    }
    return jsonRead(parsed.data, {
      requestId: request.requestId,
      cacheControl: CACHE_CONTROL.releasePointer,
      ifNoneMatch: request.headers['if-none-match'],
    });
  } finally {
    rateLimited.release();
  }
}

// ---------------------------------------------------------------------------
// GET /v1/entity/:id
// ---------------------------------------------------------------------------

export async function handleEntity(
  request: ApiRequest,
  entityId: string,
  deps: HandlerDeps,
): Promise<ApiResponse> {
  const floor = enforceClientFloor(request);
  if (floor) return floor;

  // Strict id-format validation BEFORE use (T4 deep-link injection): never concatenate an
  // unvalidated id into a lookup path.
  if (!ENTITY_ID_PATTERN.test(entityId)) {
    return errorResponse('INVALID_REQUEST', 'Malformed entity id.', {
      requestId: request.requestId,
    });
  }

  const attestation = await deps.clientAttestationGuard({ headers: request.headers });

  const rateLimited = await runRateLimit(request, '/v1/entity/' + entityId, deps, attestation);
  if (rateLimited.limitResponse) return rateLimited.limitResponse;

  try {
    const pointer = await deps.dataAccess.getReleasePointer();
    if (!pointer) {
      return errorResponse('UPSTREAM_UNAVAILABLE', 'No active release is available yet.', {
        requestId: request.requestId,
      });
    }

    const entity = await deps.dataAccess.getEntity(pointer.activeRelease.releaseId, entityId);
    if (!entity) {
      // Look up published redirects on every miss to keep the backend sequence identical for
      // missing, unpublished and absorbed ids. A redirect exposes only the already-public id
      // and its published survivor.
      const redirectTo = await deps.dataAccess.getEntityRedirect(
        pointer.activeRelease.releaseId,
        entityId,
      );
      // The target is re-validated against the same id grammar the request had to pass: a
      // Location header is a value this surface emits, and it is built from a database row.
      if (redirectTo !== undefined && ENTITY_ID_PATTERN.test(redirectTo)) {
        // Confirm the survivor is actually published before pointing anyone at it; a redirect to
        // another 404 is worse than the 404 the reader already had.
        const survivor = await deps.dataAccess.getEntity(
          pointer.activeRelease.releaseId,
          redirectTo,
        );
        if (survivor) {
          return permanentRedirectResponse(`/v1/entity/${redirectTo}`, {
            requestId: request.requestId,
          });
        }
      }
      // IDENTICAL 404 for nonexistent AND unpublished — a client must not distinguish them (T3).
      return notFoundEntity(request);
    }

    const parsed = entityV1Schema.safeParse(entity);
    if (!parsed.success) {
      return internalContractError(request);
    }
    return jsonRead(parsed.data, {
      requestId: request.requestId,
      cacheControl: CACHE_CONTROL.releasedCatalog,
      ifNoneMatch: request.headers['if-none-match'],
    });
  } finally {
    rateLimited.release();
  }
}

/** The single canonical NOT_FOUND envelope. Kept in one place so "unpublished" and "nonexistent"
 * are provably byte-identical (modulo the per-request id). */
function notFoundEntity(request: ApiRequest): ApiResponse {
  return errorResponse('NOT_FOUND', 'No such entity in the active release.', {
    requestId: request.requestId,
  });
}

// ---------------------------------------------------------------------------
// GET /v1/map
// ---------------------------------------------------------------------------

/**
 * Release-coupled redacted GeoJSON FeatureCollection for Explore (`docs/decisions-carryover.md`,
 * "Explore basemap and live map source").
 */
export async function handleMap(request: ApiRequest, deps: HandlerDeps): Promise<ApiResponse> {
  const floor = enforceClientFloor(request);
  if (floor) return floor;

  const attestation = await deps.clientAttestationGuard({ headers: request.headers });

  const rateLimited = await runRateLimit(request, '/v1/map', deps, attestation);
  if (rateLimited.limitResponse) return rateLimited.limitResponse;

  try {
    const pointer = await deps.dataAccess.getReleasePointer();
    if (!pointer) {
      return errorResponse('UPSTREAM_UNAVAILABLE', 'No active release is available yet.', {
        requestId: request.requestId,
      });
    }

    const releaseId = pointer.activeRelease.releaseId;
    const entities = await deps.dataAccess.listEntities(releaseId);
    const body = buildMapSourceV1(releaseId, entities, {
      generatedAt: pointer.activeRelease.generatedAt,
    });

    const parsed = mapSourceV1Schema.safeParse(body);
    if (!parsed.success) {
      return internalContractError(request);
    }
    return jsonRead(parsed.data, {
      requestId: request.requestId,
      cacheControl: CACHE_CONTROL.releasedCatalog,
      ifNoneMatch: request.headers['if-none-match'],
    });
  } finally {
    rateLimited.release();
  }
}

// ---------------------------------------------------------------------------
// GET /v1/stories and /v1/stories/{slug}
// ---------------------------------------------------------------------------

const STORY_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Every published story in the active release, as list items (no body), newest first. */
export async function handleStories(request: ApiRequest, deps: HandlerDeps): Promise<ApiResponse> {
  const floor = enforceClientFloor(request);
  if (floor) return floor;

  const attestation = await deps.clientAttestationGuard({ headers: request.headers });
  const rateLimited = await runRateLimit(request, '/v1/stories', deps, attestation);
  if (rateLimited.limitResponse) return rateLimited.limitResponse;

  try {
    const pointer = await deps.dataAccess.getReleasePointer();
    if (!pointer) {
      return errorResponse('UPSTREAM_UNAVAILABLE', 'No active release is available yet.', {
        requestId: request.requestId,
      });
    }
    const releaseId = pointer.activeRelease.releaseId;
    const stories = await deps.dataAccess.listStories(releaseId);
    // `storyListItemV1Schema` strips the body, sources and byline: the list is for choosing.
    const parsed = storiesResponseV1Schema.safeParse({
      releaseId,
      stories: stories.map((story) => storyListItemV1Schema.parse(story)),
    });
    if (!parsed.success) {
      return internalContractError(request);
    }
    return jsonRead(parsed.data, {
      requestId: request.requestId,
      cacheControl: CACHE_CONTROL.releasedCatalog,
      ifNoneMatch: request.headers['if-none-match'],
    });
  } finally {
    rateLimited.release();
  }
}

/** One published story by slug. Unknown and unpublished slugs share one 404. */
export async function handleStory(
  request: ApiRequest,
  slug: string,
  deps: HandlerDeps,
): Promise<ApiResponse> {
  const floor = enforceClientFloor(request);
  if (floor) return floor;

  if (slug.length > 200 || !STORY_SLUG_PATTERN.test(slug)) {
    return errorResponse('INVALID_REQUEST', 'Malformed story slug.', {
      requestId: request.requestId,
    });
  }

  const attestation = await deps.clientAttestationGuard({ headers: request.headers });
  const rateLimited = await runRateLimit(request, '/v1/stories/' + slug, deps, attestation);
  if (rateLimited.limitResponse) return rateLimited.limitResponse;

  try {
    const pointer = await deps.dataAccess.getReleasePointer();
    if (!pointer) {
      return errorResponse('UPSTREAM_UNAVAILABLE', 'No active release is available yet.', {
        requestId: request.requestId,
      });
    }
    const stories = await deps.dataAccess.listStories(pointer.activeRelease.releaseId);
    const story = stories.find((candidate) => candidate.slug === slug);
    if (!story) {
      return errorResponse('NOT_FOUND', 'No such story in the active release.', {
        requestId: request.requestId,
      });
    }
    const parsed = storyV1Schema.safeParse(story);
    if (!parsed.success) {
      return internalContractError(request);
    }
    return jsonRead(parsed.data, {
      requestId: request.requestId,
      cacheControl: CACHE_CONTROL.releasedCatalog,
      ifNoneMatch: request.headers['if-none-match'],
    });
  } finally {
    rateLimited.release();
  }
}

// ---------------------------------------------------------------------------
// GET /v1/search
// ---------------------------------------------------------------------------

export async function handleSearch(request: ApiRequest, deps: HandlerDeps): Promise<ApiResponse> {
  const floor = enforceClientFloor(request);
  if (floor) return floor;

  const attestation = await deps.clientAttestationGuard({ headers: request.headers });

  const rateLimited = await runRateLimit(request, '/v1/search', deps, attestation);
  if (rateLimited.limitResponse) return rateLimited.limitResponse;

  try {
    const decision = deps.searchGuard.evaluate({
      method: 'GET',
      path: '/v1/search',
      query: toSearchHttpQuery(request.query),
    });
    // `evaluate` returns null only for a non-search path; we always pass the search path here.
    if (decision === null) {
      return internalContractError(request);
    }
    if (!decision.allowed) {
      return errorResponse('INVALID_REQUEST', decision.message, {
        requestId: request.requestId,
        details: { reason: decision.reason },
      });
    }

    const pointer = await deps.dataAccess.getReleasePointer();
    if (!pointer) {
      return errorResponse('UPSTREAM_UNAVAILABLE', 'No active release is available yet.', {
        requestId: request.requestId,
      });
    }

    const page = await deps.dataAccess.search(decision.canonical, {
      releaseId: pointer.activeRelease.releaseId,
    });

    const body: SearchResponseV1 = {
      results: [...page.results],
      facets: page.facets,
      totalMatched: page.totalMatched,
      hasMore: page.hasMore,
      ...(page.hasMore ? { nextCursor: mintCursor(decision) } : {}),
    };

    const parsed = searchResponseV1Schema.safeParse(body);
    if (!parsed.success) {
      return internalContractError(request);
    }
    return jsonRead(parsed.data, {
      requestId: request.requestId,
      cacheControl: CACHE_CONTROL.releasedRead,
      ifNoneMatch: request.headers['if-none-match'],
    });
  } finally {
    rateLimited.release();
  }
}

/** Opaque cursor cryptographically bound to the canonical query hash (T3): a client cannot forge a
 * cursor to jump scan position or change the query mid-walk. Mirrors the web handler's encoding —
 * embed the CURRENT depth so the guardrail's own +1 lands on exactly the next page. */
function mintCursor(decision: QueryGuardrailDecisionAllowed): string {
  const offset = (decision.canonical.depth - 1) * decision.canonical.pageSize;
  return encodeSearchCursor({
    v: 1,
    depth: decision.canonical.depth,
    queryHash: decision.queryHash,
    position: String(offset + decision.canonical.pageSize),
  });
}

const SEARCH_QUERY_KEYS = [
  'q',
  'kind',
  'state',
  'precision',
  'releaseId',
  'status',
  'era',
  'sort',
  'pageSize',
  'cursor',
  'dateFrom',
  'dateTo',
  // Prohibited-shape keys are forwarded (not dropped) so the guardrail denies them explicitly.
  'sql',
  'regex',
  'pattern',
  'orderBy',
  'fields',
  'select',
] as const;

function toSearchHttpQuery(query: URLSearchParams): PublicSearchHttpQuery {
  const out: Record<string, string> = {};
  for (const key of SEARCH_QUERY_KEYS) {
    const value = query.get(key);
    if (value !== null) out[key] = value;
  }
  return out as PublicSearchHttpQuery;
}

// ---------------------------------------------------------------------------
// GET /v1/search/nearest
// ---------------------------------------------------------------------------

const VECTOR_SEARCH_QUERY_KEYS = [
  'q',
  'kind',
  'state',
  'eraBucket',
  'k',
  'distanceThreshold',
] as const;

function toVectorSearchHttpQuery(query: URLSearchParams): VectorSearchHttpQuery {
  const out: Record<string, string> = {};
  for (const key of VECTOR_SEARCH_QUERY_KEYS) {
    const value = query.get(key);
    if (value !== null) out[key] = value;
  }
  return out as VectorSearchHttpQuery;
}

/** `find_nearest` semantic search delegates guard/rate-limit/kill-switch composition to
 * `createFindNearestEndpoint` (`vector-search-endpoint.ts`) this handler only adapts the
 * `ApiRequest`/`ApiResponse` shapes this directory's other handlers use. */
export async function handleVectorSearch(
  request: ApiRequest,
  deps: HandlerDeps,
): Promise<ApiResponse> {
  const floor = enforceClientFloor(request);
  if (floor) return floor;

  if (!deps.vectorSearch) {
    return errorResponse('NOT_FOUND', 'No such resource.', { requestId: request.requestId });
  }

  const result = await deps.vectorSearch.handle({
    method: request.method,
    path: request.path,
    query: toVectorSearchHttpQuery(request.query),
    headers: request.headers,
    subject: 'anonymous',
    ...(request.clientIp ? { clientIp: request.clientIp } : {}),
  });

  if (result.status === 200) {
    return jsonRead(result.body, {
      requestId: request.requestId,
      cacheControl: CACHE_CONTROL.releasedRead,
    });
  }

  const extraHeaders = result.status === 429 ? { ...result.headers } : undefined;
  return {
    status: result.status,
    headers: {
      ...API_SECURITY_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': CACHE_CONTROL.operational,
      'X-Request-Id': request.requestId,
      ...extraHeaders,
    },
    body: { ...result.body, requestId: request.requestId },
  };
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

const RATE_LIMIT_SUBJECT: RateLimitSubject = 'anonymous';

/** Runs the rate-limit guard and returns a denial response (if any) plus a `release` that frees the
 * concurrency slot. `clientAttested` feeds the evaluator for expensive-read trust. */
async function runRateLimit(
  request: ApiRequest,
  path: string,
  deps: HandlerDeps,
  attestation: ClientAttestationDecision,
): Promise<{ readonly limitResponse: ApiResponse | null; readonly release: () => void }> {
  const decision = deps.rateLimitGuard.evaluate({
    method: 'GET',
    path,
    subject: RATE_LIMIT_SUBJECT,
    clientAttested: attestation.verified,
    ...(request.clientIp ? { clientIp: request.clientIp } : {}),
  });

  if (decision === null) {
    return { limitResponse: null, release: () => {} };
  }
  if (!decision.allowed) {
    const formatted = deps.rateLimitGuard.formatDeniedResponse(decision);
    const retryAfter = formatted.headers?.['Retry-After'];
    return {
      limitResponse: errorResponse('RATE_LIMITED', 'Rate limit exceeded. Retry later.', {
        requestId: request.requestId,
        ...(retryAfter ? { extraHeaders: { 'Retry-After': String(retryAfter) } } : {}),
      }),
      release: () => {},
    };
  }
  return {
    limitResponse: null,
    release: () => deps.rateLimitGuard.release(decision.key),
  };
}

function internalContractError(request: ApiRequest): ApiResponse {
  return errorResponse('INTERNAL', 'The server produced an unexpected response.', {
    requestId: request.requestId,
  });
}
