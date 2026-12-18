import { authorizeAdminRoute } from '@/admin/auth/request-auth';
import { editorialBody, editorialError } from '@/admin/editorial/http';
import { listTags, saveTag } from '@/admin/editorial/tags-store';
import type { EditorialTagMutation } from '@repo/schemas';

export async function GET(request: Request) {
  try {
    await authorizeAdminRoute(request);
    const url = new URL(request.url);
    const includeArchived = url.searchParams.get('includeArchived') === '1';
    return Response.json({ items: await listTags({ includeArchived }) });
  } catch (error) {
    return editorialError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await authorizeAdminRoute(request);
    const body = await editorialBody(request);
    const tag = (body.tag ?? body) as EditorialTagMutation;
    const reason = String(body.reason ?? 'Manage canonical tag').trim() || 'Manage canonical tag';
    return Response.json(await saveTag(actor, tag, reason));
  } catch (error) {
    return editorialError(error);
  }
}
