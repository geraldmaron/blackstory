/**
 * Edge-cached client over canonical `api.blackstory.app/v1/*` endpoints.
 *
 * Uses Cloudflare's Cache API (`caches.default`) when available in Workers so repeated agent
 * lookups are served at the edge with zero origin compute. Never caches non-200 responses.
 */
import {
  bootstrapResponseV1Schema,
  type BootstrapResponseV1,
} from '@repo/public-contracts/v1/bootstrap';
import { entityV1Schema, type EntityV1 } from '@repo/public-contracts/v1/entity';
import { mapSourceV1Schema, type MapSourceV1 } from '@repo/public-contracts/v1/map';
import { searchResponseV1Schema, type SearchResponseV1 } from '@repo/public-contracts/v1/search';
import {
  storiesResponseV1Schema,
  storyV1Schema,
  type StoriesResponseV1,
  type StoryV1,
} from '@repo/public-contracts/v1/story';

const CLIENT_HEADER_VALUE = 'mcp-public/1.0.0; api=1';
const DEFAULT_UPSTREAM_TIMEOUT_MS = 8_000;

export type PublicApiClientConfig = {
  readonly apiBaseUrl: string;
  readonly edgeCacheTtlSeconds: number;
  readonly fetchFn?: typeof fetch;
  readonly cache?: Cache | null;
  readonly waitUntil?: (promise: Promise<unknown>) => void;
};

export class UpstreamApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'UpstreamApiError';
    this.status = status;
  }
}

export type PublicApiClient = {
  getBootstrap(): Promise<BootstrapResponseV1>;
  searchRecords(params: URLSearchParams): Promise<SearchResponseV1>;
  getEntity(id: string): Promise<EntityV1>;
  getMap(): Promise<MapSourceV1>;
  listStories(): Promise<StoriesResponseV1>;
  getStory(slug: string): Promise<StoryV1>;
};

export function createPublicApiClient(config: PublicApiClientConfig): PublicApiClient {
  const baseUrl = config.apiBaseUrl.replace(/\/+$/, '');
  const fetchFn = config.fetchFn ?? fetch;
  const ttl = Math.max(60, Math.min(config.edgeCacheTtlSeconds, 86_400));

  async function fetchJson(pathAndQuery: string): Promise<unknown> {
    const url = `${baseUrl}${pathAndQuery}`;
    const cacheKey = new Request(url, { method: 'GET' });
    const cache = config.cache ?? null;

    if (cache) {
      const hit = await cache.match(cacheKey);
      if (hit) {
        return hit.json();
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_UPSTREAM_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetchFn(url, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          accept: 'application/json',
          'x-blackstory-client': CLIENT_HEADER_VALUE,
        },
        signal: controller.signal,
      });
    } catch (error) {
      throw new UpstreamApiError(
        504,
        error instanceof Error
          ? `Upstream timeout or network failure: ${error.message}`
          : 'Upstream unavailable',
      );
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      if (response.status === 404) {
        throw new UpstreamApiError(404, 'Record or story not found in the active public release.');
      }
      if (response.status === 429) {
        throw new UpstreamApiError(429, 'Upstream rate limit reached; retry shortly.');
      }
      throw new UpstreamApiError(response.status, `Upstream API returned HTTP ${response.status}.`);
    }

    const bodyText = await response.text();
    if (cache) {
      const cacheable = new Response(bodyText, {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': `public, s-maxage=${ttl}, stale-while-revalidate=${ttl * 2}`,
        },
      });
      const putPromise = cache.put(cacheKey, cacheable);
      if (config.waitUntil) {
        config.waitUntil(putPromise);
      } else {
        await putPromise;
      }
    }

    return JSON.parse(bodyText) as unknown;
  }

  return {
    async getBootstrap() {
      return bootstrapResponseV1Schema.parse(await fetchJson('/v1/bootstrap'));
    },
    async searchRecords(params: URLSearchParams) {
      const qs = params.toString();
      return searchResponseV1Schema.parse(await fetchJson(`/v1/search${qs ? `?${qs}` : ''}`));
    },
    async getEntity(id: string) {
      return entityV1Schema.parse(await fetchJson(`/v1/entity/${encodeURIComponent(id)}`));
    },
    async getMap() {
      return mapSourceV1Schema.parse(await fetchJson('/v1/map'));
    },
    async listStories() {
      return storiesResponseV1Schema.parse(await fetchJson('/v1/stories'));
    },
    async getStory(slug: string) {
      return storyV1Schema.parse(await fetchJson(`/v1/stories/${encodeURIComponent(slug)}`));
    },
  };
}
