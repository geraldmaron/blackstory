import { authorizeAdminRoute } from '@/admin/auth/request-auth';
import { editorialError } from '@/admin/editorial/http';
import { revokePreviewToken } from '@/admin/editorial/preview-tokens';

type Context = { params: Promise<{ id: string; tokenId: string }> };

export async function DELETE(request: Request, { params }: Context) {
  try {
    const actor = await authorizeAdminRoute(request);
    const { id, tokenId } = await params;
    const url = new URL(request.url);
    const reason = url.searchParams.get('reason')?.trim() || 'Revoke private preview link';
    return Response.json(await revokePreviewToken(actor, id, tokenId, reason));
  } catch (e) {
    return editorialError(e);
  }
}
