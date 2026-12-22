/**
 * GET /admin/api/queue-counts — pending sizes of the queues the sidebar badges.
 *
 * Read-only and counts only: no row bodies leave the database. Each source degrades on its own,
 * so a slow table costs one badge, not the shell. Healthy all-live summaries are cached for 30s
 * with in-flight coalescing; degraded responses bypass the cache so recovery is immediate.
 */
import { authorizeAdminRoute, authErrorResponse } from '../../../../admin/auth/request-auth';
import { loadOpsQueueSummary, type OpsQueueSummary } from '../../../../admin/ops/ops-summary';

const QUEUE_COUNTS_CACHE_TTL_MS = 30_000;

let cachedSummary: { readonly summary: OpsQueueSummary; readonly expiresAt: number } | null = null;
let inFlightSummary: Promise<OpsQueueSummary> | null = null;

function isAllLive(summary: OpsQueueSummary): boolean {
  return (
    summary.submissionsSource === 'live' &&
    summary.researchCaseSource === 'live' &&
    summary.storyPacketsSource === 'live'
  );
}

async function getCachedOpsQueueSummary(): Promise<OpsQueueSummary> {
  const now = Date.now();
  if (cachedSummary && cachedSummary.expiresAt > now) {
    return cachedSummary.summary;
  }
  if (inFlightSummary) {
    return inFlightSummary;
  }
  const pending = loadOpsQueueSummary()
    .then((summary) => {
      if (isAllLive(summary)) {
        cachedSummary = { summary, expiresAt: Date.now() + QUEUE_COUNTS_CACHE_TTL_MS };
      } else {
        cachedSummary = null;
      }
      return summary;
    })
    .finally(() => {
      if (inFlightSummary === pending) {
        inFlightSummary = null;
      }
    });
  inFlightSummary = pending;
  return pending;
}

export async function GET(request: Request): Promise<Response> {
  try {
    await authorizeAdminRoute(request);
    const summary = await getCachedOpsQueueSummary();
    const allLive = isAllLive(summary);
    return Response.json(
      {
        submissions:
          summary.submissionsSource === 'live' ? (summary.submissionsPending ?? 0) : null,
        inbox: summary.researchCaseSource === 'live' ? (summary.researchCasePending ?? 0) : null,
        storyReview:
          summary.storyPacketsSource === 'live' ? (summary.storyPacketsPending ?? 0) : null,
      },
      {
        headers: {
          'Cache-Control': allLive ? 'private, max-age=30' : 'private, no-store',
        },
      },
    );
  } catch (error) {
    return authErrorResponse(error);
  }
}
