/**
 * Public general contact / message intake endpoint (`POST /support/api`).
 * Delegates to `./handler.ts` so the Next.js route module exports only HTTP handlers.
 */
import { buildDefaultSupportRouteDependencies, handleSupportMessageRequest } from './handler';

export const runtime = 'nodejs';

export async function POST(request: Request): Promise<Response> {
  return handleSupportMessageRequest(request, buildDefaultSupportRouteDependencies());
}
