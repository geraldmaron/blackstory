/**
 * Cloudflare Worker entrypoint for BlackStory's public read-only MCP server (`mcp.blackstory.app`).
 * Stateless Streamable HTTP over edge-cached `api.blackstory.app/v1/*` with zero Vercel compute
 * and zero Postgres/operator-MCP coupling.
 */
import { createPublicApiClient } from './api-client.js';
import { handlePublicMcpRequest } from './mcp-handler.js';

export type WorkerEnv = {
  readonly PUBLIC_API_BASE_URL?: string;
  readonly PUBLIC_SITE_URL?: string;
  readonly EDGE_CACHE_TTL_SECONDS?: string;
};

type ExecutionContextLike = {
  waitUntil(promise: Promise<unknown>): void;
};

type CloudflareCacheStorage = CacheStorage & { readonly default?: Cache };

const worker = {
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContextLike): Promise<Response> {
    const apiBaseUrl = env.PUBLIC_API_BASE_URL?.trim() || 'https://api.blackstory.app';
    const siteUrl = env.PUBLIC_SITE_URL?.trim() || 'https://blackstory.app';
    const ttlRaw = Number(env.EDGE_CACHE_TTL_SECONDS ?? '1800');
    const edgeCacheTtlSeconds = Number.isFinite(ttlRaw) ? ttlRaw : 1800;

    const cfCache =
      typeof caches !== 'undefined' ? ((caches as CloudflareCacheStorage).default ?? null) : null;

    const apiClient = createPublicApiClient({
      apiBaseUrl,
      edgeCacheTtlSeconds,
      cache: cfCache,
      waitUntil: (promise) => ctx.waitUntil(promise),
    });

    return handlePublicMcpRequest(request, { siteUrl, apiClient });
  },
};

export default worker;
