/**
 * GET /admin/api/search?q=<query> — live multi-object workspace search for ⌘K.
 * Staff-authenticated; never cached.
 */
import { authorizeAdminRoute, authErrorResponse } from '../../../../admin/auth/request-auth';
import { searchAdminWorkspace } from '../../../../admin/lib/global-search';

export async function GET(request: Request): Promise<Response> {
  try {
    await authorizeAdminRoute(request);
    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q') ?? '';
    const items = await searchAdminWorkspace(q);
    return Response.json({ items }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return authErrorResponse(error);
  }
}
