/**
 * Maps public routes to quota policies using one synchronous token bucket per warm server
 * instance. Quotas are not shared across instances and do not provide a global spend ceiling.
 * Vector search also checks its database kill switch; global quotas require a shared
 * asynchronous store across callers.
 */
import {
  aggregateDistributedRisk,
  buildRateLimitKey,
  createInMemoryRateLimitStore,
  createRateLimitEvaluator,
  formatRateLimitResponse,
  releaseConcurrency,
  type EndpointClass,
  type QuotaDecision,
  type RateLimitStore,
  type RateLimitSubject,
  type RiskSignal,
} from '@repo/security';

export type PublicRateLimitRequest = {
  readonly method: string;
  readonly path: string;
  readonly subject: RateLimitSubject;
  readonly clientIp?: string;
  readonly userId?: string;
  readonly deviceId?: string;
  readonly sessionId?: string;
  readonly clientAttested?: boolean;
  readonly riskSignals?: readonly RiskSignal[];
};

export type PublicRateLimitGuardDecision = QuotaDecision & {
  readonly endpointClass: EndpointClass;
  readonly key: string;
  readonly riskAggregation?: ReturnType<typeof aggregateDistributedRisk>;
};

export type PublicRateLimitGuardOptions = {
  readonly store?: RateLimitStore;
  readonly now?: () => number;
  readonly riskScoreThreshold?: number;
};

const PUBLIC_PATH_PATTERNS: ReadonlyArray<{ pattern: RegExp; endpointClass: EndpointClass }> = [
  // Bootstrap and compatibility share the static-read quota so unauthenticated traffic cannot
  // hammer release-pointer lookups or version checks without throttling.
  { pattern: /^\/v1\/bootstrap(?:\/|$)/i, endpointClass: 'entityRetrieval' },
  { pattern: /^\/v1\/compatibility(?:\/|$)/i, endpointClass: 'entityRetrieval' },
  { pattern: /^\/v1\/search(?:\/|$)/i, endpointClass: 'search' },
  { pattern: /^\/v1\/map(?:\/|$)/i, endpointClass: 'entityRetrieval' },
  // Stories are released-catalog reads like the map and a record: the same quota class.
  { pattern: /^\/v1\/stories(?:\/|$)/i, endpointClass: 'entityRetrieval' },
  { pattern: /^\/v1\/locations\/geocode(?:\/|$)/i, endpointClass: 'geocoding' },
  { pattern: /^\/v1\/locations\/nearby(?:\/|$)/i, endpointClass: 'nearbyDiscovery' },
  { pattern: /^\/v1\/entities\/[^/]+\/sources(?:\/|$)/i, endpointClass: 'sourceInspection' },
  { pattern: /^\/v1\/entities(?:\/|$)/i, endpointClass: 'entityRetrieval' },
  // Singular `/v1/entity/:id` maps to the same
  // `entityRetrieval` quota as the plural collection form above.
  { pattern: /^\/v1\/entity\/[^/]+(?:\/|$)/i, endpointClass: 'entityRetrieval' },
  { pattern: /^\/v1\/auth\/password-reset(?:\/|$)/i, endpointClass: 'passwordReset' },
  { pattern: /^\/v1\/auth(?:\/|$)/i, endpointClass: 'authentication' },
];

/** Resolves a public API path to an endpoint quota class.  */
export function resolvePublicEndpointClass(path: string, method: string): EndpointClass | null {
  const normalized = path.split('?')[0] ?? path;
  if (method.toUpperCase() !== 'GET' && method.toUpperCase() !== 'HEAD') {
    return null;
  }
  for (const entry of PUBLIC_PATH_PATTERNS) {
    if (entry.pattern.test(normalized)) {
      return entry.endpointClass;
    }
  }
  return null;
}

export function createPublicRateLimitGuard(options: PublicRateLimitGuardOptions = {}) {
  const store = options.store ?? createInMemoryRateLimitStore();
  const evaluator = createRateLimitEvaluator({
    store,
    ...(options.now ? { now: options.now } : {}),
    ...(options.riskScoreThreshold !== undefined
      ? { riskScoreThreshold: options.riskScoreThreshold }
      : {}),
  });
  const now = options.now ?? (() => Date.now());

  return {
    evaluate(request: PublicRateLimitRequest): PublicRateLimitGuardDecision | null {
      const endpointClass = resolvePublicEndpointClass(request.path, request.method);
      if (!endpointClass) {
        return null;
      }

      const key = buildRateLimitKey({
        subject: request.subject,
        endpointClass,
        ...(request.userId ? { userId: request.userId } : {}),
        ...(request.clientIp ? { clientIp: request.clientIp } : {}),
        ...(request.deviceId ? { deviceId: request.deviceId } : {}),
        ...(request.sessionId ? { sessionId: request.sessionId } : {}),
      });

      const riskAggregation = aggregateDistributedRisk(
        request.riskSignals ?? [],
        now(),
        options.riskScoreThreshold,
      );

      const decision = evaluator.evaluate({
        subject: request.subject,
        endpointClass,
        key,
        ...(request.clientAttested !== undefined ? { clientAttested: request.clientAttested } : {}),
        ...(request.riskSignals ? { riskSignals: request.riskSignals } : {}),
      });

      return { ...decision, endpointClass, key, riskAggregation };
    },

    release(key: string): void {
      releaseConcurrency(store, key, now());
    },

    formatDeniedResponse(decision: Extract<QuotaDecision, { allowed: false }>) {
      return formatRateLimitResponse(decision);
    },
  };
}

/**
 * No-op rate-limit guard: every request is allowed, no concurrency slots are
 * tracked. Safe for local dev/simulator sessions where the in-memory quota
 * would otherwise be exhausted by repeated test launches.
 *
 * Enable with `RATE_LIMIT_DISABLED=1` in the server environment. `compose.ts` ignores the flag
 * when `VERCEL_ENV=production`.
 */
export function createNoopRateLimitGuard(): ReturnType<typeof createPublicRateLimitGuard> {
  return {
    evaluate(_request: PublicRateLimitRequest): PublicRateLimitGuardDecision | null {
      return null; // null → caller skips rate-limit enforcement
    },
    release(_key: string): void {
      // no-op
    },
    formatDeniedResponse(decision: Extract<QuotaDecision, { allowed: false }>) {
      return formatRateLimitResponse(decision);
    },
  };
}
