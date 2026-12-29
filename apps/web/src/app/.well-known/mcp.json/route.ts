/**
 * Public discovery manifest for BlackStory's read-only Model Context Protocol server.
 * Points interactive assistants to `https://mcp.blackstory.app/mcp` while keeping
 * scraping and AI training crawls blocked on blackstory.app.
 */

const MCP_DISCOVERY_MANIFEST = {
  name: 'blackstory-public',
  version: '1.0.0',
  description:
    'Read-only public Model Context Protocol server for BlackStory (History, pinned to place). Returns published records, stories, evidence grades, geographic precision caveats, and canonical attribution links.',
  endpoint: 'https://mcp.blackstory.app/mcp',
  transport: 'streamable-http',
  readOnly: true,
  authentication: 'none',
  tools: [
    'search_records',
    'get_record',
    'find_nearby_records',
    'list_stories',
    'get_story',
    'list_site_surfaces',
  ],
  resources: ['blackstory://release/active', 'blackstory://surfaces/directory'],
  license: {
    prose: 'CC BY 4.0',
    deedUrl: 'https://creativecommons.org/licenses/by/4.0/',
    attributionRequirement:
      'Credit "BlackStory" and link back to the canonical record or page URL.',
    excludes: [
      'Third-party photographs, document scans, book covers, and map tiles (Wikimedia Commons, Open Library, Internet Archive, USGS, OpenFreeMap, OpenStreetMap/OpenMapTiles)',
      'Private community submissions (marked excludeFromTraining)',
    ],
    aiTrainingGranted: false,
  },
  policyUrl: 'https://blackstory.app/ai.txt',
  contact: 'info@blackstory.app',
} as const;

export function GET(): Response {
  return Response.json(MCP_DISCOVERY_MANIFEST, {
    status: 200,
    headers: {
      'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
