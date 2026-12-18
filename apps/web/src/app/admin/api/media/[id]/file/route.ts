import { authorizeAdminRoute } from '@/admin/auth/request-auth';
import { editorialError } from '@/admin/editorial/http';
import { readMediaAssetFile } from '@/admin/editorial/media-store';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await authorizeAdminRoute(request);
    const { id } = await params;
    const file = await readMediaAssetFile(id);
    if (!file) {
      return Response.json({ error: 'Media asset not found.' }, { status: 404 });
    }
    return new Response(file.bytes, {
      status: 200,
      headers: {
        'Content-Type': file.contentType,
        'Cache-Control': 'private, max-age=300',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    return editorialError(error);
  }
}
