import { authorizeAdminRoute } from '@/admin/auth/request-auth';
import { editorialBody, editorialError } from '@/admin/editorial/http';
import { updateMediaAsset } from '@/admin/editorial/media-store';
import type { EditorialMediaAssetUpdate } from '@repo/schemas';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await authorizeAdminRoute(request);
    const body = await editorialBody(request);
    const patch = (body.patch ?? body) as EditorialMediaAssetUpdate;
    const reason =
      String(body.reason ?? 'Update media asset metadata').trim() || 'Update media asset metadata';
    return Response.json(await updateMediaAsset(actor, (await params).id, patch, reason));
  } catch (error) {
    return editorialError(error);
  }
}
