import { authorizeAdminRoute } from '@/admin/auth/request-auth';
import { editorialBody, editorialError } from '@/admin/editorial/http';
import { setAssetTags, type TaggableAssetType } from '@/admin/editorial/tags-store';

const ASSIGNABLE_TYPES = new Set<Exclude<TaggableAssetType, 'story'>>([
  'entity',
  'media',
  'source',
  'collection',
  'contributor',
]);

export async function PUT(request: Request) {
  try {
    const actor = await authorizeAdminRoute(request);
    const body = await editorialBody(request);
    const assetType = String(body.assetType ?? '') as Exclude<TaggableAssetType, 'story'>;
    if (!ASSIGNABLE_TYPES.has(assetType)) {
      return Response.json(
        { error: 'Unsupported asset type for tag assignment.' },
        { status: 400 },
      );
    }
    const assetId = String(body.assetId ?? '').trim();
    if (!assetId) {
      return Response.json({ error: 'Asset ID is required.' }, { status: 400 });
    }
    const tagIds = Array.isArray(body.tagIds)
      ? body.tagIds.filter((value): value is string => typeof value === 'string')
      : [];
    const reason = String(body.reason ?? 'Update asset tags').trim() || 'Update asset tags';
    return Response.json(await setAssetTags(actor, assetType, assetId, tagIds, reason));
  } catch (error) {
    return editorialError(error);
  }
}
