import { readVerifiedAdminIdentity } from '@/admin/auth/supabase-server';
import { readMediaAssetFile } from '@/admin/editorial/media-store';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await readVerifiedAdminIdentity())) return new Response(null, { status: 401 });
  const file = await readMediaAssetFile((await params).id);
  if (!file) return new Response(null, { status: 404 });
  return new Response(file.bytes, {
    headers: {
      'Content-Type': file.contentType,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
