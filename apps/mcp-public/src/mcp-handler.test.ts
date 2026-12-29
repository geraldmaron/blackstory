import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { EntityV1 } from '@repo/public-contracts/v1/entity';
import type { MapSourceV1 } from '@repo/public-contracts/v1/map';
import type { SearchResponseV1 } from '@repo/public-contracts/v1/search';
import type { StoriesResponseV1, StoryV1 } from '@repo/public-contracts/v1/story';
import { UpstreamApiError, type PublicApiClient } from './api-client.js';
import {
  MAX_MCP_BODY_BYTES,
  type PUBLIC_MCP_TOOLS,
  handlePublicMcpRequest,
} from './mcp-handler.js';

const MOCK_ENTITY: EntityV1 = {
  id: 'ent_mf_bank_001',
  kind: 'organization',
  displayName: 'Mechanics and Farmers Bank',
  summary: 'Black-owned bank chartered in Durham, North Carolina in 1907.',
  historicalContext: 'Anchored Parrish Street financial institutions.',
  locationLabel: 'Durham, North Carolina',
  jurisdictionLabel: 'Durham County, North Carolina',
  locationPrecision: 'city',
  relevanceExplanation: 'Documented Black financial institution.',
  recordMaturity: 'published',
  researchCoverage: 'substantial',
  topicTags: ['banking', 'durham'],
  sensitivityClass: 'standard',
  geoAnchor: {
    lat: 35.994,
    lng: -78.8986,
    geohash: 'dnru80',
    matchMethod: 'geocoder',
  },
  claims: [
    {
      id: 'clm_1',
      predicate: 'founded',
      object: 'Chartered in 1907 in Durham, NC.',
      confidenceLevel: 'high',
      claimRole: 'evidence',
      citation: {
        source: 'ncga.gov',
        label: 'NC General Assembly Charter',
        href: 'https://example.org/charter',
      },
    },
    {
      id: 'clm_2',
      predicate: 'milestone',
      object: 'Survived the 1933 bank holiday.',
      confidenceLevel: 'high',
      claimRole: 'evidence',
      citation: {
        source: 'richmondfed.org',
        label: 'Federal Reserve Bank of Richmond',
        href: 'https://www.richmondfed.org/mf-bank',
      },
    },
    {
      id: 'clm_idx',
      predicate: 'indexed_in',
      object: 'Indexed in historical directory.',
      claimRole: 'record_index',
      confidenceLevel: 'low',
      citation: {
        source: 'example.org',
        label: 'Directory Index',
        href: 'https://example.org/index',
      },
    },
  ],
  timeline: [],
  revision: {
    releaseId: 'rel_20261228_test',
    generatedAt: '2026-12-28T00:00:00.000Z',
    recordUpdatedAt: '2026-12-28T00:00:00.000Z',
  },
};

const MOCK_SEARCH: SearchResponseV1 = {
  results: [
    {
      id: 'ent_mf_bank_001',
      kind: 'organization',
      displayName: 'Mechanics and Farmers Bank',
      summary: 'Black-owned bank chartered in Durham, NC.',
      matchedOn: 'displayName',
      matchedText: 'Mechanics and Farmers Bank',
      explanation: 'Matched display name',
      eraBuckets: ['1900s'],
      notabilityLabels: [],
      confidenceTier: 'high',
    },
  ],
  facets: {
    kind: { organization: 1 },
    status: {},
    era: { '1900s': 1 },
    theme: {},
    state: { NC: 1 },
    recordMaturity: { published: 1 },
    researchCoverage: { substantial: 1 },
  },
  totalMatched: 1,
  hasMore: false,
};

const MOCK_MAP: MapSourceV1 = {
  releaseId: 'rel_20261228_test',
  features: [
    {
      type: 'Feature',
      id: 'ent_mf_bank_001',
      geometry: { type: 'Point', coordinates: [-78.8986, 35.994] },
      properties: {
        entityId: 'ent_mf_bank_001',
        href: '/entity/ent_mf_bank_001',
        kind: 'organization',
        displayName: 'Mechanics and Farmers Bank',
        oneLineStory: 'Chartered in Durham in 1907.',
        precision: 'city',
        geoPrecisionTier: 'city',
        eraBuckets: ['1900s'],
        notabilityLabels: [],
        evidenceCount: 2,
        confidenceTier: 'high',
        topicTags: ['banking'],
        shade: 'copper',
        glyph: 'institution',
        statePostalCode: 'NC',
        stateName: 'North Carolina',
      },
    },
  ],
};

const MOCK_STORIES: StoriesResponseV1 = {
  releaseId: 'rel_20261228_test',
  stories: [
    {
      slug: 'the-count',
      title: 'The Count',
      format: 'chapter',
      publishedAt: '2026-05-01',
      eraLabel: '1860-1870',
      placeLabel: 'United States',
      summary: 'How the census recorded households after emancipation.',
      webPath: '/stories/the-count',
    },
  ],
};

const MOCK_STORY: StoryV1 = {
  ...MOCK_STORIES.stories[0]!,
  releaseId: 'rel_20261228_test',
  contributors: [],
  body: [{ type: 'paragraph', runs: [{ t: 'text', text: 'Documented census history.' }] }],
  references: [],
};

function makeClient(overrides: Partial<PublicApiClient> = {}): PublicApiClient {
  return {
    async getBootstrap() {
      return {
        apiVersion: 'v1',
        minSupportedApiVersion: 'v1',
        deprecationWindowDays: 90,
        activeRelease: {
          releaseId: 'rel_20261228_test',
          generatedAt: '2026-12-28T00:00:00.000Z',
          recordUpdatedAt: '2026-12-28T00:00:00.000Z',
        },
        searchIndexVersion: 'v1',
        contentVersion: 'v1',
      };
    },
    async searchRecords() {
      return MOCK_SEARCH;
    },
    async getEntity() {
      return MOCK_ENTITY;
    },
    async getMap() {
      return MOCK_MAP;
    },
    async listStories() {
      return MOCK_STORIES;
    },
    async getStory() {
      return MOCK_STORY;
    },
    ...overrides,
  };
}

function mcpPost(body: unknown) {
  return new Request('https://mcp.blackstory.app/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('@repo/mcp-public stateless Streamable HTTP handler', () => {
  const ctx = { siteUrl: 'https://blackstory.app', apiClient: makeClient() };

  it('serves health and .well-known/mcp.json discovery metadata', async () => {
    const health = await handlePublicMcpRequest(
      new Request('https://mcp.blackstory.app/health'),
      ctx,
    );
    assert.equal(health.status, 200);
    const healthJson = (await health.json()) as { readOnly: boolean; license: string };
    assert.equal(healthJson.readOnly, true);
    assert.equal(healthJson.license, 'CC BY 4.0');

    const wellKnown = await handlePublicMcpRequest(
      new Request('https://mcp.blackstory.app/.well-known/mcp.json'),
      ctx,
    );
    assert.equal(wellKnown.status, 200);
    const wkJson = (await wellKnown.json()) as {
      endpoint: string;
      license: { aiTrainingGranted: boolean };
    };
    assert.equal(wkJson.endpoint, 'https://mcp.blackstory.app/mcp');
    assert.equal(wkJson.license.aiTrainingGranted, false);
  });

  it('rejects GET /mcp with 405 and oversized bodies with 413', async () => {
    const getRes = await handlePublicMcpRequest(new Request('https://mcp.blackstory.app/mcp'), ctx);
    assert.equal(getRes.status, 405);

    const bigBody = 'x'.repeat(MAX_MCP_BODY_BYTES + 16);
    const bigRes = await handlePublicMcpRequest(mcpPost(bigBody), ctx);
    assert.equal(bigRes.status, 413);
  });

  it('handles initialize and tools/list with strictly read-only tool annotations', async () => {
    const initRes = await handlePublicMcpRequest(
      mcpPost({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2025-03-26' },
      }),
      ctx,
    );
    const initJson = (await initRes.json()) as { result: { protocolVersion: string } };
    assert.equal(initJson.result.protocolVersion, '2025-03-26');

    const listRes = await handlePublicMcpRequest(
      mcpPost({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
      ctx,
    );
    const listJson = (await listRes.json()) as { result: { tools: typeof PUBLIC_MCP_TOOLS } };
    assert.equal(listJson.result.tools.length, 6);
    assert.ok(listJson.result.tools.every((t) => t.annotations.readOnlyHint === true));
  });

  it('enforces P-03 city coordinate suppression, claim-role separation, and CC BY 4.0 envelope on get_record', async () => {
    const res = await handlePublicMcpRequest(
      mcpPost({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'get_record', arguments: { id: 'ent_mf_bank_001' } },
      }),
      ctx,
    );
    const json = (await res.json()) as {
      result: {
        structuredContent: {
          attribution: { canonicalUrl: string };
          license: { prose: string; aiTrainingGranted: boolean };
          notices: { p02NonCausation: string; p03GeoPrecision: { isExactSite: boolean } };
          data: {
            coordinates?: unknown;
            evidence: { evidenceGrade: string; evidenceLineageCount: number };
            evidenceClaims: unknown[];
            indexEntryProvenance: unknown[];
          };
        };
      };
    };
    const envelope = json.result.structuredContent;
    assert.equal(
      envelope.attribution.canonicalUrl,
      'https://blackstory.app/entity/ent_mf_bank_001',
    );
    assert.equal(envelope.license.prose, 'CC BY 4.0');
    assert.equal(envelope.license.aiTrainingGranted, false);
    assert.equal(envelope.notices.p03GeoPrecision.isExactSite, false);
    assert.equal(envelope.data.coordinates, undefined);
    assert.equal(envelope.data.evidence.evidenceGrade, 'A');
    assert.equal(envelope.data.evidence.evidenceLineageCount, 2);
    assert.equal(envelope.data.evidenceClaims.length, 2);
    assert.equal(envelope.data.indexEntryProvenance.length, 1);
  });

  it('rejects oversized bbox on find_nearby_records and invalid ids on get_record', async () => {
    const badBbox = await handlePublicMcpRequest(
      mcpPost({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'find_nearby_records',
          arguments: { bbox: { west: -120, south: 25, east: -70, north: 50 } },
        },
      }),
      ctx,
    );
    const badBboxJson = (await badBbox.json()) as { result: { isError: boolean } };
    assert.equal(badBboxJson.result.isError, true);

    const badId = await handlePublicMcpRequest(
      mcpPost({
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: { name: 'get_record', arguments: { id: '../secret' } },
      }),
      ctx,
    );
    const badIdJson = (await badId.json()) as { result: { isError: boolean } };
    assert.equal(badIdJson.result.isError, true);
  });

  it('lists all public site surfaces with P-01 Memorial quiet notice and handles upstream 404 gracefully', async () => {
    const surfacesRes = await handlePublicMcpRequest(
      mcpPost({
        jsonrpc: '2.0',
        id: 6,
        method: 'tools/call',
        params: { name: 'list_site_surfaces', arguments: {} },
      }),
      ctx,
    );
    const surfacesJson = (await surfacesRes.json()) as {
      result: {
        structuredContent: {
          data: { surfaces: Array<{ id: string; p01RemembranceNotice?: string }> };
        };
      };
    };
    const memorial = surfacesJson.result.structuredContent.data.surfaces.find(
      (s) => s.id === 'memorial',
    );
    assert.ok(memorial?.p01RemembranceNotice);

    const notFoundCtx = {
      siteUrl: 'https://blackstory.app',
      apiClient: makeClient({
        async getEntity() {
          throw new UpstreamApiError(404, 'Record not found.');
        },
      }),
    };
    const nfRes = await handlePublicMcpRequest(
      mcpPost({
        jsonrpc: '2.0',
        id: 7,
        method: 'tools/call',
        params: { name: 'get_record', arguments: { id: 'ent_missing' } },
      }),
      notFoundCtx,
    );
    const nfJson = (await nfRes.json()) as { result: { isError: boolean } };
    assert.equal(nfJson.result.isError, true);
  });
});
