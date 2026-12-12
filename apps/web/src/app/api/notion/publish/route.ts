import { after } from 'next/server';
import { publishApproved } from '../../../../admin/notion/publish';
import { secretsMatch } from '../../../../lib/maintenance/maintenance-policy';

export const runtime = 'nodejs';
// Publication prepares and verifies the full signed catalog before atomic activation.
export const maxDuration = 800;

/**
 * A call only means "look now". What gets published is read from Notion with the site's own
 * token, so nothing in the request is trusted or even parsed.
 */
function run(request: Request, name: 'NOTION_PUBLISH_SECRET' | 'CRON_SECRET'): Response {
  const headers = { 'Cache-Control': 'private, no-store' };
  const secret = process.env[name]?.trim() ?? '';
  if (
    !process.env.NOTION_PUBLISH_TOKEN ||
    !process.env.NOTION_PUBLISH_ACTOR_ID ||
    secret.length < 16 ||
    !secretsMatch(request.headers.get('authorization') ?? '', `Bearer ${secret}`)
  )
    return Response.json({ error: 'Not found' }, { status: 404, headers });
  // Answer first: Notion pauses an automation whose webhook fails, and a release takes a while.
  after(async () => {
    try {
      console.info('[notion] publish run', await publishApproved());
    } catch (error) {
      console.error(
        '[notion] publish run failed',
        error instanceof Error ? error.message : 'unknown error',
      );
    }
  });
  return Response.json({ ok: true }, { status: 202, headers });
}

/** Notion's automation, when Status becomes Publish. */
export async function POST(request: Request): Promise<Response> {
  return run(request, 'NOTION_PUBLISH_SECRET');
}
/** Vercel's daily cron: scheduled stories, and anything a missed call left behind. */
export async function GET(request: Request): Promise<Response> {
  return run(request, 'CRON_SECRET');
}
