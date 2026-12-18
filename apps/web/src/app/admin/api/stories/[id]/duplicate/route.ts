import { authorizeAdminRoute } from '@/admin/auth/request-auth';
import { editorialError } from '@/admin/editorial/http';
import { duplicateStory } from '@/admin/editorial/store';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await authorizeAdminRoute(request);
    const created = await duplicateStory(actor, (await params).id);
    return Response.json(created, { status: 201 });
  } catch (e) {
    return editorialError(e);
  }
}
