import { authorizeAdminRoute } from '@/admin/auth/request-auth';
import { editorialBody, editorialError } from '@/admin/editorial/http';
import { createPreviewToken, listPreviewTokens } from '@/admin/editorial/preview-tokens';

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    await authorizeAdminRoute(request);
    const items = await listPreviewTokens((await params).id);
    return Response.json({ items });
  } catch (e) {
    return editorialError(e);
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const actor = await authorizeAdminRoute(request);
    const body = await editorialBody(request);
    const created = await createPreviewToken(actor, (await params).id, Number(body.revision), {
      ...(typeof body.label === 'string' ? { label: body.label } : {}),
      ...(typeof body.ttlHours === 'number' ? { ttlHours: body.ttlHours } : {}),
    });
    return Response.json(created, { status: 201 });
  } catch (e) {
    return editorialError(e);
  }
}
