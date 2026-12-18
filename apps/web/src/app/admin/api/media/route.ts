import { authorizeAdminRoute } from '@/admin/auth/request-auth';
import { editorialError } from '@/admin/editorial/http';
import { listMediaAssets, uploadMediaAsset } from '@/admin/editorial/media-store';

function parseTagIds(raw: FormDataEntryValue | null): string[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  const trimmed = raw.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (value): value is string => typeof value === 'string' && value.length > 0,
        );
      }
    } catch {
      return [];
    }
  }
  return trimmed
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

export async function GET(request: Request) {
  try {
    await authorizeAdminRoute(request);
    const url = new URL(request.url);
    const search = url.searchParams.get('q') ?? undefined;
    const tagId = url.searchParams.get('tagId') ?? undefined;
    const includeArchived = url.searchParams.get('includeArchived') === '1';
    const rawLimit = Number.parseInt(url.searchParams.get('limit') ?? '120', 10);
    const limit = Number.isFinite(rawLimit) ? rawLimit : 120;
    return Response.json({
      items: await listMediaAssets({
        includeArchived,
        ...(search ? { search } : {}),
        ...(tagId ? { tagId } : {}),
        limit,
      }),
    });
  } catch (error) {
    return editorialError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await authorizeAdminRoute(request);
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return Response.json({ error: 'Choose an image or audio file to upload.' }, { status: 400 });
    }
    const rightsRaw = String(form.get('rightsStatus') ?? form.get('rights') ?? '').trim();
    const sourceUrlRaw = String(form.get('sourceUrl') ?? '').trim();
    const asset = await uploadMediaAsset(actor, file, {
      title: String(form.get('title') ?? ''),
      altText: String(form.get('altText') ?? ''),
      caption: String(form.get('caption') ?? ''),
      credit: String(form.get('credit') ?? ''),
      rightsStatus: rightsRaw as 'public_domain' | 'licensed' | 'fair_use',
      sourceUrl: sourceUrlRaw || null,
      tagIds: parseTagIds(form.get('tagIds')),
    });
    return Response.json({ asset }, { status: 201 });
  } catch (error) {
    return editorialError(error);
  }
}
