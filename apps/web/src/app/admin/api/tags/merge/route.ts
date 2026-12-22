import { authorizeAdminRoute } from '@/admin/auth/request-auth';
import { editorialBody, editorialError } from '@/admin/editorial/http';
import { mergeTags } from '@/admin/editorial/tags-store';

export async function POST(request: Request) {
  try {
    const actor = await authorizeAdminRoute(request);
    const body = await editorialBody(request);
    const sourceTagId = String(body.sourceTagId ?? '').trim();
    const targetTagId = String(body.targetTagId ?? '').trim();
    const reason =
      String(body.reason ?? 'Merge duplicate canonical tag').trim() ||
      'Merge duplicate canonical tag';
    return Response.json(await mergeTags(actor, sourceTagId, targetTagId, reason));
  } catch (error) {
    return editorialError(error);
  }
}
