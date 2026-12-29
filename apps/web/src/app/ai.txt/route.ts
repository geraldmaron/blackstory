/**
 * Serve /ai.txt using the shared AI_TRAINING_USER_AGENTS list. Crawler directives are courtesy
 * signals aligned with Cloudflare's edge `ai_training: block` rule and /robots.txt.
 */
import { AI_TRAINING_USER_AGENTS } from '../../lib/traffic-class/agent-lists';

function buildAiTxt(): string {
  const lines = [
    '# ai.txt - BlackStory automated crawling and AI training notice',
    '# Courtesy signal aligned with /robots.txt and edge bot-management blocking.',
    '#',
    '# Automated scraping and AI training crawls against blackstory.app are disallowed',
    '# (Disallow: /) and blocked at the edge to keep a solo-funded public archive online.',
    '#',
    "# License: BlackStory's own written prose (articles, summaries, analysis) is published",
    '# under CC BY 4.0: https://creativecommons.org/licenses/by/4.0/',
    '# Attribution required: credit "BlackStory" and link back to the original page.',
    '#',
    '# Excluded from that license: third-party photographs, document scans, book covers,',
    '# map tiles (Wikimedia Commons, Open Library, Internet Archive, USGS, OpenFreeMap,',
    '# OpenStreetMap/OpenMapTiles), and private community submissions (marked',
    '# excludeFromTraining). Those materials carry their own terms and no reuse or',
    '# AI-training grant from BlackStory.',
    '#',
    '# Academic, journalistic, or archival researchers seeking a bulk snapshot may contact',
    '# info@blackstory.app. Requests are reviewed individually with no standing grant for',
    '# AI model training.',
    '#',
    '# Real-time assistant queries (MCP): interactive assistants answering a user question',
    "# may use BlackStory's public read-only Model Context Protocol server instead of",
    '# scraping HTML:',
    '#   Endpoint: https://mcp.blackstory.app/mcp (Streamable HTTP, read-only, no auth)',
    '#   Manifest: https://blackstory.app/.well-known/mcp.json',
    '# Responses carry CC BY 4.0 attribution metadata for BlackStory prose, exclude',
    '# third-party media and community submissions, and grant no AI model training rights.',
    '',
    ...AI_TRAINING_USER_AGENTS.flatMap((userAgent) => [
      `User-Agent: ${userAgent}`,
      'Disallow: /',
      '',
    ]),
  ];
  return lines.join('\n');
}

export function GET(): Response {
  return new Response(buildAiTxt(), {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    },
  });
}
