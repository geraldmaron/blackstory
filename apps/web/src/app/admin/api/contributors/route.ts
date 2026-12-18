import { authorizeAdminRoute } from '@/admin/auth/request-auth';
import { editorialError, editorialBody } from '@/admin/editorial/http';
import { listContributors, saveContributor } from '@/admin/editorial/store';
import type { EditorialContributorInput } from '@repo/schemas';
export async function GET(request: Request) {
  try {
    const a = await authorizeAdminRoute(request);
    return Response.json({ items: await listContributors(a.uid) });
  } catch (e) {
    return editorialError(e);
  }
}
export async function POST(request: Request) {
  try {
    const a = await authorizeAdminRoute(request),
      b = await editorialBody(request);
    return Response.json({
      id: await saveContributor(
        a,
        b.profile as EditorialContributorInput & { linkToMe?: boolean },
        String(b.reason ?? ''),
      ),
    });
  } catch (e) {
    return editorialError(e);
  }
}
