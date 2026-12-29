/**
 * Stateless public read-only MCP Streamable HTTP handler (JSON-RPC 2.0).
 *
 * Security & cost invariants:
 * - Zero module-level mutable request state.
 * - Strict 32 KiB streaming body cap before JSON parsing.
 * - Read-only allowlist of MCP methods (`initialize`, `notifications/initialized`, `ping`,
 *   `tools/list`, `tools/call`, `resources/list`, `resources/read`).
 * - Single canonical data path (`api.blackstory.app/v1/*` + `@repo/public-contracts/destinations`).
 * - Excludes `/v1/search/nearest` (Gemini cost amplification), `/memorial` pin queries (P-01),
 *   quarantine/submissions, and all write/operator tools.
 */
import { allSemanticDestinations } from '@repo/public-contracts/destinations';
import {
  CLAIM_ROLE_RECORD_INDEX,
  recordConfidenceTier,
  recordEvidenceInputs,
} from '@repo/public-contracts/evidence';
import { UpstreamApiError, type PublicApiClient } from './api-client.js';
import {
  PUBLIC_MCP_LICENSE,
  buildPublicMcpEnvelope,
  dignityNoticeFor,
  evidenceSummaryFor,
  geoCaveatForPrecision,
} from './envelope.js';

export const PUBLIC_MCP_SERVER_NAME = 'blackstory-public';
export const PUBLIC_MCP_SERVER_VERSION = '1.0.0';
export const SUPPORTED_PROTOCOL_VERSIONS = ['2025-03-26', '2024-11-05'] as const;
export const MAX_MCP_BODY_BYTES = 32 * 1024;
const MAX_RESULTS_LIMIT = 25;
const MAX_BBOX_DEGREES = 10;
const ENTITY_ID_RE = /^[A-Za-z0-9_-]{1,200}$/;
const STORY_SLUG_RE = /^[a-z0-9-]{1,200}$/;

export type PublicMcpContext = {
  readonly siteUrl: string;
  readonly apiClient: PublicApiClient;
};

type JsonRpcRequest = {
  readonly jsonrpc?: unknown;
  readonly id?: string | number | null;
  readonly method?: unknown;
  readonly params?: unknown;
};

type McpToolDef = {
  readonly name: string;
  readonly description: string;
  readonly annotations: {
    readonly readOnlyHint: true;
    readonly destructiveHint: false;
    readonly idempotentHint: true;
    readonly openWorldHint: false;
  };
  readonly inputSchema: Record<string, unknown>;
};

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

export const PUBLIC_MCP_TOOLS: readonly McpToolDef[] = [
  {
    name: 'search_records',
    description:
      'Search BlackStory published historical records (places, people, schools, organizations, inventions, laws) with qualitative evidence grades and citations. Returns up to 25 bounded results per page.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        q: { type: 'string', maxLength: 300, description: 'Free-text search query.' },
        kind: {
          type: 'string',
          description:
            'Optional entity kind filter (place, person, school, organization, invention, law, institution, publication, event, movement).',
        },
        state: {
          type: 'string',
          maxLength: 2,
          description: 'Optional two-letter USPS state code (e.g. NC, MS, IL).',
        },
        era: {
          type: 'string',
          maxLength: 32,
          description: 'Optional decade or era bucket (e.g. 1900s, 1960s).',
        },
        precision: {
          type: 'string',
          enum: ['exact', 'street', 'neighborhood', 'city', 'region'],
          description: 'Optional geographic precision filter.',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: MAX_RESULTS_LIMIT,
          description: 'Maximum results to return (default 10, max 25).',
        },
        cursor: {
          type: 'string',
          maxLength: 2048,
          description: 'Opaque pagination cursor from a previous search_records response.',
        },
      },
    },
  },
  {
    name: 'get_record',
    description:
      'Fetch one published BlackStory record by entity ID with separated evidence claims vs. index-entry provenance, disputes, retractions, geographic precision caveats (P-03), and canonical attribution.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['id'],
      properties: {
        id: {
          type: 'string',
          pattern: '^[A-Za-z0-9_-]{1,200}$',
          description: 'Published BlackStory entity identifier.',
        },
      },
    },
  },
  {
    name: 'find_nearby_records',
    description:
      'Find published BlackStory records within a U.S. state or bounded geographic bounding box (max 10x10 degrees, up to 25 results). Preserves P-03 precision tiers and P-04 dignity caveats.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        state: {
          type: 'string',
          maxLength: 2,
          description: 'Two-letter USPS state code (e.g. NC, MS). Required if bbox is omitted.',
        },
        bbox: {
          type: 'object',
          additionalProperties: false,
          required: ['west', 'south', 'east', 'north'],
          description: 'Bounding box in WGS84 degrees (max 10 degrees wide and 10 degrees tall).',
          properties: {
            west: { type: 'number', minimum: -180, maximum: 180 },
            south: { type: 'number', minimum: -90, maximum: 90 },
            east: { type: 'number', minimum: -180, maximum: 180 },
            north: { type: 'number', minimum: -90, maximum: 90 },
          },
        },
        kind: { type: 'string', maxLength: 64, description: 'Optional entity kind filter.' },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: MAX_RESULTS_LIMIT,
          description: 'Maximum results (default 15, max 25).',
        },
      },
    },
  },
  {
    name: 'list_stories',
    description:
      'List published BlackStory long-form chapters and presidential entries with canonical URLs, era/place metadata, and summaries (up to 25 items).',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        q: {
          type: 'string',
          maxLength: 200,
          description: 'Optional case-insensitive title/summary filter.',
        },
        format: {
          type: 'string',
          enum: ['chapter', 'entry'],
          description: 'Optional editorial format filter.',
        },
        collection: {
          type: 'string',
          maxLength: 64,
          description: 'Optional collection id (e.g. "presidents").',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: MAX_RESULTS_LIMIT,
          description: 'Maximum stories to return (default 15, max 25).',
        },
      },
    },
  },
  {
    name: 'get_story',
    description:
      'Fetch one published BlackStory story chapter or presidential entry by slug with structured text, inline references, disputes, and canonical attribution.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['slug'],
      properties: {
        slug: {
          type: 'string',
          pattern: '^[a-z0-9-]{1,200}$',
          description: 'Published story or presidential entry slug.',
        },
      },
    },
  },
  {
    name: 'list_site_surfaces',
    description:
      'Return canonical BlackStory public web destinations across Explore, Law, Banned Books, Data, Presidents, Lives Across the Decades, Stories, Sources, Methodology, Errata, and the quiet National Memorial (P-01).',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {},
    },
  },
];

export const PUBLIC_MCP_RESOURCES = [
  {
    uri: 'blackstory://release/active',
    name: 'Active Public Release & Methodology',
    description:
      'Active published release metadata, evidence grading scale, P-01 through P-04 dignity and honesty guardrails, and CC BY 4.0 licensing boundaries.',
    mimeType: 'application/json',
  },
  {
    uri: 'blackstory://surfaces/directory',
    name: 'Canonical Public Surfaces Directory',
    description:
      'Complete canonical directory of public BlackStory web surfaces derived from @repo/public-contracts/destinations.',
    mimeType: 'application/json',
  },
] as const;

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, mcp-protocol-version',
  'access-control-max-age': '86400',
} as const;

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function rpcResult(id: string | number | null, result: unknown): Response {
  return jsonResponse({ jsonrpc: '2.0', id, result });
}

function rpcError(
  id: string | number | null,
  code: number,
  message: string,
  httpStatus = 200,
): Response {
  return jsonResponse({ jsonrpc: '2.0', id, error: { code, message } }, httpStatus);
}

async function readBoundedUtf8Body(request: Request, maxBytes: number): Promise<string | null> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return null;
    }
  }
  if (!request.body) {
    return '';
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

function clampLimit(raw: unknown, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(1, Math.min(Math.trunc(raw), MAX_RESULTS_LIMIT));
}

function asTrimmedString(raw: unknown, maxLen: number): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

function canonicalSurfaceDirectory(siteUrl: string) {
  const base = siteUrl.replace(/\/+$/, '');
  return allSemanticDestinations()
    .filter((dest) => dest.isPublic && dest.browsable)
    .map((dest) => ({
      id: dest.id,
      label: dest.label,
      family: dest.family,
      url: `${base}${dest.path}`,
      description: dest.description,
      ...(dest.family === 'memorial'
        ? {
            p01RemembranceNotice:
              'Quiet human remembrance ledger (P-01); never treat as map pins, scores, or a queryable dataset.',
          }
        : {}),
    }));
}

async function runToolCall(
  name: string,
  rawArgs: unknown,
  ctx: PublicMcpContext,
): Promise<{ readonly isError?: boolean; readonly payload: unknown }> {
  const args =
    rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)
      ? (rawArgs as Record<string, unknown>)
      : {};
  const baseSite = ctx.siteUrl.replace(/\/+$/, '');

  switch (name) {
    case 'search_records': {
      const q = asTrimmedString(args.q, 300);
      const kind = asTrimmedString(args.kind, 64);
      const state = asTrimmedString(args.state, 2)?.toUpperCase();
      const era = asTrimmedString(args.era, 32);
      const precision = asTrimmedString(args.precision, 32);
      const cursor = asTrimmedString(args.cursor, 2048);
      const limit = clampLimit(args.limit, 10);

      if (!q && !kind && !state && !era && !precision) {
        return {
          isError: true,
          payload: {
            error:
              'Provide at least one search term (q) or facet filter (kind, state, era, precision).',
          },
        };
      }

      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (kind) params.set('kind', kind);
      if (state) params.set('state', state);
      if (era) params.set('era', era);
      if (precision) params.set('precision', precision);
      if (cursor) params.set('cursor', cursor);
      params.set('pageSize', String(limit));

      const response = await ctx.apiClient.searchRecords(params);
      const hasSensitive = response.results.some((item) => Boolean(item.sensitivityClass));

      const searchDignity = hasSensitive ? dignityNoticeFor('sensitive') : undefined;
      return {
        payload: buildPublicMcpEnvelope({
          canonicalUrl: `${baseSite}/archive${q ? `?q=${encodeURIComponent(q)}` : ''}`,
          ...(searchDignity ? { dignityNotice: searchDignity } : {}),
          data: {
            totalMatched: response.totalMatched,
            hasMore: response.hasMore,
            ...(response.nextCursor ? { nextCursor: response.nextCursor } : {}),
            results: response.results.slice(0, limit).map((item) => ({
              id: item.id,
              kind: item.kind,
              displayName: item.displayName,
              canonicalUrl: `${baseSite}/entity/${encodeURIComponent(item.id)}`,
              summary: item.summary,
              eraBuckets: item.eraBuckets,
              evidence: evidenceSummaryFor(item.confidenceTier),
              ...(item.sensitivityClass ? { sensitivityClass: item.sensitivityClass } : {}),
            })),
          },
        }),
      };
    }

    case 'get_record': {
      const id = asTrimmedString(args.id, 200);
      if (!id || !ENTITY_ID_RE.test(id)) {
        return {
          isError: true,
          payload: {
            error:
              'Invalid entity id; expected 1-200 alphanumeric, underscore, or hyphen characters.',
          },
        };
      }

      const entity = await ctx.apiClient.getEntity(id);
      const evidenceInputs = recordEvidenceInputs(entity.claims);
      const confidenceTier = recordConfidenceTier(entity.claims);
      const geoCaveat = geoCaveatForPrecision(entity.locationPrecision);
      const dignityNotice = dignityNoticeFor(entity.sensitivityClass ?? entity.sensitivity?.class);

      const independentClaims = entity.claims.filter(
        (claim) => claim.claimRole !== CLAIM_ROLE_RECORD_INDEX,
      );
      const indexEntryClaims = entity.claims.filter(
        (claim) => claim.claimRole === CLAIM_ROLE_RECORD_INDEX,
      );

      return {
        payload: buildPublicMcpEnvelope({
          canonicalUrl: `${baseSite}/entity/${encodeURIComponent(entity.id)}`,
          releaseId: entity.revision.releaseId,
          generatedAt: entity.revision.generatedAt,
          ...(geoCaveat ? { geoCaveat } : {}),
          ...(dignityNotice ? { dignityNotice } : {}),
          data: {
            id: entity.id,
            kind: entity.kind,
            displayName: entity.displayName,
            summary: entity.summary,
            historicalContext: entity.historicalContext,
            locationLabel: entity.locationLabel,
            jurisdictionLabel: entity.jurisdictionLabel,
            locationPrecision: entity.locationPrecision,
            // P-03: expose raw coordinates only for sited (institution/campus) precision.
            ...(geoCaveat?.isExactSite && entity.geoAnchor
              ? { coordinates: { lat: entity.geoAnchor.lat, lng: entity.geoAnchor.lng } }
              : {}),
            eraBuckets: entity.eraBuckets ?? [],
            topicTags: entity.topicTags,
            evidence: {
              ...evidenceSummaryFor(confidenceTier),
              evidenceLineageCount: evidenceInputs.evidenceLineageKeys.length,
              citedLineageCount: evidenceInputs.citedLineageKeys.length,
              activeClaimCount: entity.claims.filter((c) => !c.retraction).length,
              hasDisputes: entity.claims.some((c) => Boolean(c.dispute)),
              hasRetractions: entity.claims.some((c) => Boolean(c.retraction)),
            },
            evidenceClaims: independentClaims.map((claim) => ({
              id: claim.id,
              predicate: claim.predicate,
              object: claim.object,
              confidenceLevel: claim.confidenceLevel,
              citation: claim.citation,
              ...(claim.dispute ? { dispute: claim.dispute } : {}),
              ...(claim.retraction ? { retraction: claim.retraction } : {}),
            })),
            indexEntryProvenance: indexEntryClaims.map((claim) => ({
              id: claim.id,
              predicate: claim.predicate,
              object: claim.object,
              citation: claim.citation,
            })),
            ...(entity.primaryImage
              ? {
                  primaryImageNotice:
                    'Third-party or archival media is excluded from BlackStory CC BY 4.0 prose licensing; verify credit and rightsStatus before reuse.',
                  primaryImage: {
                    alt: entity.primaryImage.alt,
                    credit: entity.primaryImage.credit,
                    rightsStatus: entity.primaryImage.rightsStatus,
                  },
                }
              : {}),
            ...(entity.citingStories ? { citingStories: entity.citingStories } : {}),
            ...(entity.relatedNeighbors ? { relatedNeighbors: entity.relatedNeighbors } : {}),
          },
        }),
      };
    }

    case 'find_nearby_records': {
      const state = asTrimmedString(args.state, 2)?.toUpperCase();
      const kind = asTrimmedString(args.kind, 64)?.toLowerCase();
      const limit = clampLimit(args.limit, 15);
      const rawBbox =
        args.bbox && typeof args.bbox === 'object' && !Array.isArray(args.bbox)
          ? (args.bbox as Record<string, unknown>)
          : undefined;

      if (!state && !rawBbox) {
        return {
          isError: true,
          payload: { error: 'Provide either a 2-letter USPS state code or a bounded bbox.' },
        };
      }

      let bbox: { west: number; south: number; east: number; north: number } | undefined;
      if (rawBbox) {
        const west = Number(rawBbox.west);
        const south = Number(rawBbox.south);
        const east = Number(rawBbox.east);
        const north = Number(rawBbox.north);
        if (
          ![west, south, east, north].every(Number.isFinite) ||
          west >= east ||
          south >= north ||
          east - west > MAX_BBOX_DEGREES ||
          north - south > MAX_BBOX_DEGREES
        ) {
          return {
            isError: true,
            payload: {
              error: `Invalid bbox: require west < east, south < north, and span <= ${MAX_BBOX_DEGREES} degrees on each axis.`,
            },
          };
        }
        bbox = { west, south, east, north };
      }

      const map = await ctx.apiClient.getMap();
      const matches = map.features.filter((feature) => {
        const p = feature.properties;
        if (state && p.statePostalCode?.toUpperCase() !== state) return false;
        if (kind && p.kind.toLowerCase() !== kind) return false;
        if (bbox) {
          const [lng, lat] = feature.geometry.coordinates;
          if (lng < bbox.west || lng > bbox.east || lat < bbox.south || lat > bbox.north) {
            return false;
          }
        }
        return true;
      });

      const sliced = matches.slice(0, limit);
      const hasSensitive = sliced.some((f) =>
        Boolean(dignityNoticeFor(f.properties.sensitivityClass, f.properties.mapTone)),
      );

      const nearbyDignity = hasSensitive ? dignityNoticeFor('sensitive') : undefined;
      return {
        payload: buildPublicMcpEnvelope({
          canonicalUrl: `${baseSite}/archive${state ? `?state=${encodeURIComponent(state)}` : ''}`,
          releaseId: map.releaseId,
          geoCaveat: {
            precision: 'mixed',
            isExactSite: false,
            notice:
              'Records carry distinct geographic precision tiers; check each record geoCaveat before citing an exact address (P-03).',
          },
          ...(nearbyDignity ? { dignityNotice: nearbyDignity } : {}),
          data: {
            totalMatched: matches.length,
            returned: sliced.length,
            records: sliced.map((feature) => {
              const p = feature.properties;
              const caveat = geoCaveatForPrecision(p.geoPrecisionTier);
              return {
                id: p.entityId,
                kind: p.kind,
                displayName: p.displayName,
                canonicalUrl: `${baseSite}${p.href.startsWith('/') ? p.href : `/entity/${encodeURIComponent(p.entityId)}`}`,
                oneLineStory: p.oneLineStory,
                state: p.stateName ?? p.statePostalCode,
                eraBuckets: p.eraBuckets,
                evidence: evidenceSummaryFor(p.confidenceTier),
                geoCaveat: caveat,
                ...(caveat?.isExactSite
                  ? {
                      coordinates: {
                        lat: feature.geometry.coordinates[1],
                        lng: feature.geometry.coordinates[0],
                      },
                    }
                  : {}),
              };
            }),
          },
        }),
      };
    }

    case 'list_stories': {
      const q = asTrimmedString(args.q, 200)?.toLowerCase();
      const format = asTrimmedString(args.format, 16);
      const collection = asTrimmedString(args.collection, 64)?.toLowerCase();
      const limit = clampLimit(args.limit, 15);

      const response = await ctx.apiClient.listStories();
      const filtered = response.stories.filter((story) => {
        if (format && story.format !== format) return false;
        if (collection && story.collection?.id.toLowerCase() !== collection) return false;
        if (q) {
          const hay =
            `${story.title} ${story.summary} ${story.eraLabel ?? ''} ${story.placeLabel ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      return {
        payload: buildPublicMcpEnvelope({
          canonicalUrl:
            collection === 'presidents' ? `${baseSite}/presidents` : `${baseSite}/stories`,
          data: {
            totalMatched: filtered.length,
            returned: Math.min(filtered.length, limit),
            stories: filtered.slice(0, limit).map((story) => ({
              slug: story.slug,
              title: story.title,
              format: story.format,
              canonicalUrl: `${baseSite}${story.webPath}`,
              publishedAt: story.publishedAt,
              eraLabel: story.eraLabel,
              placeLabel: story.placeLabel,
              summary: story.summary,
              ...(story.collection ? { collection: story.collection } : {}),
            })),
          },
        }),
      };
    }

    case 'get_story': {
      const slug = asTrimmedString(args.slug, 200)?.toLowerCase();
      if (!slug || !STORY_SLUG_RE.test(slug)) {
        return {
          isError: true,
          payload: {
            error: 'Invalid story slug; expected lowercase letters, numbers, and hyphens.',
          },
        };
      }

      const story = await ctx.apiClient.getStory(slug);
      return {
        payload: buildPublicMcpEnvelope({
          canonicalUrl: `${baseSite}${story.webPath}`,
          data: {
            slug: story.slug,
            title: story.title,
            format: story.format,
            publishedAt: story.publishedAt,
            eraLabel: story.eraLabel,
            placeLabel: story.placeLabel,
            summary: story.summary,
            ...(story.collection ? { collection: story.collection } : {}),
            body: story.body,
            references: story.references,
          },
        }),
      };
    }

    case 'list_site_surfaces': {
      return {
        payload: buildPublicMcpEnvelope({
          canonicalUrl: `${baseSite}/`,
          data: {
            surfaces: canonicalSurfaceDirectory(ctx.siteUrl),
          },
        }),
      };
    }

    default:
      return {
        isError: true,
        payload: { error: `Unknown tool "${name}".` },
      };
  }
}

export async function handlePublicMcpRequest(
  request: Request,
  ctx: PublicMcpContext,
): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (path === '/health' && (request.method === 'GET' || request.method === 'HEAD')) {
    return jsonResponse({
      status: 'ok',
      service: PUBLIC_MCP_SERVER_NAME,
      version: PUBLIC_MCP_SERVER_VERSION,
      readOnly: true,
      license: PUBLIC_MCP_LICENSE.prose,
    });
  }

  if (
    (path === '/.well-known/mcp.json' || path === '/') &&
    (request.method === 'GET' || request.method === 'HEAD')
  ) {
    return jsonResponse(
      {
        name: PUBLIC_MCP_SERVER_NAME,
        version: PUBLIC_MCP_SERVER_VERSION,
        endpoint: `${url.origin}/mcp`,
        transport: 'streamable-http',
        readOnly: true,
        authentication: 'none',
        tools: PUBLIC_MCP_TOOLS.map((t) => t.name),
        resources: PUBLIC_MCP_RESOURCES.map((r) => r.uri),
        license: PUBLIC_MCP_LICENSE,
      },
      200,
      { 'cache-control': 'public, max-age=3600, s-maxage=3600' },
    );
  }

  if (path !== '/mcp') {
    return jsonResponse({ error: 'not_found' }, 404);
  }

  if (request.method !== 'POST') {
    return jsonResponse(
      { error: 'method_not_allowed', detail: 'Stateless MCP Streamable HTTP accepts POST /mcp.' },
      405,
      { allow: 'POST, OPTIONS' },
    );
  }

  const rawBody = await readBoundedUtf8Body(request, MAX_MCP_BODY_BYTES);
  if (rawBody === null) {
    return rpcError(null, -32600, `Request body exceeds ${MAX_MCP_BODY_BYTES} byte limit.`, 413);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return rpcError(null, -32700, 'Invalid JSON payload.', 400);
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return rpcError(
      null,
      -32600,
      'Expected a single JSON-RPC 2.0 object (batching is disabled).',
      400,
    );
  }

  const rpc = parsed as JsonRpcRequest;
  const id = typeof rpc.id === 'string' || typeof rpc.id === 'number' ? rpc.id : null;
  if (rpc.jsonrpc !== '2.0' || typeof rpc.method !== 'string') {
    return rpcError(id, -32600, 'Invalid JSON-RPC 2.0 request.', 400);
  }

  switch (rpc.method) {
    case 'initialize': {
      const requested =
        rpc.params && typeof rpc.params === 'object'
          ? (rpc.params as { protocolVersion?: unknown }).protocolVersion
          : undefined;
      const protocolVersion =
        typeof requested === 'string' &&
        (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
          ? requested
          : SUPPORTED_PROTOCOL_VERSIONS[0];
      return rpcResult(id, {
        protocolVersion,
        capabilities: {
          tools: { listChanged: false },
          resources: { subscribe: false, listChanged: false },
        },
        serverInfo: {
          name: PUBLIC_MCP_SERVER_NAME,
          version: PUBLIC_MCP_SERVER_VERSION,
        },
        instructions:
          'Read-only public historical archive for BlackStory (History, pinned to place). Always cite BlackStory and link the canonicalUrl; preserve confidence grades, P-02 non-causation limits, P-03 geographic precision caveats, and P-04 dignity standards. Prose is CC BY 4.0; third-party media and community submissions are excluded and AI model training is not granted.',
      });
    }

    case 'notifications/initialized':
      return new Response(null, { status: 202, headers: CORS_HEADERS });

    case 'ping':
      return rpcResult(id, {});

    case 'tools/list':
      return rpcResult(id, { tools: PUBLIC_MCP_TOOLS });

    case 'tools/call': {
      const params =
        rpc.params && typeof rpc.params === 'object'
          ? (rpc.params as { name?: unknown; arguments?: unknown })
          : {};
      if (typeof params.name !== 'string') {
        return rpcError(id, -32602, 'tools/call requires string parameter "name".');
      }
      try {
        const outcome = await runToolCall(params.name, params.arguments, ctx);
        return rpcResult(id, {
          content: [{ type: 'text', text: JSON.stringify(outcome.payload, null, 2) }],
          structuredContent: outcome.payload,
          ...(outcome.isError ? { isError: true } : {}),
        });
      } catch (error) {
        if (error instanceof UpstreamApiError) {
          const errPayload = { error: error.message, status: error.status };
          return rpcResult(id, {
            isError: true,
            content: [{ type: 'text', text: JSON.stringify(errPayload) }],
            structuredContent: errPayload,
          });
        }
        return rpcError(id, -32603, 'Internal error executing public MCP tool.');
      }
    }

    case 'resources/list':
      return rpcResult(id, { resources: PUBLIC_MCP_RESOURCES });

    case 'resources/read': {
      const uri =
        rpc.params && typeof rpc.params === 'object'
          ? (rpc.params as { uri?: unknown }).uri
          : undefined;
      if (uri === 'blackstory://release/active') {
        try {
          const bootstrap = await ctx.apiClient.getBootstrap();
          const payload = buildPublicMcpEnvelope({
            canonicalUrl: `${ctx.siteUrl.replace(/\/+$/, '')}/methodology`,
            releaseId: bootstrap.activeRelease.releaseId,
            generatedAt: bootstrap.activeRelease.generatedAt,
            data: {
              bootstrap,
              evidenceGrades: {
                A: 'High confidence: corroborated by at least two independent non-Wikipedia lineages.',
                B: 'Medium confidence: supported by cited non-Wikipedia source(s) without second independent corroboration.',
                C: 'Low confidence: thin, single-source, or Wikipedia-only signal.',
              },
            },
          });
          return rpcResult(id, {
            contents: [
              { uri, mimeType: 'application/json', text: JSON.stringify(payload, null, 2) },
            ],
          });
        } catch (error) {
          const detail = error instanceof Error ? error.message : 'Unable to read active release.';
          return rpcError(id, -32603, detail);
        }
      }
      if (uri === 'blackstory://surfaces/directory') {
        const payload = buildPublicMcpEnvelope({
          canonicalUrl: `${ctx.siteUrl.replace(/\/+$/, '')}/`,
          data: { surfaces: canonicalSurfaceDirectory(ctx.siteUrl) },
        });
        return rpcResult(id, {
          contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(payload, null, 2) }],
        });
      }
      return rpcError(id, -32602, `Unknown resource URI "${String(uri ?? '')}".`);
    }

    default:
      return rpcError(id, -32601, `Method "${rpc.method}" is not supported.`);
  }
}
